/**
 * Jarvis's first launch, 'the welcome' (onboarding): one step a screen, from what Jarvis is to the first project. Shown
 * when there is no project yet and the welcome was never finished nor left; ⌘K 'See the welcome again' brings it back.
 */

/** The tools a session needs on this Mac, in the order they are checked. */
export type ToolName = 'claude' | 'gh' | 'git' | 'node'

/** One tool, as read on this Mac: where it is, its version, and how to install it when it is missing. */
export type ToolCheck = {
  name: ToolName
  /** its path, null when it isn't installed */
  path: string | null
  version: string | null
  /** the command that installs it */
  install: string
}

/** The steps, in order. GitHub, Figma and the global MCP tools are filled by tranches 2 and 3. */
export const ONBOARDING_STEPS = ['welcome', 'tools', 'claude', 'github', 'figma', 'mcp', 'projects', 'ready'] as const
export type OnboardingStepId = (typeof ONBOARDING_STEPS)[number]

/** The setting that remembers the welcome was finished or left. */
export const ONBOARDED = 'onboarded'

/** The welcome shows on its own only to someone with no project who never went through it. */
export const shouldShowOnboarding = (projects: number, onboarded: boolean): boolean => projects === 0 && !onboarded

/** Every step but the welcome can be left for later. */
export const canSkip = (id: OnboardingStepId): boolean => id !== 'welcome'

/** The step after `id`; the last one stays where it is. */
export const stepAfter = (id: OnboardingStepId): OnboardingStepId => ONBOARDING_STEPS[Math.min(ONBOARDING_STEPS.indexOf(id) + 1, ONBOARDING_STEPS.length - 1)]

/** The step before `id`; the first one stays where it is. */
export const stepBefore = (id: OnboardingStepId): OnboardingStepId => ONBOARDING_STEPS[Math.max(ONBOARDING_STEPS.indexOf(id) - 1, 0)]

/**
 * How each step looks in the column: the current one lit, a satisfied one ticked wherever it stands (the person just
 * goes on), the welcome ticked once passed, any other still to come.
 */
export function stepLooks(at: OnboardingStepId, done: Partial<Record<OnboardingStepId, boolean>>): Record<OnboardingStepId, 'done' | 'current' | 'later'> {
  const k = ONBOARDING_STEPS.indexOf(at)
  return Object.fromEntries(
    ONBOARDING_STEPS.map((id, i) => [id, id === at ? 'current' : done[id] || (id === 'welcome' && i < k) ? 'done' : 'later']),
  ) as Record<OnboardingStepId, 'done' | 'current' | 'later'>
}
