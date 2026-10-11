/**
 * The stack catalogue. A single table that gives, for each stack: its logo,
 * its brand color, and the skill an agent must load to work on it. Adding a
 * stack means adding a line here.
 */
export type Stack =
  | 'Flutter'
  | 'Next.js'
  | 'NestJS'
  | 'Supabase'
  | 'Firebase'
  | 'TypeScript'

export type StackInfo = {
  /** the simple-icons slug, CC0 — the SVG paths come from there */
  icon: string
  /** the brand's official color */
  tint: string
  /** the skill an agent loads to work on this scope */
  skill: string
}

export const STACKS: Record<Stack, StackInfo> = {
  Flutter: { icon: 'siFlutter', tint: '#02569B', skill: 'dev-flutter' },
  'Next.js': { icon: 'siNextdotjs', tint: '#000000', skill: 'dev-nextjs' },
  NestJS: { icon: 'siNestjs', tint: '#E0234E', skill: 'dev-nestjs' },
  Supabase: { icon: 'siSupabase', tint: '#3FCF8E', skill: 'dev-supabase' },
  Firebase: { icon: 'siFirebase', tint: '#DD2C00', skill: 'dev-firebase' },
  TypeScript: { icon: 'siTypescript', tint: '#3178C6', skill: '—' },
}

export const stackInfo = (stack: string): StackInfo | null =>
  (STACKS as Record<string, StackInfo>)[stack] ?? null

/** A stack's skill, or '—' if it has none. */
export const skillOf = (stack: string): string => stackInfo(stack)?.skill ?? '—'
