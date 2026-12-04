// When a line of the thread is drawn again: only when what it shows changed. The thread draws on every frame while I
// write, and a long conversation holds hundreds of lines (Theo, 2026-11-09: « ça freeze de plus en plus quand j'ajoute
// une image ou un message »): drawn whole each time, the window froze.
import { revOf, type ChatState } from '../../../../shared/chat'
import type { Block, Ctx } from '@/components/conversation/blocks'
import type { Author } from '@/components/conversation/members'

/**
 * What a block shows, in a few characters: the same while nothing in it changed. An item and a call by their revision
 * (shared/chat.ts, `revOf`: the reducer changes them in place), a turn's work by the newest of its items and calls; a
 * run's end and the words being written by what they hold.
 */
export function sigOf(s: ChatState, b: Block): string {
  switch (b.kind) {
    case 'item':
      return String(revOf(s, b.item))
    case 'work':
      return `${b.live}:${b.since}:${b.durationMs}:${b.files}:${b.items.length}:${b.items.reduce((n, x) => Math.max(n, revOf(s, x), ...(x.kind === 'tools' ? x.calls.map((c) => revOf(s, c)) : [])), 0)}`
    case 'run':
      return `${b.durationMs}|${b.source}|${b.head}|${b.files.map((f) => `${f.path}:${f.plus}:${f.minus}:${f.edits?.length ?? 0}`).join(',')}`
    case 'writing':
      return b.text
    case 'live':
      return `${b.live.said}|${b.live.detail}|${b.live.since}`
  }
}

/** What a line of the thread (stream.tsx, `BlockLine`) is drawn from. */
export type LineProps = {
  block: Block
  sig: string
  author: Author
  head: string | null
  working: boolean
  fresh: boolean
  live: boolean
  settling?: boolean
  results: unknown[]
  ctx: Ctx
}

const modelOf = (a: Author): string => ('model' in a ? (a.model ?? '') : '')

/** Two drawings of a thread's line that would show the same: its block unchanged (`sig`, the same item or calls), and the rest. */
export function sameLine(a: LineProps, b: LineProps): boolean {
  const x = a.block
  const y = b.block
  if (a.sig !== b.sig || x.kind !== y.kind || x.id !== y.id) return false
  if (x.kind === 'item' && x.item !== (y as typeof x).item) return false
  if (x.kind === 'work' && x.items.some((w, k) => w !== (y as typeof x).items[k])) return false
  const p = a.author
  const q = b.author
  if (p.kind !== q.kind || (p.kind === 'agent' && q.kind === 'agent' && p.role !== q.role) || modelOf(p) !== modelOf(q)) return false
  return (
    a.head === b.head &&
    a.working === b.working &&
    a.fresh === b.fresh &&
    a.live === b.live &&
    a.settling === b.settling &&
    a.ctx === b.ctx &&
    a.results.length === b.results.length &&
    (a.results.length === 0 || JSON.stringify(a.results) === JSON.stringify(b.results))
  )
}

/**
 * Two drawings of a team view's message (teamView.tsx, `TeamLine`) that would show the same: the message is made again
 * on each render, of the same strings and the same agent — its fields compared one by one —, its agent at the same
 * revision (`rev`), every other prop the same.
 */
export function sameMessage<P extends { m: object }>(a: P, b: P): boolean {
  const same = (x: object, y: object): boolean => {
    const keys = Object.keys(x) as (keyof typeof x)[]
    return keys.length === Object.keys(y).length && keys.every((k) => x[k] === y[k])
  }
  const { m: am, ...ar } = a
  const { m: bm, ...br } = b
  return same(am, bm) && same(ar, br)
}
