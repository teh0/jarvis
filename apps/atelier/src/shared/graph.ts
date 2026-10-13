import type { ThreadEvent } from './thread.js'
import type { Chapter } from './readable.js'
import { chapterAt, phaseAt, phaseOf, stepOf, type PhaseStep } from './phases.js'

/**
 * The session's journal as a git graph (`git log --graph`, GitKraken): newest on top, the ticket
 * session as the trunk on the left, each chapter (a pass through a phase) a branch in its phase's
 * colour that leaves the trunk and comes back to it when the next chapter starts, each subagent a
 * branch off its chapter's, from its launch to its return. Subagents at work at the same time sit
 * side by side.
 *
 * Rows have their own height (text wraps), so the graph is given row by row: what crosses the row,
 * where its dot sits, and the curve where a branch leaves or comes back. The screen only draws it.
 */

/** A line of the journal: an event, or a chapter opening or handing back. */
export type LogItem =
  | { kind: 'event'; at: string; event: ThreadEvent }
  | { kind: 'open' | 'close'; at: string; chapter: Chapter; title: string }

/** A lane's colour: a phase's, or the session's own (the trunk, neutral). */
export type LaneColor = PhaseStep | 'main'

/** A branch leaving lane `from` for lane `to`, or coming back. */
export type Curve = { from: number; to: number; color: LaneColor }

export type GraphRow = {
  item: LogItem
  /** the row's dot: on the lane of the branch it belongs to */
  lane: number
  color: LaneColor
  /** the dot's branch goes on above the dot / below it (else it ends there, or curves) */
  up: boolean
  down: boolean
  /** the other lanes crossing the row from top to bottom (the trunk included) */
  through: { lane: number; color: LaneColor }[]
  /** a branch's first row: it leaves lane `from` at the row's bottom and reaches the dot */
  fork?: Curve
  /** a branch's last row: from the dot, it rejoins lane `to` at the row's top */
  merge?: Curve
}

export type Graph = { rows: GraphRow[]; lanes: number }

type Branch = {
  id: string
  color: LaneColor
  /** the chapter branch a subagent leaves from; null: the trunk */
  parent: string | null
  /** still at work: its line goes on to the top */
  open: boolean
  /** its rows, as indices in the newest-first list */
  rows: number[]
  top: number
  bottom: number
  lane: number
}

/**
 * The journal's rows with their graph. `events`: what the journal shows (already filtered by
 * kind); `phase`: only that phase's events and chapters; `limit`: the newest rows kept.
 */
export function buildGraph(events: ThreadEvent[], chapters: Chapter[], o: { phase?: string | null; limit?: number } = {}): Graph {
  const inPhase = (label: string): boolean => !o.phase || label === o.phase

  // Who each subagent belongs to: the chapter its card sits in.
  const agents = new Map<string, { chapter: Chapter; open: boolean }>()
  for (const c of chapters)
    for (const h of c.highlights) if (h.kind === 'card') agents.set(h.card.name, { chapter: c, open: h.card.endedAt === null })

  // A pass's name: "Relecture", then "Relecture ⟳2".
  const passes = new Map<string, number>()
  const titles = new Map<Chapter, string>()
  for (const c of chapters) {
    const n = (passes.get(c.label) ?? 0) + 1
    passes.set(c.label, n)
    titles.set(c, n > 1 ? `${c.label} ⟳${n}` : c.label)
  }

  // The items, with a rank for ties: a chapter hands back before the next opens, which comes
  // before what happens in it; the last chapter hands back after its last event.
  const items: { item: LogItem; rank: number; i: number }[] = []
  chapters.forEach((c, k) => {
    if (!inPhase(phaseOf(chapters, c))) return
    const title = titles.get(c) ?? c.label
    items.push({ item: { kind: 'open', at: c.startedAt, chapter: c, title }, rank: 1, i: items.length })
    if (!c.inProgress) {
      const rank = chapters[k + 1] && c.endedAt > c.startedAt ? 0 : 3
      items.push({ item: { kind: 'close', at: c.endedAt, chapter: c, title }, rank, i: items.length })
    }
  })
  for (const e of events) {
    if (!inPhase(phaseAt(chapters, e.at))) continue
    // The skill that opens a chapter: the « opens » row already says it.
    if (e.kind === 'skill' && e.agent === 'main' && chapters.some((c) => c.skill === e.text && c.startedAt === e.at)) continue
    items.push({ item: { kind: 'event', at: e.at, event: e }, rank: 2, i: items.length })
  }
  items.sort((a, b) => b.item.at.localeCompare(a.item.at) || b.rank - a.rank || b.i - a.i)
  const list = items.map((x) => x.item)
  const shown = Math.min(list.length, o.limit ?? list.length)

  // Each item's branch.
  const branches = new Map<string, Branch>()
  const branch = (id: string, make: () => Omit<Branch, 'rows' | 'top' | 'bottom' | 'lane'>): Branch => {
    let b = branches.get(id)
    if (!b) branches.set(id, (b = { ...make(), rows: [], top: 0, bottom: 0, lane: 0 }))
    return b
  }
  const chapterBranch = (c: Chapter): Branch =>
    branch(`c:${c.key}`, () => ({ id: `c:${c.key}`, color: stepOf(phaseOf(chapters, c)), parent: null, open: c.inProgress }))
  const owner = list.map((item): Branch | null => {
    if (item.kind !== 'event') return chapterBranch(item.chapter)
    const a = item.event.agent !== 'main' ? agents.get(item.event.agent) : undefined
    if (a) {
      const parent = chapterBranch(a.chapter)
      return branch(`a:${item.event.agent}`, () => ({ id: `a:${item.event.agent}`, color: parent.color, parent: parent.id, open: a.open }))
    }
    const c = chapterAt(chapters, item.at)
    return c ? chapterBranch(c) : null
  })
  owner.forEach((b, i) => b?.rows.push(i))

  // Their extent in rows, and their lanes: lowest free lane, chapters first, a subagent right of
  // its chapter. Two branches share a lane when their rows don't overlap.
  const live = [...branches.values()].filter((b) => b.rows.length > 0)
  for (const b of live) {
    b.bottom = Math.max(...b.rows)
    b.top = b.open ? 0 : Math.min(...b.rows)
  }
  const visible = live.filter((b) => b.top < shown)
  const taken: { top: number; bottom: number }[][] = []
  const order = [...visible].sort((a, b) => Number(a.parent !== null) - Number(b.parent !== null) || b.bottom - a.bottom)
  for (const b of order) {
    const bottom = Math.min(b.bottom, shown - 1)
    let lane = b.parent ? (branches.get(b.parent)?.lane ?? 0) + 1 : 1
    while (taken[lane]?.some((x) => x.top <= bottom && b.top <= x.bottom)) lane += 1
    ;(taken[lane] ??= []).push({ top: b.top, bottom })
    b.lane = lane
  }

  // The parent's lane where a branch leaves (row bottom) or comes back (row top): its chapter's
  // when that one is there, else the trunk (a subagent still at work after its chapter ended).
  const parentLane = (b: Branch, i: number, edge: 'top' | 'bottom'): number => {
    const p = b.parent ? branches.get(b.parent) : undefined
    if (!p || p.rows.length === 0) return 0
    const there = edge === 'bottom' ? p.top <= i && i < p.bottom : (p.top < i || p.open) && i <= p.bottom
    return there ? p.lane : 0
  }

  const rows: GraphRow[] = []
  for (let i = 0; i < shown; i++) {
    const own = owner[i]
    const through: GraphRow['through'] = own ? [{ lane: 0, color: 'main' }] : []
    for (const b of visible) if (b !== own && b.top <= i && i <= b.bottom) through.push({ lane: b.lane, color: b.color })
    through.sort((a, b) => a.lane - b.lane)
    if (!own) {
      rows.push({ item: list[i], lane: 0, color: 'main', up: true, down: true, through })
      continue
    }
    const first = i === own.bottom
    const last = !own.open && i === own.top
    rows.push({
      item: list[i],
      lane: own.lane,
      color: own.color,
      up: !last,
      down: !first,
      through,
      ...(first ? { fork: { from: parentLane(own, i, 'bottom'), to: own.lane, color: own.color } } : {}),
      ...(last ? { merge: { from: own.lane, to: parentLane(own, i, 'top'), color: own.color } } : {}),
    })
  }
  const lanes = rows.reduce((n, r) => Math.max(n, r.lane + 1, ...r.through.map((x) => x.lane + 1)), 1)
  return { rows, lanes }
}
