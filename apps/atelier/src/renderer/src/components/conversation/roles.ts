/**
 * The team's roles (agents/*.md) and each one's colour: what a member is and how it shows, read by its face
 * (members.tsx) and by Jarvis's, made of all of them (ui/jarvis-mark.tsx).
 */

export const ROLES = ['researcher', 'planner', 'builder', 'implementer', 'reviewer', 'investigator', 'demo', 'foundation-updater', 'release'] as const
export type Role = (typeof ROLES)[number] | 'agent'

/** An agent type as the Agent tool names it ('jarvis:planner', 'planner', 'Explore'): its role, else 'agent'. */
export function roleOf(type: unknown): Role {
  const bare = (typeof type === 'string' ? type : '').split(':').pop()?.toLowerCase() ?? ''
  return (ROLES as readonly string[]).includes(bare) ? (bare as Role) : 'agent'
}

/** Each role's colour: one per member, stable, from the tokens (never the red, kept for failures). */
const COLOR: Record<Role, string> = {
  researcher: 'var(--phase-implement)',
  planner: 'var(--chart-7)',
  builder: 'var(--chart-2)',
  implementer: 'var(--chart-3)',
  reviewer: 'var(--chart-5)',
  investigator: 'var(--chart-4)',
  demo: 'var(--phase-demo)',
  'foundation-updater': 'var(--phase-plan)',
  release: 'var(--chart-6)',
  agent: 'var(--text-faint)',
}

export const roleColor = (role: Role): string => COLOR[role]
