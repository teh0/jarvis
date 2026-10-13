import type { Chapter, SubagentCard } from './readable.js'
import { PHASES, phaseOf, stepOf, stepOfSubagent, type PhaseStep } from './phases.js'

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

/** A passage on its phase's line: where it starts and ends, in pixels from the left. */
export type Segment = { key: string; row: number; x1: number; x2: number }
/** `now`: where the session stands, in pixels — Jarvis's line runs up to it. */
/**
 * A subagent a passage sent to work for another phase (the review's implementer, fixing the code):
 * on that phase's line (`row`), from its launch to its end inside the passage, linked to the
 * passage's line (`from`). The passage stays the phase at work.
 */
export type Delegation = {
  key: string
  card: SubagentCard
  /** the passage that sent it */
  passage: string
  /** the passage's line and phase */
  from: number
  fromStep: PhaseStep
  row: number
  x1: number
  x2: number
  inProgress: boolean
}
export type Lanes = { rows: PhaseStep[]; segments: Segment[]; delegations: Delegation[]; width: number; now: number }

/** In time, a minute is always this wide: the line grows slowly, steadily, as the session works. */
export const PX_PER_MIN = 20
/** Room for a passage's curves and its duration: a shorter one is widened, the rest moved along. */
const MIN_SEGMENT = 100
/** Flattened, every passage takes this width. */
const FLAT_WIDTH = MIN_SEGMENT
const FLAT_GAP = 14

/**
 * One line per phase met (in the phases' order), and the passages one after the other: each leaves
 * Jarvis's line once the one before has come back to it, so no two ever cross — work done side by
 * side (a check still running as the next phase starts) reads as a sequence, its true time kept in
 * the passage's duration. In time (the default), a minute is always as wide, from the first passage
 * up to `now`, and the in-progress passage and Jarvis's line keep growing; a passage too short to
 * read is widened and moves the rest along. Flattened, time is dropped: every passage gets the same
 * width — a macro view of the back-and-forths.
 */
export function swimlanes(ps: Passage[], o: { now?: number; flat?: boolean } = {}): Lanes {
  // The subagents working for another phase than their passage's: their phase gets its line too.
  const delegated = ps.flatMap((p) =>
    p.cards.map((card) => ({ p, card, step: stepOfSubagent(card) })).filter((x) => x.step !== '' && x.step !== x.p.step),
  )
  const rows = PHASES.map((x) => x.step).filter((step) => ps.some((p) => p.step === step) || delegated.some((x) => x.step === step))
  if (ps.length === 0) return { rows, segments: [], delegations: [], width: 0, now: 0 }
  const row = (p: Passage): number => rows.indexOf(p.step)
  const byStart = [...ps].sort((a, b) => a.start - b.start || a.end - b.end)
  const laid = ((): { segments: Segment[]; width: number; now: number } => {
    if (o.flat) {
      const placed = byStart.map((p, i) => {
        const x1 = i * (FLAT_WIDTH + FLAT_GAP)
        return { key: p.key, row: row(p), x1, x2: x1 + FLAT_WIDTH }
      })
      const width = ps.length * (FLAT_WIDTH + FLAT_GAP)
      return { segments: ps.map((p) => placed.find((x) => x.key === p.key)!), width, now: width }
    }
    const t0 = byStart[0].start
    const end = Math.max(o.now ?? 0, ...ps.map((p) => p.end))
    const px = (t: number): number => Math.round(((t - t0) / 60_000) * PX_PER_MIN)
    // How far the passages placed so far have pushed the clock right, and where the last one ended.
    let shift = 0
    let cursor = 0
    const placed = byStart.map((p) => {
      const x1 = Math.max(px(p.start) + shift, cursor)
      const x2 = Math.max(px(p.end) + x1 - px(p.start), x1 + MIN_SEGMENT)
      shift = x2 - px(p.end)
      cursor = x2
      return { key: p.key, row: row(p), x1, x2 }
    })
    const segments = ps.map((p) => placed.find((x) => x.key === p.key)!)
    const now = px(end) + shift
    return { segments, width: Math.max(now, ...segments.map((x) => x.x2)), now }
  })()
  // A delegation sits inside its passage, in proportion to the passage's time.
  const delegations = delegated.map(({ p, card, step }) => {
    const seg = laid.segments.find((x) => x.key === p.key)!
    const span = Math.max(1, p.end - p.start)
    const at = (t: number): number => seg.x1 + Math.min(1, Math.max(0, (t - p.start) / span)) * (seg.x2 - seg.x1)
    const x1 = at(Date.parse(card.startedAt))
    const x2 = Math.max(at(card.endedAt ? Date.parse(card.endedAt) : p.end), x1 + 6)
    return { key: `${p.key}:${card.name}`, card, passage: p.key, from: seg.row, fromStep: p.step, row: rows.indexOf(step as PhaseStep), x1, x2, inProgress: card.endedAt === null }
  })
  return { rows, ...laid, delegations }
}
