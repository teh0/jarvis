import type { Scope } from './types.js'

/**
 * The stack catalogue. A single table that gives, for each stack: its logo,
 * its brand color, and the skill an agent must load to work on it. Adding a
 * stack means adding a line here, and its detection rule in
 * `src/main/projects.ts`. A stack without a skill says so ('—').
 */
export type Stack =
  | 'Flutter'
  | 'Next.js'
  | 'Nuxt'
  | 'Expo'
  | 'React Native'
  | 'NestJS'
  | 'AdonisJS'
  | 'Node.js'
  | 'Supabase'
  | 'Firebase'
  | 'Laravel'
  | 'Python'
  | 'Android'
  | 'iOS'
  | 'Terraform'
  | 'Kubernetes'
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
  Nuxt: { icon: 'siNuxt', tint: '#00DC82', skill: '—' },
  Expo: { icon: 'siExpo', tint: '#1C2024', skill: '—' },
  'React Native': { icon: 'siReact', tint: '#61DAFB', skill: '—' },
  NestJS: { icon: 'siNestjs', tint: '#E0234E', skill: 'dev-nestjs' },
  AdonisJS: { icon: 'siAdonisjs', tint: '#5A45FF', skill: '—' },
  'Node.js': { icon: 'siNodedotjs', tint: '#5FA04E', skill: '—' },
  Supabase: { icon: 'siSupabase', tint: '#3FCF8E', skill: 'dev-supabase' },
  Firebase: { icon: 'siFirebase', tint: '#DD2C00', skill: 'dev-firebase' },
  Laravel: { icon: 'siLaravel', tint: '#FF2D20', skill: '—' },
  Python: { icon: 'siPython', tint: '#3776AB', skill: '—' },
  Android: { icon: 'siAndroid', tint: '#3DDC84', skill: '—' },
  iOS: { icon: 'siIos', tint: '#000000', skill: '—' },
  Terraform: { icon: 'siTerraform', tint: '#844FBA', skill: '—' },
  Kubernetes: { icon: 'siKubernetes', tint: '#326CE5', skill: '—' },
  TypeScript: { icon: 'siTypescript', tint: '#3178C6', skill: '—' },
}

export const stackInfo = (stack: string): StackInfo | null =>
  (STACKS as Record<string, StackInfo>)[stack] ?? null

/** A stack's skill, or '—' if it has none. */
export const skillOf = (stack: string): string => stackInfo(stack)?.skill ?? '—'

/** Tools and examples are shown unchecked: the human keeps them in one click. */
export const checkedByDefault = (scope: Scope): boolean => scope.kind === 'app' || scope.kind === 'library'
