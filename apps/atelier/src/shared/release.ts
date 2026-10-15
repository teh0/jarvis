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
 * a release told by what really moves, not read from a terminal). Since 2026-10-15 the session
 * names its own stages and the code's way to production, from the project's `release.md`; the
 * screen draws them, it computes nothing. A release from before keeps the fixed stages below.
 */
export const RELEASE_STAGES = ['read', 'gather', 'check', 'plan', 'merge', 'ship', 'done'] as const
export type ReleaseStage = (typeof RELEASE_STAGES)[number]

/** A point on the code's way from the tickets to production: a branch, a PR, a tag, a step. */
export type WaypointState = 'pending' | 'active' | 'waiting' | 'done' | 'error'
export type Waypoint = {
  name: string
  kind: 'branch' | 'pr' | 'tag' | 'step'
  /** `waiting`: on the person (a PR to merge) */
  state: WaypointState
  line: string
  url: string
}

/** A part of the project (`.jarvis/jarvis.yaml`) as this release sees it. */
export type ReleasePartState = 'pending' | 'active' | 'done' | 'unchanged' | 'error'
export type ReleasePart = {
  /** as people say it: "Back-office", "API Firebase" */
  name: string
  /** the point of the path it ships from */
  from?: string
  /** before the path was declared: shipped from the release branch before the merge, or from main after it */
  when?: 'before' | 'after'
  state: ReleasePartState
  /** one short line: what is shipping, the run being watched, why it failed */
  line: string
}

export type ReleaseProgress = {
  /** the session's stages, in order, in the person's words; none declared: `RELEASE_STAGES` */
  stages: string[]
  stage: string
  /** when each stage was reached */
  at: Record<string, string>
  /** a few words under each stage: "build · 44 tests", "deploy-bo · watching" */
  notes: Record<string, string>
  /** the code's way from the tickets to production, in order; none declared: branch, then PR */
  path: Waypoint[]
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
  stages: [],
  stage: '',
  path: [],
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
    return { ...EMPTY_PROGRESS, ...p, stages: p.stages ?? [], path: p.path ?? [], at: p.at ?? {}, notes: p.notes ?? {}, parts: p.parts ?? [], shipping: p.shipping ?? [] }
  } catch {
    return EMPTY_PROGRESS
  }
}

/** A ticket's number in an id however it is written: "BAS-3", "bas-3", "#3", "3" → 3. */
export function ticketNumberOf(id: string): number | null {
  const m = /(\d+)\s*$/.exec(id.trim())
  return m ? Number(m[1]) : null
}

/** What the release screen draws: the stages, the path, and the point each part ships from. */
export type Journey = {
  stages: { key: string; label: string; note: string; at: string }[]
  /** the stage the session is in, -1 before it said anything */
  current: number
  path: Waypoint[]
  parts: (ReleasePart & { from: string })[]
  /** a release from before the declared path: its columns keep their old titles */
  legacy: boolean
}

/**
 * The progress as drawn. A release whose session declared its stages and path is drawn as is; one
 * from before keeps its fixed stages and its way, the release branch then the PR into main, each
 * part shipped from one or the other.
 */
export function journeyOf(progress: ReleaseProgress, label: (stage: ReleaseStage) => string): Journey {
  // Read leniently: a progress built by an older Jarvis lacks the newer fields.
  const p = { ...progress, stages: progress.stages ?? [], path: progress.path ?? [], at: progress.at ?? {}, notes: progress.notes ?? {}, parts: progress.parts ?? [] }
  const legacy = p.stages.length === 0 && p.path.length === 0
  const keys: string[] = p.stages.length > 0 ? p.stages : [...RELEASE_STAGES]
  const stages = keys.map((key) => ({
    key,
    label: p.stages.length > 0 ? key : label(key as ReleaseStage),
    note: p.notes[key] ?? '',
    at: p.at[key] ?? '',
  }))
  const current = keys.indexOf(p.stage)
  let path = p.path
  if (path.length === 0) {
    const reached = (stage: ReleaseStage): boolean => RELEASE_STAGES.indexOf(p.stage as ReleaseStage) >= RELEASE_STAGES.indexOf(stage)
    const merged = p.pr?.merged === true || p.stage === 'done'
    path = [
      { name: p.branch || 'release/…', kind: 'branch', state: p.branch ? (reached('plan') ? 'done' : 'active') : 'pending', line: p.branch ? p.notes['check'] || p.notes['gather'] || '' : '', url: '' },
      { name: p.pr ? `PR #${p.pr.number}` : 'PR', kind: 'pr', state: merged ? 'done' : p.pr && p.stage === 'merge' ? 'waiting' : 'pending', line: '', url: p.pr?.url ?? '' },
    ]
  }
  const names = path.map((x) => x.name)
  const fromOf = (part: ReleasePart): string =>
    part.from && names.includes(part.from) ? part.from : part.when === 'before' ? names[0] : (names.at(-1) ?? '')
  return { stages, current, path, parts: p.parts.map((x) => ({ ...x, from: fromOf(x) })), legacy }
}
