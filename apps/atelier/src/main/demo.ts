import { open, dbPath } from './db.js'
import { method } from './plugin.js'
import {
  VIEWERS,
  type DemoRow,
  type DemoStepRow,
  type ProjectSheet,
  type Viewer,
  ATELIER_RULE,
  PROPOSABLE_FIELDS,
  type SheetHistoryEntry,
} from '../shared/demo.js'

/**
 * La fiche projet et la démo, en base (décisions 012 et 015). Tout est ici,
 * captures comprises : la base se déplace d'un bloc, un dossier d'images non.
 *
 * Les sessions écrivent par le serveur MCP (`src/mcp/server.mjs`), qui parle à
 * la même base : ce module ne fait que lire, mettre en file et clore.
 */

// ── La fiche projet ─────────────────────────────────────────────────────────

export function projectSheet(project: string): ProjectSheet | null {
  return (open(dbPath()).prepare('select * from project_sheet where project = ?').get(project) ??
    null) as ProjectSheet | null
}

/**
 * Écrire la fiche à la main, depuis les réglages du projet. Ce qui est écrit à
 * la main a été vu par quelqu'un : l'essai de l'IA, lui, reste tel quel.
 * Chaque champ qui change entre dans l'historique, au nom de Theo.
 */
export function writeProjectSheet(
  project: string,
  f: Pick<ProjectSheet, 'view' | 'launch' | 'url' | 'sign_in' | 'verify' | 'guardrails' | 'release_process'>,
): ProjectSheet {
  const view: Viewer | '' = (VIEWERS as readonly string[]).includes(f.view) ? f.view : ''
  const previous = projectSheet(project)
  const updated = {
    view: view,
    launch: f.launch.trim(),
    url: f.url.trim(),
    sign_in: f.sign_in.trim(),
    verify: f.verify.trim(),
    guardrails: f.guardrails.trim(),
    release_process: f.release_process.trim(),
  }
  const d = open(dbPath())
  d.prepare(
    `insert into project_sheet (project, view, launch, url, sign_in, verify, guardrails, release_process, updated_at)
     values (?, ?, ?, ?, ?, ?, ?, ?, ?)
     on conflict(project) do update set view = excluded.view, launch = excluded.launch,
       url = excluded.url, sign_in = excluded.sign_in, verify = excluded.verify,
       guardrails = excluded.guardrails, release_process = excluded.release_process, updated_at = excluded.updated_at`,
  ).run(project, ...Object.values(updated), new Date().toISOString())
  for (const field of PROPOSABLE_FIELDS) {
    const a = String(previous?.[field] ?? '')
    if (a !== updated[field]) logSheetChange(project, field, a, updated[field], 'main', '', '')
  }
  return projectSheet(project)!
}

function logSheetChange(
  project: string,
  field: string,
  before: string,
  after: string,
  source: string,
  ticket: string,
  reason: string,
): void {
  open(dbPath())
    .prepare(
      `insert into sheet_history (project, field, value_before, value_after, source, ticket, reason, at)
       values (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(project, field, before, after, source, ticket, reason, new Date().toISOString())
}

/** L'historique d'une fiche, le plus récent d'abord. */
export function sheetHistory(project: string): SheetHistoryEntry[] {
  return open(dbPath())
    .prepare('select * from sheet_history where project = ? order by id desc')
    .all(project) as SheetHistoryEntry[]
}

/**
 * Revenir à ce qu'un champ valait avant une modification : une ligne de plus
 * dans l'historique, au nom de Theo. L'historique ne se réécrit pas.
 */
export function revertChange(id: number): void {
  const d = open(dbPath())
  const m = d.prepare('select * from sheet_history where id = ?').get(id) as SheetHistoryEntry | undefined
  if (!m || !(PROPOSABLE_FIELDS as readonly string[]).includes(m.field)) return
  const current = String((projectSheet(m.project) as Record<string, unknown> | null)?.[m.field] ?? '')
  d.prepare(`update project_sheet set ${m.field} = ?, updated_at = ? where project = ?`).run(
    m.value_before,
    new Date().toISOString(),
    m.project,
  )
  logSheetChange(m.project, m.field, current, m.value_before, 'main', '', `Retour avant la modification du ${m.at.slice(0, 10)}`)
}

// ── Les démos ───────────────────────────────────────────────────────────────

const readDemo = (r: unknown): DemoRow => r as DemoRow

/** Les démos d'un ticket, de la plus ancienne à la plus récente. */
export function demosOf(ticket: string): DemoRow[] {
  return (open(dbPath()).prepare('select * from demo where ticket = ? order by id').all(ticket) as unknown[]).map(
    readDemo,
  )
}

/** Les démos qui comptent pour la file : en file, ou en cours. */
export function activeDemos(): DemoRow[] {
  return (
    open(dbPath())
      .prepare("select * from demo where state in ('queued', 'running') order by id")
      .all() as unknown[]
  ).map(readDemo)
}

export function demo(id: number): DemoRow | null {
  const r = open(dbPath()).prepare('select * from demo where id = ?').get(id)
  return r ? readDemo(r) : null
}

/** Les étapes d'une démo, sans les captures (elles se lisent une à une). */
export function demoStepsOf(demoId: number): DemoStepRow[] {
  return (
    open(dbPath())
      .prepare(
        `select id, demo, n, action, expected, status, note, ended_at, screenshot_path,
                (screenshot is not null) as screenshot
         from demo_step where demo = ? order by n`,
      )
      .all(demoId) as (Omit<DemoStepRow, 'screenshot'> & { screenshot: number })[]
  ).map((e) => ({ ...e, screenshot: e.screenshot === 1 }))
}

/** La capture d'une étape, en octets. */
export function screenshotOf(stepId: number): Uint8Array | null {
  const r = open(dbPath()).prepare('select screenshot from demo_step where id = ?').get(stepId) as
    | { screenshot: Uint8Array | null }
    | undefined
  return r?.screenshot ?? null
}

/** Mettre une démo en file. `priorite` > 0 la fait passer devant. */
export function enqueueDemo(ticket: string, attempt: number, priority = 0): number {
  const r = open(dbPath())
    .prepare('insert into demo (ticket, attempt, state, priority, queued_at) values (?, ?, ?, ?, ?)')
    .run(ticket, attempt, 'queued', priority, new Date().toISOString())
  return Number(r.lastInsertRowid)
}

/**
 * « Lancer la démo maintenant » : la démo du ticket passe devant toutes les
 * autres. Celle qui tourne déjà n'est pas coupée. Rend faux si le ticket a déjà
 * sa démo en cours.
 */
export function jumpQueue(ticket: string): boolean {
  const d = open(dbPath())
  const active = activeDemos()
  if (active.some((x) => x.ticket === ticket && x.state === 'running')) return false
  const front = Math.max(0, ...active.map((x) => x.priority)) + 1
  const queued = active.find((x) => x.ticket === ticket && x.state === 'queued')
  if (queued) {
    d.prepare('update demo set priority = ? where id = ?').run(front, queued.id)
    return true
  }
  const last = demosOf(ticket).at(-1)
  enqueueDemo(ticket, (last?.attempt ?? 0) + 1, front)
  return true
}

/** La démo démarre : sa session est née. */
export function startDemo(id: number, session = ''): void {
  open(dbPath())
    .prepare("update demo set state = 'running', started_at = ?, session = ? where id = ?")
    .run(new Date().toISOString(), session, id)
}

export function setDemoSession(id: number, session: string): void {
  open(dbPath()).prepare('update demo set session = ? where id = ?').run(session, id)
}

/** Clore une démo : son issue, et pourquoi quand aucune étape ne le dit. */
export function closeDemo(id: number, state: DemoRow['state'], reason = ''): void {
  open(dbPath())
    .prepare('update demo set state = ?, ended_at = ?, reason = ? where id = ?')
    .run(state, new Date().toISOString(), reason, id)
}

export function setFeedback(id: number, feedback: DemoRow['feedback']): void {
  open(dbPath()).prepare('update demo set feedback = ? where id = ?').run(feedback, id)
}

/**
 * Au démarrage de l'atelier, une démo « en cours » ne l'est plus : sa session
 * est morte avec l'atelier d'avant. Elle repart en tête de file, à zéro — un
 * plan à moitié déroulé sur un appareil qu'on a peut-être éteint ne prouve
 * rien.
 */
export function requeueInterrupted(): number {
  const d = open(dbPath())
  const l = d.prepare("select id from demo where state = 'running'").all() as { id: number }[]
  for (const { id } of l) {
    d.prepare('delete from demo_step where demo = ?').run(id)
    d.prepare(
      "update demo set state = 'queued', priority = priority + 1000, started_at = null, planned_at = null, session = '' where id = ?",
    ).run(id)
  }
  return l.length
}

// ── La session de démo ──────────────────────────────────────────────────────

/**
 * Le prompt système de la session de démo : un socle court, puis NOTRE méthode
 * (`methodes/demo.md`), posée d'office plutôt qu'invocable — la session la
 * reçoit toujours, elle n'a pas à décider de la lire.
 */
export function demoRole(): string {
  return [
    "Tu fais la DÉMO d'un ticket de l'atelier, l'app de bureau du studio Les Ignobles. Une autre",
    "session a écrit le code ; toi, tu ne l'as pas vu s'écrire, et c'est ta qualité. Tu tournes",
    "dans le dossier de travail du ticket : un worktree git sur sa branche.",
    '',
    'TU NE MODIFIES JAMAIS LE CODE. Ni fichier, ni commit, ni branche. Tu lances, tu regardes, tu',
    'rapportes. Ce qui ne va pas, tu le dis dans le rapport de l’étape : le workflow corrigera.',
    '',
    "Les outils de l'atelier (serveur MCP « atelier ») :",
    '- `ticket_read` : le ticket, et le chemin de ses pièces jointes.',
    "- `workflow_lire` : ce que le workflow a écrit — la spec, le plan, le journal et ses décisions.",
    '- `fiche_projet_lire` / `fiche_projet_ecrire` : la fiche du projet — lancer, voir, entrer, vérifier,',
    '  et ses garde-fous, que tu respectes. `fiche_projet_ecrire` seulement pour une fiche qui n’existe pas.',
    '- `fiche_projet_proposer` : proposer de corriger un champ de la fiche ; tu attends l’accord.',
    "- `demander` : poser des questions à l'utilisateur, en cartes dans son interface.",
    "- `appareil` : démarrer un simulateur iOS ou un émulateur Android et le montrer dans l'atelier.",
    "- `apercu` : montrer une page web locale en onglet dans l'atelier.",
    '- `demo_plan` : écrire ton plan de vérification, 3 à 6 étapes.',
    '- `demo_etape` : rapporter une étape, avec sa capture.',
    '',
    `Pour tous les projets : ${ATELIER_RULE}`,
    ...method('demo'),
  ].join('\n')
}

/** Ce que la session de démo reçoit en démarrant. */
export function demoKickoff(d: { attempt: number; screenshotDir: string }): string {
  return [
    `Fais la démo de ce ticket${d.attempt > 1 ? ` (tentative ${d.attempt} : la précédente a échoué, le workflow a corrigé)` : ''}.`,
    '',
    `Range tes captures dans ${d.screenshotDir} — un fichier PNG par étape.`,
    "Commence par ticket_read, puis écris ton plan avec demo_plan AVANT de lire le workflow ; ensuite workflow_lire et fiche_projet_lire.",
  ].join('\n')
}
