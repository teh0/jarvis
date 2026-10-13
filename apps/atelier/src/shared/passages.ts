import type { Chapter, SubagentCard } from './readable.js'
import { PHASES, phaseOf, stepOf, type PhaseStep } from './phases.js'

/**
 * A ticket session's phases, as a line: the session is the grey line, each passage through a phase
 * an arch in the phase's colour that leaves it and comes back, left to right in time order. A second
 * passage through the same phase is numbered (« Code ⟳2 »), so back-and-forths read at a glance.
 *
 * Subagents sent together (Fondation and Scénario) open two phases at once: they share a slot, one
 * arch above the line and one below. The screen only draws what this returns.
 */

/** One passage through a phase: its chapters back to back, until another phase starts. */
export type Passage = {
  key: string
  step: PhaseStep
  label: string
  /** 1 for the first passage through its phase, 2 for the second… */
  round: number
  start: number
  end: number
  duration: number
  inProgress: boolean
  cards: SubagentCard[]
  /** what its subagents spent, null when none reported it */
  tokens: number | null
}

/** A position on the line: one passage, or two sent together (the second below the line). */
export type Slot = {
  above: Passage
  below?: Passage
  /** its share of the line's width (flex-grow), from the longer of its passages */
  weight: number
}

export type Track = { slots: Slot[]; /** some slot has an arch below the line */ stacked: boolean }

/** How close two passages must start to count as sent together. */
export const TOGETHER_MS = 90_000

/**
 * The weight of a passage on the line: the square root of its minutes, from half a minute up.
 * Linear widths make a two-minute review a sliver next to forty minutes of code; equal widths say
 * nothing of where the time went. The root keeps the order of magnitude and every label readable.
 */
export const weightOf = (ms: number): number => Math.round(Math.sqrt(Math.max(ms, 30_000) / 60_000) * 100) / 100

/** The passages through the phases, in time order; `now` closes the one still at work. */
export function passages(chapters: Chapter[], now: number): Passage[] {
  const out: Passage[] = []
  const rounds = new Map<PhaseStep, number>()
  for (const c of chapters) {
    const label = phaseOf(chapters, c)
    const step = stepOf(label)
    const start = Date.parse(c.startedAt)
    const cardsEnd = c.cards.map((x) => (x.endedAt ? Date.parse(x.endedAt) : now))
    const end = Math.max(c.inProgress ? now : Date.parse(c.endedAt), ...cardsEnd)
    const last = out.at(-1)
    // A skill loaded mid-step (tdd in Code), or the same step skill again: the passage goes on.
    if (last && last.step === step) {
      last.end = Math.max(last.end, end)
      last.duration = last.end - last.start
      last.inProgress ||= c.inProgress
      last.cards.push(...c.cards)
      last.tokens = tokensOf(last.cards)
      continue
    }
    const round = (rounds.get(step) ?? 0) + 1
    rounds.set(step, round)
    out.push({
      key: c.key,
      step,
      label,
      round,
      start,
      end,
      duration: Math.max(0, end - start),
      inProgress: c.inProgress,
      cards: [...c.cards],
      tokens: tokensOf(c.cards),
    })
  }
  return out
}

const tokensOf = (cards: SubagentCard[]): number | null =>
  cards.some((x) => x.tokens != null) ? cards.reduce((n, x) => n + (x.tokens ?? 0), 0) : null

/** The passages laid out on the line: one slot each, two when sent together. */
export function layoutTrack(ps: Passage[]): Track {
  const slots: Slot[] = []
  for (const p of ps) {
    const s = slots.at(-1)
    const together = s && !s.below && p.start - s.above.start <= TOGETHER_MS && s.above.end > p.start
    if (together) {
      s.below = p
      s.weight = weightOf(Math.max(s.above.duration, p.duration))
    } else slots.push({ above: p, weight: weightOf(p.duration) })
  }
  return { slots, stacked: slots.some((s) => s.below) }
}

/** The line of a session's phases, from its chapters. */
export const phaseTrack = (chapters: Chapter[], now: number): Track => layoutTrack(passages(chapters, now))

/** A passage on its phase's line: where it starts and ends, in pixels from the left. */
export type Segment = { key: string; row: number; x1: number; x2: number }
/** `now`: where the session stands, in pixels — Jarvis's line runs up to it. */
export type Lanes = { rows: PhaseStep[]; segments: Segment[]; width: number; now: number }

/** In time, a minute is always this wide: the line grows slowly, steadily, as the session works. */
export const PX_PER_MIN = 20
const MIN_SEGMENT = 32
/** Flattened, every passage takes this width, side by side when sent together. */
const FLAT_WIDTH = 80
const FLAT_GAP = 14

/**
 * One line per phase met (in the phases' order). In time (the default), positions follow the clock
 * linearly from the first passage, up to `now`: the in-progress passage and Jarvis's line keep
 * growing, and a switch to another phase shows as the moment the next line starts. Flattened, time
 * is dropped: each passage gets the same width, in the order they started, passages sent together
 * sharing a place — a macro view of the back-and-forths.
 */
/** Passages sent together start side by side, this far apart, rather than nested in each other. */
const SIDE_BY_SIDE = 14

export function swimlanes(ps: Passage[], o: { now?: number; flat?: boolean } = {}): Lanes {
  const lanes = rawLanes(ps, o)
  // Two passages leaving Jarvis at the same place would draw one inside the other: the later ones
  // in the group shift right, so they read as parallel branches.
  const seen = new Map<number, number>()
  const segments = lanes.segments.map((x) => {
    const n = seen.get(x.x1) ?? 0
    seen.set(x.x1, n + 1)
    return n === 0 ? x : { ...x, x1: x.x1 + n * SIDE_BY_SIDE, x2: x.x2 + n * SIDE_BY_SIDE }
  })
  return { ...lanes, segments, width: Math.max(lanes.width, ...segments.map((x) => x.x2)) }
}

function rawLanes(ps: Passage[], o: { now?: number; flat?: boolean }): Lanes {
  const rows = PHASES.map((x) => x.step).filter((step) => ps.some((p) => p.step === step))
  if (ps.length === 0) return { rows, segments: [], width: 0, now: 0 }
  const row = (p: Passage): number => rows.indexOf(p.step)
  if (o.flat) {
    const byStart = [...ps].sort((a, b) => a.start - b.start)
    const segments: Segment[] = []
    let slot = -1
    let slotStart = -Infinity
    for (const p of byStart) {
      if (p.start - slotStart > TOGETHER_MS) {
        slot += 1
        slotStart = p.start
      }
      const x1 = slot * (FLAT_WIDTH + FLAT_GAP)
      segments.push({ key: p.key, row: row(p), x1, x2: x1 + FLAT_WIDTH })
    }
    const width = (slot + 1) * (FLAT_WIDTH + FLAT_GAP)
    return { rows, segments: ps.map((p) => segments.find((x) => x.key === p.key)!), width, now: width }
  }
  const t0 = Math.min(...ps.map((p) => p.start))
  const end = Math.max(o.now ?? 0, ...ps.map((p) => p.end))
  const xOf = (t: number): number => Math.round(((t - t0) / 60_000) * PX_PER_MIN)
  const segments = ps.map((p) => {
    const x1 = xOf(p.start)
    return { key: p.key, row: row(p), x1, x2: Math.max(xOf(p.end), x1 + MIN_SEGMENT) }
  })
  const now = xOf(end)
  return { rows, segments, width: Math.max(now, ...segments.map((x) => x.x2)), now }
}
