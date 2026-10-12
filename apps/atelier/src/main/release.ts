import { open, dbPath, localTicket } from './db.js'
import type { ReleaseState, ReleaseRow } from '../shared/release.js'
import { guardrailsRole, sheetRole, type SheetText } from '../shared/demo.js'
import { t } from '../shared/i18n/index.js'

/**
 * Releases, in the database: one row per release, and its tickets. The
 * session that runs it is launched by the main process (index.ts).
 */

const db = () => open(dbPath())

export function createRelease(
  project: string,
  tickets: string[],
): { ok: true; id: number } | { ok: false; reason: string } {
  if (tickets.length === 0) return { ok: false, reason: t('mainRelease.noTicket') }
  if (tickets.some((t) => localTicket(t)?.project !== project))
    return { ok: false, reason: t('mainRelease.oneProject') }
  if (runningReleases().some((l) => l.project === project))
    return { ok: false, reason: t('mainRelease.alreadyRunning') }
  const d = db()
  const r = d
    .prepare("insert into releases (project, state, created_at) values (?, 'running', ?)")
    .run(project, new Date().toISOString())
  const id = Number(r.lastInsertRowid)
  const linkTicket = d.prepare('insert or ignore into release_tickets (release_id, ticket) values (?, ?)')
  for (const t of tickets) linkTicket.run(id, t)
  return { ok: true, id }
}

export function release(id: number): ReleaseRow | null {
  return (db().prepare('select * from releases where id = ?').get(id) ?? null) as ReleaseRow | null
}

export function runningReleases(): ReleaseRow[] {
  return db().prepare("select * from releases where state = 'running' order by id").all() as ReleaseRow[]
}

export function ticketsOfRelease(id: number): string[] {
  return (db().prepare('select ticket from release_tickets where release_id = ?').all(id) as { ticket: string }[]).map(
    (r) => r.ticket,
  )
}

/** The tickets shipped in a done release: they leave "À livrer". */
export function shippedTickets(): string[] {
  return (
    db()
      .prepare(
        "select distinct lt.ticket from release_tickets lt join releases l on l.id = lt.release_id where l.state = 'done'",
      )
      .all() as { ticket: string }[]
  ).map((r) => r.ticket)
}

export function setReleaseSession(id: number, session: string, worktree: string): void {
  db().prepare('update releases set session = ?, worktree = ? where id = ?').run(session, worktree, id)
}

/** Finish a running release; a finished release never changes again. */
export function finishRelease(id: number, state: Exclude<ReleaseState, 'running'>, reason: string): void {
  db()
    .prepare("update releases set state = ?, reason = ?, ended_at = ? where id = ? and state = 'running'")
    .run(state, reason, new Date().toISOString(), id)
}

/**
 * What the release session receives before starting: its role, its parts of
 * the sheet (Livraison, then the guardrails with the atelier rule), then its
 * method. A part that changes along the way, through an accepted proposal, it
 * reads again (`release_read`, `project_sheet_read`).
 */
export function releaseRole(sheet: Partial<SheetText> | null, hasFoundation = false): string {
  // A project with a foundation ships the way `.jarvis/release.md` says; the
  // old sheet only speaks for a project that has none yet.
  if (hasFoundation)
    return [
      "Tu fais une LIVRAISON dans Jarvis, l'app de bureau du studio Les Ignobles : tu mets en prod un",
      "lot de tickets d'un projet. Tu tournes dans un dossier de travail créé pour elle : une copie du",
      'dépôt sur la branche principale, détachée.',
      '',
      "Les outils de Jarvis (serveur MCP « atelier ») :",
      '- `release_read` : ta livraison — ses tickets, leurs PR, la façon de livrer (.jarvis/release.md) et les garde-fous (.jarvis/guardrails.md).',
      "- `ask` : poser des questions à l'utilisateur, en cartes dans son interface.",
      '- `release_finish` : déclarer la livraison faite, ou échouée. Une fois, à la fin.',
      '',
      'Ta méthode : le skill jarvis:release. Charge-le avant tout (outil Skill) et suis-le.',
      '',
      ...guardrailsRole('', true),
    ].join('\n')
  return [
    "Tu fais une LIVRAISON dans Jarvis, l'app de bureau du studio Les Ignobles : tu mets en prod un",
    "lot de tickets d'un projet. Tu tournes dans un dossier de travail créé pour elle : une copie du",
    'dépôt sur la branche principale, détachée.',
    '',
    "Les outils de Jarvis (serveur MCP « atelier ») :",
    '- `release_read` : ta livraison — ses tickets, leurs PR, la partie Livraison de la fiche et les garde-fous.',
    '- `project_sheet_read` / `project_sheet_propose` : la fiche du projet ; tu proposes, tu attends l’accord.',
    "- `ask` : poser des questions à l'utilisateur, en cartes dans son interface.",
    '- `release_finish` : déclarer la livraison faite, ou échouée. Une fois, à la fin.',
    '',
    // The method is the `release` skill's; how this project ships, its
    // `.jarvis/release.md` (release_read gives it), its old sheet otherwise.
    'Ta méthode : le skill jarvis:release. Charge-le avant tout (outil Skill) et suis-le.',
    '',
    ...sheetRole('release', sheet),
  ].join('\n')
}

/** What the session receives when it starts. */
export function releaseKickoff(id: number, projectName: string): string {
  return `Livre la livraison ${id} de ${projectName}. Commence par release_read.`
}
