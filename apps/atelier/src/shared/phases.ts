import type { Chapter } from './readable.js'

/**
 * A ticket session's four phases (the foundation update is the review's closing check), and what belongs to each: its chapters, a moment, the context
 * it filled. Each phase has its colour (`--phase-<step>`, index.css), used only by the session
 * graph and the tokens gauge, always next to the phase's name (langage.md).
 */

export const PHASES = [
  { step: 'plan', label: 'Plan' },
  { step: 'implement', label: 'Code' },
  { step: 'review', label: 'Relecture' },
  { step: 'demo', label: 'Démo' },
] as const

export type PhaseStep = (typeof PHASES)[number]['step']

/**
 * The phase a skill works for, whoever loads it: a subagent sent by the review to fix the code
 * loads `jarvis:implement`, so its work is Code's. '' for a skill of no phase.
 */
const SKILL_STEP: Record<string, PhaseStep> = {
  plan: 'plan',
  implement: 'implement',
  tdd: 'implement',
  debug: 'implement',
  review: 'review',
  'foundation-update': 'review',
  demo: 'demo',
  simulator: 'demo',
}
export const stepOfSkill = (skill: string): PhaseStep | '' => SKILL_STEP[skill.replace(/^[\w-]+:/, '')] ?? ''

/**
 * The phase a subagent works for: the skill it loaded, else the words of its description — an
 * implementer is often sent with a brief and no skill (« Correction tour 2 », « Implémentation
 * tâche 1 »). The review's words come first: « Relecture tâche 1 » is a review. '' when nothing says.
 */
export function stepOfSubagent(card: { skill: string; description: string }): PhaseStep | '' {
  const bySkill = stepOfSkill(card.skill)
  if (bySkill) return bySkill
  const d = card.description.toLowerCase()
  if (/relecture|review|fondation|foundation/.test(d)) return 'review'
  if (/sc[ée]nario|d[ée]mo/.test(d)) return 'demo'
  if (/correct|impl[ée]ment|fix|code|tâche|task/.test(d)) return 'implement'
  if (/\bplan\b/.test(d)) return 'plan'
  return ''
}

/** A phase's colour, as CSS: the token of its step. */
export const phaseColor = (step: PhaseStep): string => `var(--phase-${step})`

/** A phase's step, from its label ("Relecture" → "review"); the first phase for an unknown one. */
export const stepOf = (label: string): PhaseStep => PHASES.find((p) => p.label === label)?.step ?? PHASES[0].step

/**
 * Which phase a chapter belongs to: its own label when it's one of the route's,
 * otherwise the phase before it (a skill loaded mid-step, the preparation).
 */
export function phaseOf(chapters: Chapter[], c: Chapter): string {
  const labels: readonly string[] = PHASES.map((p) => p.label)
  for (let i = chapters.indexOf(c); i >= 0; i--) if (labels.includes(chapters[i].label)) return chapters[i].label
  return PHASES[0].label
}

/** The chapter running at a moment: the last one started by then. */
export const chapterAt = (chapters: Chapter[], at: string): Chapter | undefined =>
  chapters.findLast((x) => x.startedAt <= at)

/** The phase at a moment: its chapter's; the first phase before any chapter. */
export function phaseAt(chapters: Chapter[], at: string): string {
  const c = chapterAt(chapters, at)
  return c ? phaseOf(chapters, c) : PHASES[0].label
}

/** The main session's context fill at one moment: what its window held after that turn. */
export type FillPoint = { at: string; filled: number }

/** What fills the window now, by origin: the baseline, then each phase that added to it. */
export type FillShare = { step: PhaseStep | 'baseline'; tokens: number }

/**
 * Who filled the window: the first turn's fill is the baseline (what was loaded before talking —
 * no phase did it); each later increase goes to the phase whose chapter covers that turn.
 *
 * A compaction makes the fill DROP: the session restarts from a summary of everything. The summary
 * keeps a bit of each part, so every share (baseline included) shrinks in proportion, and the new
 * total is the lower fill. Not exact — nobody knows what the summary kept — but it keeps the sum
 * true and never invents a phase's weight.
 *
 * Returned in the phases' order, baseline first, without empty shares; they add up to the last fill.
 */
export function fillByPhase(points: FillPoint[], chapters: Chapter[]): FillShare[] {
  const shares = new Map<FillShare['step'], number>()
  let total = 0
  for (const [i, p] of points.entries()) {
    if (i === 0) {
      shares.set('baseline', p.filled)
      total = p.filled
      continue
    }
    const delta = p.filled - total
    if (delta >= 0) {
      const step = stepOf(phaseAt(chapters, p.at))
      shares.set(step, (shares.get(step) ?? 0) + delta)
    } else if (total > 0) {
      const k = p.filled / total
      for (const [s, n] of shares) shares.set(s, n * k)
    }
    total = p.filled
  }
  return (['baseline', ...PHASES.map((p) => p.step)] as FillShare['step'][])
    .map((step) => ({ step, tokens: Math.round(shares.get(step) ?? 0) }))
    .filter((s) => s.tokens > 0)
}
