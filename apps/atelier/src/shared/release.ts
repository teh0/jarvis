import { t } from './i18n/index.js'
import type { PrCi } from './pr.js'

/**
 * The release (decisions in .scratch/livraison): a batch of one project's
 * tickets, shipped to prod together by a session that follows the project's
 * `.jarvis/release.md`. This file holds what can be decided without a database or a screen.
 */

/** A release's lifecycle. "Waiting on you" is read from pending asks, not here. */
export type ReleaseState = 'running' | 'done' | 'failed'

export type ReleaseRow = {
  id: number
  project: string
  state: ReleaseState
  /** optional: a project without a version number has none */
  version: string
  session: string
  /** the release's worktree, deleted at the end */
  worktree: string
  /** why it failed, or stopped */
  reason: string
  created_at: string
  ended_at: string | null
}

/** What a ticket to ship must tell us to know whether it can go. */
type TicketToShip = { project: string; pr_state?: string; pr_ci?: PrCi }

/**
 * Why a ticket can't be checked, empty if it can. A PR merged by hand is
 * already in main: it ships regardless, so it is neither checked nor unchecked.
 */
export function whyNotCheckable(
  ticket: TicketToShip,
  ctx: { checkedProject: string | null; releasingProjects: readonly string[] },
): string {
  if (ctx.releasingProjects.includes(ticket.project)) return t('release.projectReleasing')
  if (ticket.pr_state === 'MERGED') return t('release.alreadyMerged')
  if (ctx.checkedProject && ctx.checkedProject !== ticket.project) return t('release.oneProject')
  if (ticket.pr_ci === 'red') return t('release.ciFailing')
  if (ticket.pr_ci === 'running') return t('release.ciRunning')
  return ''
}

/** "Livraison du 11 octobre": a release is named after its date. */
export function releaseName(date: string): string {
  const d = new Date(date)
  return t('release.name', { date: d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }) })
}

/** A release's terminal key, in the sessions' "id:phase" format. */
export const RELEASE_TERMINAL_KEY = (id: number): string => `release-${id}:release`

/** A release's folder id (asks, session settings). */
export const RELEASE_FOLDER_ID = (id: number): string => `release-${id}`

/** A release's id from its terminal key, null for any other session. */
export function releaseIdFromKey(key: string): number | null {
  const m = /^release-(\d+):release$/.exec(key)
  return m ? Number(m[1]) : null
}
