/**
 * The pieces of a project's foundation, in the order the setup offers them
 * (« Le parcours de mise en place », « Les champs de jarvis.yaml »). The setup
 * screen shows them as its progression; their state is read from the setup's
 * worktree (the file exists, is committed on `jarvis/setup`, or was passed).
 */
export type Piece = { id: string; file: string; name: string; title: string; optional: boolean }

export const PIECES: Piece[] = [
  { id: 'parts', file: '.jarvis/jarvis.yaml', name: 'Sous-projets', title: 'Les sous-projets', optional: false },
  { id: 'guardrails', file: '.jarvis/guardrails.md', name: 'Garde-fous', title: 'Les garde-fous', optional: false },
  { id: 'product', file: '.jarvis/product.md', name: 'Produit', title: 'Le produit', optional: true },
  // Domain-driven (decision 020): the domains and their ubiquitous language. Not optional.
  { id: 'glossary', file: '.jarvis/glossary.md', name: 'Glossaire', title: 'Les domaines et leurs mots', optional: false },
  // Required since decision 020: it shows the model domain, how one domain is filed.
  { id: 'architecture', file: '.jarvis/architecture.md', name: 'Architecture', title: 'L’architecture', optional: false },
  { id: 'signin', file: '.jarvis/sign-in.md', name: 'Entrer', title: 'Entrer dans l’app', optional: true },
  { id: 'release', file: '.jarvis/release.md', name: 'Livrer', title: 'La livraison', optional: true },
  // The tidy-up: what doesn't fit Jarvis's mould goes, moves or is renamed, in one commit; the list stays as its record.
  { id: 'tidy', file: '.jarvis/cleanup.md', name: 'Ménage', title: 'Le ménage', optional: true },
  { id: 'agents', file: 'AGENTS.md', name: 'AGENTS.md', title: 'La porte d’entrée', optional: false },
]

export type PieceStatus = 'todo' | 'draft' | 'done' | 'skip'

/** A command's proof, run by Jarvis once `jarvis.yaml` is written. */
export type CheckStatus = 'pending' | 'running' | 'ok' | 'red' | 'later'
export type Check = { part: string; kind: 'install' | 'verify' | 'run'; status: CheckStatus; log: string }

/** What the setup screen reads, every second. */
export type SetupState = {
  key: string
  folder: string
  session: string
  alive: boolean
  cwd: string
  statuses: PieceStatus[]
  /** the piece shown: the one being written, otherwise the first left to do; -1 when all are settled */
  current: number
  /** the current piece's file, as it stands on disk */
  text: string
  /** jarvis.yaml, read: the parts and their commands; null if absent or broken */
  parts: { path: string; role: string; see: string; commands: ('install' | 'verify' | 'run')[] }[] | null
  partsError: string
  checks: Check[]
  /** the repo's first level, folders first */
  tree: { name: string; dir: boolean }[]
  /** first-level entries the session has read */
  read: string[]
  commits: number
  /** the session's last sentence */
  last: string
}

/** The first piece neither done nor passed: what the setup works on. */
export function currentPiece(statuses: PieceStatus[]): number {
  const draft = statuses.indexOf('draft')
  if (draft >= 0) return draft
  return statuses.findIndex((s) => s === 'todo')
}

/** The first-level entries a session read, from its tool calls' paths (relative to its folder). */
export function readEntries(paths: string[], cwd: string): string[] {
  const out = new Set<string>()
  const root = cwd.endsWith('/') ? cwd : `${cwd}/`
  for (const p of paths) {
    const rel = p.startsWith(root) ? p.slice(root.length) : p.startsWith('/') ? '' : p.replace(/^\.\//, '')
    const first = rel.split('/')[0]
    if (first && first !== '.git') out.add(rel.includes('/') ? `${first}/` : first)
  }
  return [...out]
}
