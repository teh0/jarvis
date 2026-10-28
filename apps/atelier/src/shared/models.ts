/**
 * The model of each session Jarvis launches (Réglages › Agents): a discussion — a mission's brain among
 * them — and the setup, each with its model and its effort.
 */

export const EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max'] as const
export type Effort = (typeof EFFORTS)[number]

/** A model as the account offers it (the SDK's `supportedModels`). */
export type ModelChoice = { value: string; name: string; description: string; efforts: Effort[] }

/** A session's agent: its model (an alias or an exact id), its effort ('' for the model's own). */
export type SessionAgent = { model: string; effort: Effort | '' }

/** The sessions Jarvis launches itself, each its own model: a discussion, the setup. */
export const SESSION_KINDS = ['discussion', 'setup'] as const
export type SessionKind = (typeof SESSION_KINDS)[number]
export type SessionAgents = Record<SessionKind, SessionAgent>

/** Opus leads every session by default. */
export const DEFAULT_SESSION_AGENTS: SessionAgents = {
  discussion: { model: 'opus', effort: '' },
  setup: { model: 'opus', effort: '' },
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

/**
 * The model families, from the least to the most able (Theo, 2026-10-28: the frame round an agent's face is finer the
 * smarter its model, Fable at the top).
 */
export const MODEL_TIERS = ['haiku', 'sonnet', 'opus', 'fable'] as const
export type ModelTier = (typeof MODEL_TIERS)[number]

/** A model's family, from its exact id ('claude-opus-5-5', 'claude-3-5-sonnet-…') or an alias ('opus'); null when unknown. */
export function modelTier(model: string | undefined): ModelTier | null {
  const id = (model ?? '').toLowerCase()
  return MODEL_TIERS.find((tier) => new RegExp(`(?:^|-)${tier}(?:-|\\[|$)`).test(id)) ?? null
}

/** A model in words, its family and its version: 'Opus 5.5', 'Haiku 4.5'; the family alone for an alias, '' when unknown. */
export function modelLabel(model: string): string {
  const tier = modelTier(model)
  if (!tier) return ''
  const family = tier.charAt(0).toUpperCase() + tier.slice(1)
  // The version's numbers are the short ones (a date is eight digits): after the family, else before it (Claude 3's ids).
  const after = new RegExp(`${tier}((?:-\\d{1,2}(?!\\d))+)`).exec(model.toLowerCase())?.[1]
  const before = new RegExp(`claude((?:-\\d{1,2}(?!\\d))+)-${tier}`).exec(model.toLowerCase())?.[1]
  const version = (after ?? before ?? '').split('-').filter(Boolean).join('.')
  return version ? `${family} ${version}` : family
}
