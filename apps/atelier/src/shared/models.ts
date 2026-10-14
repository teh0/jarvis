import type { PhaseStep } from './phases.js'

/**
 * The model each phase of a ticket works with (Réglages › Modèles): the subagents the ticket's
 * session sends are named with it — the plan, the implementers, the review, the scenario and the
 * demo. The session itself keeps its own model (main/jarvis.ts).
 */

/** The models Claude Code names by alias. */
export const MODELS = ['fable', 'opus', 'sonnet', 'haiku'] as const
export type ModelId = (typeof MODELS)[number]

export const MODEL_NAMES: Record<ModelId, string> = { fable: 'Fable', opus: 'Opus', sonnet: 'Sonnet', haiku: 'Haiku' }

export type PhaseModels = Record<PhaseStep, ModelId>

/** Fable plans, Sonnet builds and plays the demo, Opus reviews. */
export const DEFAULT_PHASE_MODELS: PhaseModels = { plan: 'fable', implement: 'sonnet', review: 'opus', demo: 'sonnet' }

/** The stored setting, with the defaults for what it doesn't say (or says wrong). */
export function phaseModelsOf(raw: string): PhaseModels {
  let stored: Record<string, unknown> = {}
  try {
    stored = JSON.parse(raw) ?? {}
  } catch {
    /* unreadable: the defaults */
  }
  const out = { ...DEFAULT_PHASE_MODELS }
  for (const step of Object.keys(out) as PhaseStep[]) {
    const v = stored[step]
    if (typeof v === 'string' && (MODELS as readonly string[]).includes(v)) out[step] = v as ModelId
  }
  return out
}
