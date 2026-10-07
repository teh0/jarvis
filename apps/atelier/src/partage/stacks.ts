/**
 * Le catalogue des stacks. Une seule table qui dit, pour chaque stack :
 * son logo, sa couleur de marque, et le skill qu'un agent doit charger
 * pour y travailler. Ajouter une stack, c'est ajouter une ligne ici.
 */
export type Stack =
  | 'Flutter'
  | 'Next.js'
  | 'NestJS'
  | 'Supabase'
  | 'Firebase'
  | 'TypeScript'

export type FicheStack = {
  /** le slug simple-icons, CC0 — les chemins SVG viennent de là */
  icone: string
  /** la couleur officielle de la marque */
  teinte: string
  /** le skill qu'un agent charge pour travailler sur ce périmètre */
  skill: string
}

export const STACKS: Record<Stack, FicheStack> = {
  Flutter: { icone: 'siFlutter', teinte: '#02569B', skill: 'dev-flutter' },
  'Next.js': { icone: 'siNextdotjs', teinte: '#000000', skill: 'dev-nextjs' },
  NestJS: { icone: 'siNestjs', teinte: '#E0234E', skill: 'dev-nestjs' },
  Supabase: { icone: 'siSupabase', teinte: '#3FCF8E', skill: 'dev-supabase' },
  Firebase: { icone: 'siFirebase', teinte: '#DD2C00', skill: 'dev-firebase' },
  TypeScript: { icone: 'siTypescript', teinte: '#3178C6', skill: '—' },
}

export const fiche = (stack: string): FicheStack | null =>
  (STACKS as Record<string, FicheStack>)[stack] ?? null

/** Le skill d'une stack, ou '—' si elle n'en a pas. */
export const skillDe = (stack: string): string => fiche(stack)?.skill ?? '—'
