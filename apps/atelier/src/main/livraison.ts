import { open, dbPath, localTicket } from './db.js'
import type { ReleaseState, ReleaseRow } from '../shared/livraison.js'
import { guardrailsRole } from '../shared/demo.js'
import { method } from './plugin.js'

/**
 * Les livraisons, en base : une ligne par livraison, et ses tickets. La
 * session qui la déroule est lancée par l'écran principal (index.ts).
 */

const db = () => open(dbPath())

export function createRelease(
  project: string,
  tickets: string[],
): { ok: true; id: number } | { ok: false; reason: string } {
  if (tickets.length === 0) return { ok: false, reason: 'Coche au moins un ticket.' }
  if (tickets.some((t) => localTicket(t)?.project !== project))
    return { ok: false, reason: 'Une livraison ne concerne qu’un projet.' }
  if (runningReleases().some((l) => l.project === project))
    return { ok: false, reason: 'Une livraison de ce projet est déjà en cours.' }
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

/** Les tickets partis dans une livraison faite : ils sortent d'« À livrer ». */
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

/** Finir une livraison en cours ; une livraison finie ne change plus. */
export function finishRelease(id: number, state: Exclude<ReleaseState, 'running'>, reason: string): void {
  db()
    .prepare("update releases set state = ?, reason = ?, ended_at = ? where id = ? and state = 'running'")
    .run(state, reason, new Date().toISOString(), id)
}

/**
 * Ce que la session de livraison reçoit avant de commencer : son rôle, la
 * règle de l'atelier et les garde-fous du projet, puis sa méthode. Le champ
 * Livraison, elle le lit elle-même (`livraison_lire`) : il peut changer en route,
 * par une proposition acceptée.
 */
export function releaseRole(guardrails: string): string {
  return [
    "Tu fais une LIVRAISON dans l'atelier, l'app de bureau du studio Les Ignobles : tu mets en prod un",
    "lot de tickets d'un projet. Tu tournes dans un dossier de travail créé pour elle : une copie du",
    'dépôt sur la branche principale, détachée.',
    '',
    "Les outils de l'atelier (serveur MCP « atelier ») :",
    '- `livraison_lire` : ta livraison — ses tickets, leurs PR, le champ Livraison et les garde-fous.',
    '- `fiche_projet_lire` / `fiche_projet_proposer` : la fiche du projet ; tu proposes, tu attends l’accord.',
    "- `demander` : poser des questions à l'utilisateur, en cartes dans son interface.",
    '- `livraison_finir` : déclarer la livraison faite, ou échouée. Une fois, à la fin.',
    '',
    ...guardrailsRole(guardrails),
    ...method('livraison'),
  ].join('\n')
}

/** Ce que la session reçoit en démarrant. */
export function releaseKickoff(id: number, projectName: string): string {
  return `Livre la livraison ${id} de ${projectName}. Commence par livraison_lire.`
}
