/**
 * The pieces of a project's foundation (`.jarvis/`), as its page shows them.
 * Only some are written at the setup (SETUP_PIECES); the others are written by
 * the step that first needs them, hands in the code (decision 022).
 */
export type Piece = { id: string; file: string; name: string; title: string; optional: boolean }

export const PIECES: Piece[] = [
  { id: 'parts', file: '.jarvis/jarvis.yaml', name: 'Sous-projets', title: 'Les sous-projets', optional: false },
  { id: 'guardrails', file: '.jarvis/guardrails.md', name: 'Garde-fous', title: 'Les garde-fous', optional: false },
  { id: 'product', file: '.jarvis/product.md', name: 'Produit', title: 'Le produit', optional: true },
  // Domain-driven (decision 020): the domains and their ubiquitous language. Grows with the tickets.
  { id: 'glossary', file: '.jarvis/glossary.md', name: 'Glossaire', title: 'Les domaines et leurs mots', optional: false },
  // The model domain, how one domain is filed (decision 020): written by the first ticket that shapes it.
  { id: 'architecture', file: '.jarvis/architecture.md', name: 'Architecture', title: 'L’architecture', optional: false },
  { id: 'signin', file: '.jarvis/sign-in.md', name: 'Connexion', title: 'Se connecter à l’app', optional: true },
  { id: 'release', file: '.jarvis/release.md', name: 'Livrer', title: 'La livraison', optional: true },
  // The tidy-up: what doesn't fit Jarvis's mould goes, moves or is renamed, in one commit. Its list is a
  // draft shown for validation, never committed: git history is the record.
  { id: 'tidy', file: '.jarvis/cleanup.md', name: 'Ménage', title: 'Le ménage', optional: true },
  { id: 'agents', file: 'AGENTS.md', name: 'AGENTS.md', title: 'La porte d’entrée', optional: false },
]

/**
 * What the setup writes, in this order (decision 022): what a project is and
 * how it runs, the tidy-up, and the entry door. The guardrails, the glossary,
 * the architecture, signing in and shipping are written later, by the step
 * that first meets them — the plan, the foundation step, the demo, the
 * release — from a real case rather than guessed on day one. The setup screen
 * shows these as its progression; their state is read from the setup's
 * worktree (the file exists, is committed on `jarvis/setup`, or was passed).
 */
export const SETUP_PIECES: Piece[] = PIECES.filter((p) => ['parts', 'product', 'tidy', 'agents'].includes(p.id))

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
  /** what the AI did last, newest last: what it read, searched, ran, wrote (its tool calls) */
  activity: Activity[]
  /** the session is answering right now (Claude Code's own start/stop hooks), not waiting for you */
  busy: boolean
  /** the setup's PR, once opened */
  pr: { number: number; url: string; state: string } | null
}

/** One of the AI's actions, as the screen says it. */
export type Activity = {
  id: string
  verb: 'read' | 'search' | 'run' | 'write' | 'agent' | 'skill' | 'ask' | 'ticket' | 'setup' | 'secret'
  target: string
}

/** A tool call, said as an action; null for one not worth showing. */
export function activityOf(id: string, name: string, input: Record<string, unknown>, cwd: string): Activity | null {
  const rel = (p: unknown): string => {
    const s = typeof p === 'string' ? p : ''
    return s.startsWith(`${cwd}/`) ? s.slice(cwd.length + 1) : s
  }
  const short = (s: unknown, n = 70): string => {
    const t = String(s ?? '').replace(/\s+/g, ' ').trim()
    return t.length > n ? `${t.slice(0, n - 1)}…` : t
  }
  switch (name) {
    case 'Read':
      return { id, verb: 'read', target: rel(input['file_path']) }
    case 'Grep':
      return { id, verb: 'search', target: `« ${short(input['pattern'], 40)} »${input['path'] ? ` dans ${rel(input['path'])}` : ''}` }
    case 'Glob':
      return { id, verb: 'search', target: short(input['pattern'], 50) }
    case 'Bash':
      return { id, verb: 'run', target: short(input['description'] || input['command']) }
    case 'Write':
    case 'Edit':
      return { id, verb: 'write', target: rel(input['file_path']) }
    case 'Agent':
    case 'Task':
      return { id, verb: 'agent', target: short(input['description'], 50) }
    case 'Skill':
      return { id, verb: 'skill', target: short(input['skill'], 40) }
    case 'AskUserQuestion':
      return { id, verb: 'ask', target: '' }
    default:
      return null
  }
}

/**
 * A piece left to do while a later one is written was passed, whether with
 * the « Passer » button or in the conversation: the session moved on.
 */
export function settled(statuses: PieceStatus[]): PieceStatus[] {
  const last = statuses.reduce((n, s, i) => (s === 'done' || s === 'draft' ? i : n), -1)
  return statuses.map((s, i) => (s === 'todo' && i < last ? 'skip' : s))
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
