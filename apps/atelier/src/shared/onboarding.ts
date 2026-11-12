import { daysLeft, type FigmaAccount } from './figma'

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

/** The steps, in order. */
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
 * Figma is in place once I can read designs: an account whose token Figma took and that hasn't run out. A web sign-in
 * alone only shows them in a tab (docs: two mechanisms, display and MCP access).
 */
export const figmaReady = (accounts: Pick<FigmaAccount, 'token'>[], now = new Date()): boolean =>
  accounts.some((a) => a.token?.state === 'ok' && daysLeft(a.token.expiresAt, now) !== 0)

/**
 * The MCP server the welcome recommends for every project, on by default: a catalogue entry (shared/mcp.ts) a developer
 * wants whatever the project, that needs no value. What ties to a stack or a product (Sentry, Supabase, Expo…) is each
 * project's setup; Figma has its own step (Framelink per account), the browser is Jarvis's own.
 */
export const RECOMMENDED_MCP = 'context7'
