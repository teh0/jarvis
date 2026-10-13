import { open, dbPath } from './db.js'
import {
  SHEET_PARTS,
  isSheetPart,
  sheetRole,
  guardrailsRole,
  type DemoRow,
  type DemoStepRow,
  type ProjectSheet,
  type SheetHistoryEntry,
  type SheetPart,
  type SheetText,
} from '../shared/demo.js'

/**
 * The project sheet and the demo, in the database (decisions 012 and 015).
 * Everything is here, screenshots included: a database moves in one piece, a
 * folder of images does not.
 *
 * Sessions write through the MCP server (`src/mcp/server.mjs`), which talks to
 * the same database: this module only reads, queues and closes.
 */

// ── The project sheet ───────────────────────────────────────────────────────

/**
 * A project's sheet: its parts, all free text. The old `url` column stays in
 * the table, empty since the address joined « Lancer »; it is not read.
 */
export function projectSheet(project: string): ProjectSheet | null {
  const r = open(dbPath()).prepare('select * from project_sheet where project = ?').get(project) as
    | (ProjectSheet & { url?: string })
    | undefined
  if (!r) return null
  const { url: _url, ...sheet } = r
  return sheet
}

/**
 * Write the sheet by hand, from the project settings. What is written by hand
 * has been seen by someone: the AI's trial stays as it is.
 * Every part that changes goes into the history, under Theo's name.
 */
export function writeProjectSheet(project: string, f: SheetText): ProjectSheet {
  const previous = projectSheet(project)
  const updated = Object.fromEntries(SHEET_PARTS.map((p) => [p, String(f[p] ?? '').trim()])) as SheetText
  const d = open(dbPath())
  d.prepare(
    `insert into project_sheet (project, ${SHEET_PARTS.join(', ')}, updated_at)
     values (?, ${SHEET_PARTS.map(() => '?').join(', ')}, ?)
     on conflict(project) do update set ${SHEET_PARTS.map((p) => `${p} = excluded.${p}`).join(', ')},
       updated_at = excluded.updated_at`,
  ).run(project, ...SHEET_PARTS.map((p) => updated[p]), new Date().toISOString())
  for (const p of SHEET_PARTS) {
    const before = String(previous?.[p] ?? '')
    if (before !== updated[p]) logSheetChange(project, p, before, updated[p], 'main', '', '')
  }
  return projectSheet(project)!
}

/**
 * One part of the sheet, accepted at the set-up (ticket 17): the session
 * proposed it, you accepted or corrected it. The sheet is made if the project
 * has none; the change goes into its history under « setup ».
 */
export function writeSheetPart(project: string, part: SheetPart, value: string, reason: string): void {
  const v = value.trim()
  const before = String(projectSheet(project)?.[part] ?? '')
  if (before === v) return
  const now = new Date().toISOString()
  const d = open(dbPath())
  d.prepare(
    `insert into project_sheet (project, ${SHEET_PARTS.join(', ')}, updated_at)
     values (?, ${SHEET_PARTS.map(() => '?').join(', ')}, ?)
     on conflict(project) do update set ${part} = excluded.${part}, updated_at = excluded.updated_at`,
  ).run(project, ...SHEET_PARTS.map((p) => (p === part ? v : '')), now)
  logSheetChange(project, part, before, v, 'setup', '', reason)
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

/** A sheet's history, newest first. */
export function sheetHistory(project: string): SheetHistoryEntry[] {
  return open(dbPath())
    .prepare('select * from sheet_history where project = ? order by id desc')
    .all(project) as SheetHistoryEntry[]
}

/**
 * Revert a part to what it was before a change: one more row in the history,
 * under Theo's name. The history is never rewritten. A row of the old
 * « Adresse » is not reverted: the address lives in « Lancer » now.
 */
export function revertChange(id: number): void {
  const d = open(dbPath())
  const m = d.prepare('select * from sheet_history where id = ?').get(id) as SheetHistoryEntry | undefined
  if (!m || !isSheetPart(m.field)) return
  const current = String(projectSheet(m.project)?.[m.field] ?? '')
  d.prepare(`update project_sheet set ${m.field} = ?, updated_at = ? where project = ?`).run(
    m.value_before,
    new Date().toISOString(),
    m.project,
  )
  logSheetChange(m.project, m.field, current, m.value_before, 'main', '', `Retour avant la modification du ${m.at.slice(0, 10)}`)
}


// ── Demos ───────────────────────────────────────────────────────────────────

const readDemo = (r: unknown): DemoRow => r as DemoRow

/** A ticket's demos, oldest first. */
export function demosOf(ticket: string): DemoRow[] {
  return (open(dbPath()).prepare('select * from demo where ticket = ? order by id').all(ticket) as unknown[]).map(
    readDemo,
  )
}

/** The demos that count for the queue: queued, or running. */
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

/** A demo's steps, without the screenshots (they are read one by one). */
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

/** A step's screenshot, as bytes. */
export function screenshotOf(stepId: number): Uint8Array | null {
  const r = open(dbPath()).prepare('select screenshot from demo_step where id = ?').get(stepId) as
    | { screenshot: Uint8Array | null }
    | undefined
  return r?.screenshot ?? null
}

/** Queue a demo. `priority` > 0 moves it to the front. */
export function enqueueDemo(ticket: string, attempt: number, priority = 0, origin: DemoRow['origin'] = ''): number {
  const r = open(dbPath())
    .prepare('insert into demo (ticket, attempt, state, priority, queued_at, origin) values (?, ?, ?, ?, ?, ?)')
    .run(ticket, attempt, 'queued', priority, new Date().toISOString(), origin)
  return Number(r.lastInsertRowid)
}

/**
 * "Lancer la démo maintenant": the ticket's demo jumps ahead of all the others.
 * The one already running is not cut off. Returns false if the ticket's demo is
 * already running.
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
  enqueueDemo(ticket, (last?.attempt ?? 0) + 1, front, 'hand')
  return true
}

/**
 * You answered what the demo saw: a new attempt, ahead of the others, that will
 * resume the demo's conversation with your answer. False while one runs.
 */
export function enqueueReply(ticket: string, reply: string): boolean {
  const active = activeDemos()
  if (active.some((x) => x.ticket === ticket)) return false
  const front = Math.max(0, ...active.map((x) => x.priority)) + 1
  const last = demosOf(ticket).at(-1)
  const id = enqueueDemo(ticket, (last?.attempt ?? 0) + 1, front, 'reply')
  open(dbPath()).prepare('update demo set reply = ? where id = ?').run(reply, id)
  return true
}

/** The person checked a step by hand: it works, it doesn't (and what they saw), or back to do. */
export function markStep(stepId: number, status: 'ok' | 'failed' | 'todo', note = ''): void {
  open(dbPath())
    .prepare('update demo_step set status = ?, note = ?, ended_at = ? where id = ?')
    .run(status, status === 'failed' ? note.trim() : '', status === 'todo' ? null : new Date().toISOString(), stepId)
}

/** Every step back to do: the AI demo plays the plan from the start. */
export function resetSteps(demoId: number): void {
  open(dbPath()).prepare("update demo_step set status = 'todo', note = '', ended_at = null where demo = ?").run(demoId)
}

/** The demo starts: its session is born. */
export function startDemo(id: number, session = ''): void {
  open(dbPath())
    .prepare("update demo set state = 'running', started_at = ?, session = ? where id = ?")
    .run(new Date().toISOString(), session, id)
}

export function setDemoSession(id: number, session: string): void {
  open(dbPath()).prepare('update demo set session = ? where id = ?').run(session, id)
}

/** Close a demo: its outcome, and why when no step says so. */
export function closeDemo(id: number, state: DemoRow['state'], reason = ''): void {
  open(dbPath())
    .prepare('update demo set state = ?, ended_at = ?, reason = ? where id = ?')
    .run(state, new Date().toISOString(), reason, id)
}

export function setFeedback(id: number, feedback: DemoRow['feedback']): void {
  open(dbPath()).prepare('update demo set feedback = ? where id = ?').run(feedback, id)
}

/**
 * When the atelier starts, a "running" demo no longer is: its session died
 * with the previous atelier. It goes back to the front of the queue, from
 * scratch — a half-run plan on a device that may have been turned off proves
 * nothing.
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

// ── The demo session ────────────────────────────────────────────────────────

/**
 * The demo session's system prompt: a short base, then OUR method
 * (`methods/demo.md`), set up front rather than invocable — the session always
 * gets it, it does not have to decide to read it. Its parts of the sheet —
 * Lancer, Voir, Entrer, Vérifier, Garde-fous — come with it (ticket 13);
 * null when the project has none yet.
 */
export function demoRole(sheet: Partial<SheetText> | null, hasFoundation = false): string {
  return [
    "Tu fais la DÉMO d'un ticket de Jarvis, l'app de bureau du studio Les Ignobles. Une autre",
    "session a écrit le code ; toi, tu ne l'as pas vu s'écrire, et c'est ta qualité. Tu tournes",
    "dans le dossier de travail du ticket : un worktree git sur sa branche.",
    '',
    'TU NE MODIFIES JAMAIS LE CODE. Ni fichier, ni commit, ni branche. Tu lances, tu regardes, tu',
    'rapportes. Ce qui ne va pas, tu le dis dans le rapport de l’étape : le workflow corrigera.',
    '',
    "Les outils de Jarvis (serveur MCP « atelier ») :",
    '- `ticket_read` : le ticket, et le chemin de ses pièces jointes.',
    "- `workflow_read` : ce que le workflow a écrit — la spec, le plan, le journal et ses décisions.",
    '- `project_sheet_read` : la fiche du projet, entière ou une seule partie (Lancer, Voir, Entrer,',
    '  Vérifier, Garde-fous, Livraison), et si elle a été essayée.',
    '- `project_sheet_write` : enregistrer la fiche, seulement pour un projet qui n’en a pas.',
    '- `project_sheet_propose` : proposer de réécrire une partie de la fiche ; tu attends l’accord.',
    "- `ask` : poser des questions à l'utilisateur, en cartes dans son interface.",
    "- `device` : démarrer un simulateur iOS ou un émulateur Android et le montrer dans Jarvis.",
    "- `preview` : montrer une page web locale en onglet dans Jarvis.",
    '- `demo_plan` : écrire ton plan de vérification, 3 à 6 étapes.',
    '- `demo_step` : rapporter une étape, avec sa capture.',
    '',
    // The method is the `demo` skill's; the project's facts, its foundation
    // (.jarvis/jarvis.yaml, sign-in.md) when it has one, its old sheet otherwise.
    'Ta méthode : le skill jarvis:demo. Charge-le avant tout (outil Skill) et suis-le.',
    '',
    ...(hasFoundation
      ? [
          'Ce projet a sa fondation : .jarvis/jarvis.yaml (les parties, où voir le résultat, `run`, `url`,',
          '`needs`), .jarvis/sign-in.md (comment entrer). La fiche du projet ne sert plus.',
          '',
        ]
      : sheetRole('demo', sheet)),
    ...(hasFoundation ? guardrailsRole('', true) : []),
  ].join('\n')
}

/** What the demo session receives when it starts. */
export function demoKickoff(d: { attempt: number; screenshotDir: string }): string {
  return [
    `Fais la démo de ce ticket${d.attempt > 1 ? ` (tentative ${d.attempt} : la précédente a échoué, le workflow a corrigé)` : ''}.`,
    '',
    `Range tes captures dans ${d.screenshotDir} — un fichier PNG par étape.`,
    "Charge le skill jarvis:demo, puis ticket_read, puis écris ton plan avec demo_plan AVANT de lire le code.",
  ].join('\n')
}
