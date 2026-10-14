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
  /** what its session declared with release_progress, as JSON (`progressOf`); missing from an old database */
  progress?: string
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

/**
 * Where a release stands, as its session declares it with `release_progress` (Theo, 2026-10-14:
 * a release told by what really moves, not read from a terminal). The order is the release
 * skill's; the screen draws it, it computes nothing.
 */
export const RELEASE_STAGES = ['read', 'gather', 'check', 'plan', 'merge', 'ship', 'done'] as const
export type ReleaseStage = (typeof RELEASE_STAGES)[number]

/** A part of the project (`.jarvis/jarvis.yaml`) as this release sees it. */
export type ReleasePartState = 'pending' | 'active' | 'done' | 'unchanged' | 'error'
export type ReleasePart = {
  /** as people say it: "Back-office", "API Firebase" */
  name: string
  /** shipped from the release branch before the merge, or from main after it */
  when: 'before' | 'after'
  state: ReleasePartState
  /** one short line: what is shipping, the run being watched, why it failed */
  line: string
}

export type ReleaseProgress = {
  stage: ReleaseStage | ''
  /** when each stage was reached */
  at: Partial<Record<ReleaseStage, string>>
  /** a few words under each stage: "build · 44 tests", "deploy-bo · watching" */
  notes: Partial<Record<ReleaseStage, string>>
  branch: string
  pr: { number: number; url: string; merged: boolean } | null
  parts: ReleasePart[]
  /** what each ticket changes, for the people who use the product: shown on its card in the journey */
  shipping: { ticket: string; change: string }[]
  /** the release notes, ready to paste */
  releaseNotes: string
  /** everything that went out, in Markdown, written by the session at the end: the Récap tab shows it as is */
  recap: string
}

export const EMPTY_PROGRESS: ReleaseProgress = {
  stage: '',
  at: {},
  notes: {},
  branch: '',
  pr: null,
  parts: [],
  shipping: [],
  releaseNotes: '',
  recap: '',
}

/** The stored progress, read leniently: an old release has none, a missing field takes its default. */
export function progressOf(json: string | null | undefined): ReleaseProgress {
  if (!json) return EMPTY_PROGRESS
  try {
    const p = JSON.parse(json) as Partial<ReleaseProgress>
    return { ...EMPTY_PROGRESS, ...p, at: p.at ?? {}, notes: p.notes ?? {}, parts: p.parts ?? [], shipping: p.shipping ?? [] }
  } catch {
    return EMPTY_PROGRESS
  }
}

/** A ticket's number in an id however it is written: "BAS-3", "bas-3", "#3", "3" → 3. */
export function ticketNumberOf(id: string): number | null {
  const m = /(\d+)\s*$/.exec(id.trim())
  return m ? Number(m[1]) : null
}
