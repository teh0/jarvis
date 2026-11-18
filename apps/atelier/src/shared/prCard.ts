/**
 * What a result card of the conversation says of a pull request or a commit (renderer conversation/cards.tsx): a PR as
 * GitHub has it (`gh pr view --json …`, read by the main process), a commit's count of lines as git printed it, the
 * small bar of cells that weighs them. Pure functions: the main process reads, these say what it means.
 */
import { ciOf } from './pr.js'

/** A PR as GitHub draws it: open (green), a draft (grey), merged (purple), closed (red). */
export type PrLook = 'open' | 'draft' | 'merged' | 'closed'

/** Its checks, counted: all of them, those that failed, those still running; the rest passed (or were skipped). */
export type PrChecks = { total: number; failed: number; running: number }

/** A PR as its card shows it, read live. */
export type PrCard = {
  look: PrLook
  title: string
  additions: number
  deletions: number
  files: number
  /** the branch it brings, and the one it goes into */
  head: string
  base: string
  author: string
  checks: PrChecks
}

/** The fields the card asks GitHub for, in `gh pr view <url> --json`. */
export const PR_CARD_FIELDS = 'state,isDraft,title,additions,deletions,changedFiles,headRefName,baseRefName,statusCheckRollup,author'

/** GitHub's state and draft flag as the card's look; null for a state it doesn't know. */
export function prLookOf(state: unknown, draft: unknown): PrLook | null {
  if (state === 'MERGED') return 'merged'
  if (state === 'CLOSED') return 'closed'
  if (state === 'OPEN') return draft === true ? 'draft' : 'open'
  return null
}

type Rollup = Parameters<typeof ciOf>[0]

/** A PR's checks counted, each read as `ciOf` reads it: a failure, one running, else passed. */
export function checksCount(rollup: Rollup): PrChecks {
  const each = (rollup ?? []).map((c) => ciOf([c]))
  return { total: each.length, failed: each.filter((x) => x === 'red').length, running: each.filter((x) => x === 'running').length }
}

const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0)
const str = (v: unknown): string => (typeof v === 'string' ? v : '')

/** `gh pr view --json` read into a card; null when it isn't a PR GitHub described. */
export function prCardOf(json: unknown): PrCard | null {
  if (!json || typeof json !== 'object') return null
  const j = json as Record<string, unknown>
  const look = prLookOf(j.state, j.isDraft)
  if (!look) return null
  const author = j.author && typeof j.author === 'object' ? str((j.author as Record<string, unknown>).login) : ''
  return {
    look,
    title: str(j.title),
    additions: num(j.additions),
    deletions: num(j.deletions),
    files: num(j.changedFiles),
    head: str(j.headRefName),
    base: str(j.baseRefName),
    author,
    checks: checksCount(Array.isArray(j.statusCheckRollup) ? (j.statusCheckRollup as Rollup) : []),
  }
}

/** A commit's count as git prints it: '3 files changed, 42 insertions(+), 7 deletions(-)'; null when it says none. */
export function commitStatOf(line: string): { files: number; plus: number; minus: number } | null {
  const files = /(\d+) files? changed/.exec(line)
  if (!files) return null
  return { files: Number(files[1]), plus: Number(/(\d+) insertions?\(\+\)/.exec(line)?.[1] ?? 0), minus: Number(/(\d+) deletions?\(-\)/.exec(line)?.[1] ?? 0) }
}

/**
 * The small bar under a change, as GitHub's: `cells` cells, the lines added in green then those taken away in red, by
 * their share; a change of fewer lines than cells fills only as many cells as it has lines, the rest stays empty. A
 * side that changed keeps one cell at least, however small next to the other.
 */
export function diffCells(plus: number, minus: number, cells = 10): { plus: number; minus: number; rest: number } {
  const p = Math.max(0, Math.round(plus))
  const m = Math.max(0, Math.round(minus))
  const total = p + m
  if (total === 0 || cells <= 0) return { plus: 0, minus: 0, rest: Math.max(0, cells) }
  const filled = Math.min(cells, total)
  let green = Math.round((p / total) * filled)
  if (p > 0 && green === 0) green = 1
  if (m > 0 && green === filled) green = filled - 1
  return { plus: green, minus: filled - green, rest: cells - filled }
}

/** A page's key, for its card and the browser that showed it: its address without what only scrolls inside it, nor a last slash. */
export const pageKey = (url: string): string => url.trim().replace(/#.*$/, '').replace(/\/+$/, '')
