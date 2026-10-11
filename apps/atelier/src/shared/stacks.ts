/**
 * Le catalogue des stacks. Une seule table qui dit, pour chaque stack :
 * son logo, sa couleur de marque, et le skill qu'un agent doit load
 * pour y travailler. Ajouter une stack, c'est addProject une ligne ici.
 */
export type Stack =
  | 'Flutter'
  | 'Next.js'
  | 'NestJS'
  | 'Supabase'
  | 'Firebase'
  | 'TypeScript'

export type StackInfo = {
  /** le slug simple-icons, CC0 — les paths SVG viennent de là */
  icon: string
  /** la couleur officielle de la marque */
  tint: string
  /** le skill qu'un agent charge pour travailler sur ce périmètre */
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

/** Le skill d'une stack, ou '—' si elle n'en a pas. */
export const skillOf = (stack: string): string => stackInfo(stack)?.skill ?? '—'
