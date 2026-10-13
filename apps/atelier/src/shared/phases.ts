import type { Chapter } from './readable.js'

/**
 * A ticket session's five phases, and what belongs to each: its chapters, a moment, the context
 * it filled. Each phase has its colour (`--phase-<step>`, index.css), used only by the session
 * graph and the tokens gauge, always next to the phase's name (langage.md).
 */

export const PHASES = [
  { step: 'plan', label: 'Plan' },
  { step: 'implement', label: 'Code' },
  { step: 'review', label: 'Relecture' },
  { step: 'foundation', label: 'Fondation' },
  { step: 'demo', label: 'Démo' },
] as const

export type PhaseStep = (typeof PHASES)[number]['step']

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
