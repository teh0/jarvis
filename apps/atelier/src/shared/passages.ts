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
export type Lanes = { rows: PhaseStep[]; segments: Segment[]; width: number }

/** Pixels for a span of time: the square root keeps a 2-minute review readable next to 40 minutes of code. */
const PX_PER_SQRT_MIN = 28
const MIN_GAP = 4
const MIN_SEGMENT = 16

/**
 * One line per phase met (in the phases' order), time from left to right. Each instant where a
 * passage starts or ends gets a position; a span between two instants is as wide as the square root
 * of its minutes, so long phases don't crush short ones. Drawn under the session's own line: each
 * passage leaves it at its start and comes back at its end.
 */
export function swimlanes(ps: Passage[]): Lanes {
  const rows = PHASES.map((x) => x.step).filter((step) => ps.some((p) => p.step === step))
  const times = [...new Set(ps.flatMap((p) => [p.start, p.end]))].sort((a, b) => a - b)
  const xOf = new Map<number, number>()
  let x = 0
  times.forEach((t, i) => {
    if (i > 0) x += Math.max(MIN_GAP, PX_PER_SQRT_MIN * Math.sqrt((t - times[i - 1]) / 60_000))
    xOf.set(t, Math.round(x))
  })
  const segments = ps.map((p) => {
    const x1 = xOf.get(p.start) ?? 0
    return { key: p.key, row: rows.indexOf(p.step), x1, x2: Math.max(xOf.get(p.end) ?? x1, x1 + MIN_SEGMENT) }
  })
  return { rows, segments, width: Math.max(0, ...segments.map((s) => s.x2)) }
}
