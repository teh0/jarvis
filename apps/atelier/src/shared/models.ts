import type { PhaseStep } from './phases.js'

/**
 * The agent of each phase of a ticket (Réglages › Agents): the plan, the implementers, the review,
 * the scenario and the demo are sent as these subagent types, each with its model and its effort.
 * The ticket's session itself keeps its own model (main/jarvis.ts).
 *
 * Claude Code's Agent tool names a model only by alias (fable, opus, sonnet, haiku): a type
 * defined at launch (`--agents`, the SDK's `agents`) carries any model of the account.
 */

export const EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max'] as const
export type Effort = (typeof EFFORTS)[number]

/** A model as the account offers it (the SDK's `supportedModels`). */
export type ModelChoice = { value: string; name: string; description: string; efforts: Effort[] }

/** A phase's agent: its model (an alias or an exact id), its effort ('' for the model's own). */
export type PhaseAgent = { model: string; effort: Effort | '' }
export type PhaseAgents = Record<PhaseStep, PhaseAgent>

/** Fable plans, Sonnet builds and plays the demo, Opus reviews. */
export const DEFAULT_PHASE_AGENTS: PhaseAgents = {
  plan: { model: 'fable', effort: '' },
  implement: { model: 'sonnet', effort: '' },
  review: { model: 'opus', effort: '' },
  demo: { model: 'sonnet', effort: '' },
}

/** The subagent type each phase sends. */
export const AGENT_TYPE: Record<PhaseStep, string> = {
  plan: 'jarvis-plan',
  implement: 'jarvis-code',
  review: 'jarvis-review',
  demo: 'jarvis-demo',
}

/** What each type is for, as Claude Code lists it to the session. */
const PURPOSE: Record<PhaseStep, string> = {
  plan: "Plans a ticket with the jarvis:plan skill, from the plan brief. Send it for the plan, and again when the person changes direction.",
  implement: 'Builds one task of a planned ticket, or reviews one, from the implementer or reviewer prompt of jarvis:implement.',
  review: 'Reviews a ticket (jarvis:review) or updates its foundation (jarvis:foundation-update), from their briefs.',
  demo: 'Writes the test scenario or plays the AI demo (jarvis:demo), from their briefs.',
}

/** The stored setting, with the defaults for what it doesn't say (or says wrong). An older one held models only. */
export function phaseAgentsOf(raw: string): PhaseAgents {
  let stored: Record<string, unknown> = {}
  try {
    stored = JSON.parse(raw) ?? {}
  } catch {
    /* unreadable: the defaults */
  }
  const out = structuredClone(DEFAULT_PHASE_AGENTS)
  for (const step of Object.keys(out) as PhaseStep[]) {
    const v = stored[step]
    if (typeof v === 'string' && v.trim()) out[step].model = v.trim()
    if (v && typeof v === 'object') {
      const o = v as { model?: unknown; effort?: unknown }
      if (typeof o.model === 'string' && o.model.trim()) out[step].model = o.model.trim()
      if (typeof o.effort === 'string' && (EFFORTS as readonly string[]).includes(o.effort)) out[step].effort = o.effort as Effort
    }
  }
  return out
}

/** The subagent types a Jarvis session is launched with: one per phase, its model and effort. */
export function agentDefinitions(a: PhaseAgents): Record<string, { description: string; prompt: string; model: string; effort?: Effort }> {
  return Object.fromEntries(
    (Object.keys(AGENT_TYPE) as PhaseStep[]).map((step) => [
      AGENT_TYPE[step],
      {
        description: PURPOSE[step],
        prompt: "You are a fresh subagent of a Jarvis ticket. The brief you are sent says what to do and which skill to load: load it first and follow it. You didn't see the work before you: that is your qualification.",
        model: a[step].model,
        ...(a[step].effort ? { effort: a[step].effort } : {}),
      },
    ]),
  )
}

/** The sessions Jarvis launches itself, each its own model: the one that carries a ticket, a discussion, a release, the setup, the factory. */
export const SESSION_KINDS = ['ticket', 'discussion', 'release', 'setup', 'factory'] as const
export type SessionKind = (typeof SESSION_KINDS)[number]
export type SessionAgents = Record<SessionKind, PhaseAgent>

/** Opus leads every session by default. */
export const DEFAULT_SESSION_AGENTS: SessionAgents = {
  ticket: { model: 'opus', effort: '' },
  discussion: { model: 'opus', effort: '' },
  release: { model: 'opus', effort: '' },
  setup: { model: 'opus', effort: '' },
  factory: { model: 'opus', effort: '' },
}

/** The stored setting, with the defaults for what it doesn't say. */
export function sessionAgentsOf(raw: string): SessionAgents {
  let stored: Record<string, unknown> = {}
  try {
    stored = JSON.parse(raw) ?? {}
  } catch {
    /* unreadable: the defaults */
  }
  const out = structuredClone(DEFAULT_SESSION_AGENTS)
  for (const kind of SESSION_KINDS) {
    const o = stored[kind] as { model?: unknown; effort?: unknown } | undefined
    if (!o || typeof o !== 'object') continue
    if (typeof o.model === 'string' && o.model.trim()) out[kind].model = o.model.trim()
    if (typeof o.effort === 'string' && (EFFORTS as readonly string[]).includes(o.effort)) out[kind].effort = o.effort as Effort
  }
  return out
}
