import type { Scope, ScopeKind } from './types.js'
import { checkedByDefault } from './stacks.js'

/**
 * A project's set-up: the tunnel « Ajouter un projet… » walks through
 * (.scratch/onboarding/map.md). The project exists from the moment its folder
 * is chosen; until the tunnel is finished, its row in Settings › Projects says
 * so and offers to resume where it was left.
 */

export type SetupMode = 'import' | 'create'

export const SETUP_STEPS = [
  'start',
  'create',
  'folder',
  'found',
  'workflows',
  'mcp',
  'sheets',
  'figma',
  'ready',
] as const

export type SetupStep = (typeof SETUP_STEPS)[number]

/** The steps of a tunnel, in order: creating a project replaces the folder step. */
export const stepsOf = (mode: SetupMode): SetupStep[] => [
  'start',
  mode === 'create' ? 'create' : 'folder',
  'found',
  'workflows',
  'mcp',
  'sheets',
  'figma',
  'ready',
]

export const isSetupStep = (s: string): s is SetupStep => (SETUP_STEPS as readonly string[]).includes(s)

/** The steps that chose the project: once it exists, going back to them would make another. */
const BEFORE_PROJECT: SetupStep[] = ['start', 'create', 'folder']
export const isLocked = (step: SetupStep, projectExists: boolean): boolean =>
  projectExists && BEFORE_PROJECT.includes(step)

/** Where a project's set-up stands. A project imported before the tunnel has none. */
export type SetupState = { step: SetupStep; finished: boolean }

/** « Mise en place à finir »: started in the tunnel, not finished. Never an older project. */
export const needsSetup = (s: SetupState | null): boolean => s !== null && !s.finished

/** What Theo decided about a sub-project at « Ce qu'on a trouvé ». */
export type ScopeChoice = {
  path: string
  kept: boolean
  /** app, library, tool or example: the detection's verdict, corrected */
  kind: ScopeKind
  /** added by hand with « Ajouter un dossier… », not found by the detection */
  added: boolean
}

/** A row of « Ce qu'on a trouvé »: a sub-project, and what was decided about it. */
export type FoundRow = Scope & { kept: boolean; added: boolean }

/**
 * The rows of « Ce qu'on a trouvé »: what the detection sees now, then the
 * folders added by hand. A choice corrects a row; a row without a choice is
 * kept as detected — a sub-project that appears later is not hidden.
 *
 * `added` holds the scopes of the folders added by hand, each read on disk.
 */
export function foundRows(detected: Scope[], choices: ScopeChoice[], added: Scope[]): FoundRow[] {
  const byPath = new Map(choices.map((c) => [c.path, c]))
  const apply = (s: Scope, isAdded: boolean): FoundRow => {
    const c = byPath.get(s.path)
    return { ...s, kept: c?.kept ?? checkedByDefault(s), kind: c?.kind ?? s.kind, added: isAdded }
  }
  const seen = new Set(detected.map((s) => s.path))
  return [
    ...detected.map((s) => apply(s, false)),
    ...added.filter((s) => !seen.has(s.path) && byPath.get(s.path)?.added).map((s) => apply(s, true)),
  ]
}

/** The project's scopes: the kept rows, with their role. */
export const keptScopes = (rows: FoundRow[]): Scope[] =>
  rows.filter((r) => r.kept).map(({ kept: _kept, added: _added, ...s }) => s)

/** The rows as choices, to be stored. */
export const choicesOf = (rows: FoundRow[]): ScopeChoice[] =>
  rows.map((r) => ({ path: r.path, kept: r.kept, kind: r.kind, added: r.added }))

/**
 * The project's sub-projects, as a session reads them: where each part lives
 * and its stack, so an agent knows where to look from the first minute. Empty
 * for a project in one piece: there is nothing to point at.
 */
export function subProjectsRole(scopes: Scope[]): string {
  if (scopes.length === 0 || (scopes.length === 1 && scopes[0].path === '.')) return ''
  const kind: Record<ScopeKind, string> = { app: '', library: ' (librairie)', tool: ' (outil)', example: ' (exemple)' }
  return [
    '═══ LE PROJET ═══',
    '',
    'Ses sous-projets, détectés par l\'atelier et validés par l\'utilisateur :',
    ...scopes.map((s) => `- ${s.path} : ${s.stacks.map((h) => h.stack).join(' + ')}${kind[s.kind]}`),
  ].join('\n')
}
