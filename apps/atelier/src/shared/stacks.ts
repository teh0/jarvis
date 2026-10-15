
/**
 * The stack catalogue, for the screen: each stack's logo and brand colour. Adding a stack means a
 * line here and its detection rule in `src/main/projects.ts`. Which skill an agent loads for it is
 * the agent's to find among the installed ones, not a table's.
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
}

export const STACKS: Record<Stack, StackInfo> = {
  Flutter: { icon: 'siFlutter', tint: '#02569B' },
  'Next.js': { icon: 'siNextdotjs', tint: '#000000' },
  Nuxt: { icon: 'siNuxt', tint: '#00DC82' },
  Expo: { icon: 'siExpo', tint: '#1C2024' },
  'React Native': { icon: 'siReact', tint: '#61DAFB' },
  NestJS: { icon: 'siNestjs', tint: '#E0234E' },
  AdonisJS: { icon: 'siAdonisjs', tint: '#5A45FF' },
  'Node.js': { icon: 'siNodedotjs', tint: '#5FA04E' },
  Supabase: { icon: 'siSupabase', tint: '#3FCF8E' },
  Firebase: { icon: 'siFirebase', tint: '#DD2C00' },
  Laravel: { icon: 'siLaravel', tint: '#FF2D20' },
  Python: { icon: 'siPython', tint: '#3776AB' },
  Android: { icon: 'siAndroid', tint: '#3DDC84' },
  iOS: { icon: 'siIos', tint: '#000000' },
  Terraform: { icon: 'siTerraform', tint: '#844FBA' },
  Kubernetes: { icon: 'siKubernetes', tint: '#326CE5' },
  TypeScript: { icon: 'siTypescript', tint: '#3178C6' },
}

export const stackInfo = (stack: string): StackInfo | null =>
  (STACKS as Record<string, StackInfo>)[stack] ?? null


