import { t } from './i18n/index.js'

/**
 * Creating a project from scratch, led by the AI (.scratch/onboarding/issues/14,
 * 15; ticket 15). A session talks with you and writes each decision through the
 * MCP server (`creation_*` tools) into a DRAFT in the database; the screen
 * reads the draft and draws the project as the tree of what will exist on
 * disk. Nothing is created here: this file only reads decisions.
 *
 * A decision is a row: a key, a value, its why, its state. The key says what
 * it is:
 *
 *   project.name | project.location | project.org | project.visibility | project.workflow
 *   part.<id>                    a part; its value is its folder, its label its name
 *   part.<id>.stack              the part's stack (a catalogue name: Flutter, Next.js…)
 *   part.<id>.architecture       a recognized architecture in a sentence, or « À concevoir »
 *   choice.<id>                  a structuring choice; its label is its title
 *   mcp.<name>                   an MCP server proposed for the project
 *   manifest.product | tech | structure | choices   the four parts of the manifest
 *
 * The MCP server (src/mcp/server.mjs) writes these rows with the same rules:
 * it runs as plain Node and can't import this file, so it repeats them.
 */

/** Proposed by the AI; kept once you corrected (or confirmed) it. */
export type DecisionState = 'proposed' | 'kept'

export type Decision = {
  key: string
  /** a part's name, a choice's title; empty for the fixed fields */
  label: string
  value: string
  /** why, in one sentence */
  why: string
  state: DecisionState
  /** who wrote the value last */
  by: 'ai' | 'you'
  position: number
  updated_at: string
}

/** The draft being built; one open at a time. */
export type CreationRow = {
  id: number
  state: 'open' | 'abandoned' | 'created'
  /** the Claude session leading it, empty before the first message */
  session: string
  /** the session's working folder, empty and under Jarvis's data folder */
  folder: string
  created_at: string
  updated_at: string
}

export const PROJECT_FIELDS = ['name', 'location', 'org', 'visibility', 'workflow'] as const
export type ProjectField = (typeof PROJECT_FIELDS)[number]
export const MANIFEST_PARTS = ['product', 'tech', 'structure', 'choices'] as const
export type ManifestPart = (typeof MANIFEST_PARTS)[number]

export type ParsedKey =
  | { kind: 'project'; field: ProjectField }
  | { kind: 'part'; part: string }
  | { kind: 'stack'; part: string }
  | { kind: 'architecture'; part: string }
  | { kind: 'choice'; id: string }
  | { kind: 'mcp'; name: string }
  | { kind: 'manifest'; part: ManifestPart }

/** A part, choice or server id: short, lowercase, with dashes. */
export const ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export function parseKey(key: string): ParsedKey | null {
  const [head, id, sub, ...rest] = key.split('.')
  if (rest.length > 0 || !id) return null
  if (head === 'project' && !sub) return (PROJECT_FIELDS as readonly string[]).includes(id) ? { kind: 'project', field: id as ProjectField } : null
  if (head === 'manifest' && !sub) return (MANIFEST_PARTS as readonly string[]).includes(id) ? { kind: 'manifest', part: id as ManifestPart } : null
  if (head === 'part') {
    if (!sub) return { kind: 'part', part: id }
    if (sub === 'stack') return { kind: 'stack', part: id }
    if (sub === 'architecture') return { kind: 'architecture', part: id }
    return null
  }
  if (head === 'choice' && !sub) return { kind: 'choice', id }
  if (head === 'mcp' && !sub) return { kind: 'mcp', name: id }
  return null
}

/** Machine values (names, paths, servers) are written in mono. */
export function isMono(key: string): boolean {
  const k = parseKey(key)
  if (!k) return false
  if (k.kind === 'project') return k.field !== 'visibility' && k.field !== 'workflow'
  return k.kind === 'part' || k.kind === 'mcp'
}

/** The tree node that shows a decision. */
export function nodeOfKey(key: string): string {
  const k = parseKey(key)
  if (!k || k.kind === 'project') return 'root'
  if (k.kind === 'part' || k.kind === 'stack' || k.kind === 'architecture') return `part:${k.part}`
  if (k.kind === 'mcp') return 'mcp'
  return 'agents'
}

// ── The session ───────────────────────────────────────────────────────────

/** The creation session's terminal key, in the sessions' "id:phase" format. */
export const CREATION_TERMINAL_KEY = (id: number): string => `creation-${id}:creation`

/** The creation's folder id (questions, hooks, session settings). */
export const CREATION_FOLDER_ID = (id: number): string => `creation-${id}`

/** A creation's id from its terminal key, null for any other session. */
export function creationIdFromKey(key: string): number | null {
  const m = /^creation-(\d+):creation$/.exec(key)
  return m ? Number(m[1]) : null
}

/** What the session receives with your first message: it's the agent's, so in French. */
export const CREATION_KICKOFF = 'Un nouveau projet. Voici ce que j’en dis :'

// ── The values ────────────────────────────────────────────────────────────

const FOLDER = /^(?:\.|[A-Za-z0-9][A-Za-z0-9._-]*(?:\/[A-Za-z0-9][A-Za-z0-9._-]*)*)$/
const ORG = /^[A-Za-z0-9][A-Za-z0-9-]*$/

/** Why a value doesn't fit its decision; null when it does. Same rules in the MCP server. */
export function invalidValue(
  key: string,
  value: string,
): null | 'empty' | 'name' | 'folder' | 'org' | 'location' | 'visibility' | 'unknown' {
  const k = parseKey(key)
  if (!k) return 'unknown'
  const v = value.trim()
  if (v === '') return 'empty'
  if (k.kind === 'project') {
    if (k.field === 'name' && !ID_PATTERN.test(v)) return 'name'
    if (k.field === 'org' && !ORG.test(v)) return 'org'
    if (k.field === 'location' && !/^(?:\/|~\/)/.test(v)) return 'location'
    if (k.field === 'visibility' && v !== 'private' && v !== 'public') return 'visibility'
  }
  if (k.kind === 'part' && !FOLDER.test(v)) return 'folder'
  return null
}

// ── A correction made on screen ───────────────────────────────────────────

/** How the session reads the field (French: it goes to the agent). */
function fieldInWords(dec: Decision): string {
  const k = parseKey(dec.key)
  if (!k) return dec.key
  const part = (id: string): string => dec.label || id
  switch (k.kind) {
    case 'project':
      return {
        name: 'nom du projet',
        location: 'emplacement',
        org: 'organisation du dépôt',
        visibility: 'visibilité du dépôt',
        workflow: 'workflow',
      }[k.field]
    case 'part':
      return `dossier de ${part(k.part)}`
    case 'stack':
      return `stack de ${k.part}`
    case 'architecture':
      return `architecture de ${k.part}`
    case 'choice':
      return `choix « ${dec.label || k.id} »`
    case 'mcp':
      return 'serveur MCP'
    case 'manifest':
      return `manifeste, partie ${{ product: 'Produit', tech: 'Technique', structure: 'Structure', choices: 'Choix structurants' }[k.part]}`
  }
}

const CORRECTION_PREFIX = "Correction à l'écran : "
const CORRECTION_SUFFIX = ". C'est retenu ; revois ce qui en dépend et dis-le en une phrase."

/** The message sent to the session when you correct a value on screen. */
export function correctionMessage(dec: Decision, value: string): string {
  const shorten = (s: string): string => {
    const one = s.replace(/\s+/g, ' ').trim()
    return one.length > 120 ? `${one.slice(0, 119)}…` : one
  }
  return `${CORRECTION_PREFIX}« ${shorten(dec.value)} » → « ${shorten(value)} » (${fieldInWords(dec)})${CORRECTION_SUFFIX}`
}

/** The correction a message carries, as the conversation shows it; null for any other message. */
export function parseCorrection(text: string): string | null {
  const s = text.trim()
  if (!s.startsWith(CORRECTION_PREFIX) || !s.endsWith(CORRECTION_SUFFIX)) return null
  return s.slice(CORRECTION_PREFIX.length, s.length - CORRECTION_SUFFIX.length)
}

/** Your correction of a decision: kept, by you, and the message for the session. */
export function applyEdit(
  decisions: Decision[],
  key: string,
  value: string,
): { ok: true; decision: Decision; message: string } | { ok: false; reason: string } {
  const dec = decisions.find((x) => x.key === key)
  if (!dec) return { ok: false, reason: 'unknown' }
  const invalid = invalidValue(key, value)
  if (invalid) return { ok: false, reason: invalid }
  const v = value.trim()
  if (v === dec.value) return { ok: false, reason: 'unchanged' }
  return {
    ok: true,
    // Its why was the AI's reason for the old value: it no longer holds.
    decision: { ...dec, value: v, state: 'kept', by: 'you', why: '' },
    message: correctionMessage(dec, v),
  }
}

// ── The tree ──────────────────────────────────────────────────────────────

export type TreeNode = {
  /** root, group:<name>, part:<id>, agents, mcp */
  id: string
  /** the folder or file name; empty for a project not yet named */
  name: string
  depth: number
  file?: boolean
  /** the small line under the name: stack · architecture, the repo, the servers */
  meta?: string
  /** the part's stack, for its logo */
  stack?: string
  decisions: Decision[]
}

const byPosition = (a: Decision, b: Decision): number => a.position - b.position

/**
 * The project as the tree of what will exist on disk: the root and its
 * decisions, the parts in their folders (grouped under `apps/`, `services/`…),
 * AGENTS.md (the manifest and the structuring choices), .mcp.json.
 */
export function treeOf(decisions: Decision[]): TreeNode[] {
  const all = [...decisions].sort(byPosition)
  const of = (kind: ParsedKey['kind']): Decision[] => all.filter((x) => parseKey(x.key)?.kind === kind)
  const field = (f: ProjectField): string => all.find((x) => x.key === `project.${f}`)?.value ?? ''

  const name = field('name')
  const org = field('org')
  const visibility = field('visibility')
  const nodes: TreeNode[] = [
    {
      id: 'root',
      name: name ? `${name}/` : '',
      depth: 0,
      meta:
        [org && `${org}/${name || '…'}`, visibility && t(visibility === 'public' ? 'creation.visibility.public' : 'creation.visibility.private')]
          .filter(Boolean)
          .join(' · ') || undefined,
      decisions: PROJECT_FIELDS.flatMap((f) => all.filter((x) => x.key === `project.${f}`)),
    },
  ]

  const parts = of('part')
  const partNode = (p: Decision, depth: number, folderName: string): TreeNode => {
    const id = (parseKey(p.key) as { part: string }).part
    const stack = all.find((x) => x.key === `part.${id}.stack`)
    const arch = all.find((x) => x.key === `part.${id}.architecture`)
    return {
      id: `part:${id}`,
      name: `${folderName}/`,
      depth,
      stack: stack?.value,
      meta: [stack?.value, arch?.value].filter(Boolean).join(' · ') || p.label || undefined,
      decisions: [p, ...(stack ? [stack] : []), ...(arch ? [arch] : [])],
    }
  }
  const groups: string[] = []
  for (const p of parts) {
    const segments = p.value.split('/')
    if (segments.length > 1 && !groups.includes(segments[0])) groups.push(segments[0])
  }
  // Parts at depth 1 (a single folder, or the root itself) come first, then the groups.
  for (const p of parts.filter((x) => !x.value.includes('/'))) nodes.push(partNode(p, 1, p.value))
  for (const g of groups) {
    nodes.push({ id: `group:${g}`, name: `${g}/`, depth: 1, decisions: [] })
    for (const p of parts.filter((x) => x.value.split('/')[0] === g && x.value.includes('/')))
      nodes.push(partNode(p, 2, p.value.split('/').slice(1).join('/')))
  }

  const manifest = MANIFEST_PARTS.flatMap((m) => all.filter((x) => x.key === `manifest.${m}`))
  const choices = of('choice')
  if (manifest.length + choices.length > 0)
    nodes.push({ id: 'agents', name: 'AGENTS.md', depth: 1, file: true, meta: t('creation.tree.manifest'), decisions: [...manifest, ...choices] })
  const mcp = of('mcp')
  if (mcp.length > 0)
    nodes.push({ id: 'mcp', name: '.mcp.json', depth: 1, file: true, meta: mcp.map((x) => x.value).join(' · '), decisions: mcp })
  return nodes
}

/** One state for a node: nothing yet, something still proposed, or all kept. */
export function stateOfNode(decisions: Decision[]): 'empty' | 'proposed' | 'kept' {
  if (decisions.length === 0) return 'empty'
  return decisions.every((x) => x.state === 'kept') ? 'kept' : 'proposed'
}

export function keptCount(decisions: Decision[]): { kept: number; total: number } {
  return { kept: decisions.filter((x) => x.state === 'kept').length, total: decisions.length }
}

// ── What creating it would run (ticket 16 runs it) ────────────────────────

export type Command = {
  command: string
  /** needs you: an account, an online project */
  manual?: boolean
}

const JS_STACKS = new Set(['Next.js', 'NestJS', 'Nuxt', 'Expo', 'React Native', 'AdonisJS', 'Node.js', 'TypeScript'])

/**
 * The commands that would create the project, read from the draft: the folder
 * and its git, each part by its stack's official command (versions pinned,
 * git and install skipped: .scratch/onboarding/issues/04), one install, the
 * manifest, the first commit, the GitHub repo.
 */
export function commandsOf(decisions: Decision[]): Command[] {
  const field = (f: ProjectField): string => decisions.find((x) => x.key === `project.${f}`)?.value ?? ''
  const name = field('name') || t('creation.commands.name')
  const location = field('location') || t('creation.commands.location')
  const org = field('org') || t('creation.commands.org')
  const visibility = field('visibility') === 'public' ? '--public' : '--private'
  const parts = decisions.filter((x) => parseKey(x.key)?.kind === 'part').sort(byPosition)
  const stackOf = (id: string): string => decisions.find((x) => x.key === `part.${id}.stack`)?.value ?? ''

  const out: Command[] = [{ command: `mkdir -p ${location} && cd ${location} && git init` }]
  let js = false
  for (const p of parts) {
    const id = (parseKey(p.key) as { part: string }).part
    const folder = p.value
    const stack = stackOf(id)
    if (JS_STACKS.has(stack)) js = true
    if (stack === 'Next.js')
      out.push({ command: `npx create-next-app@16 ${folder} --yes --ts --tailwind --eslint --app --src-dir --use-pnpm --skip-install --disable-git` })
    else if (stack === 'Flutter')
      out.push({ command: `flutter create --org com.lesignobles --project-name ${id.replace(/-/g, '_')} --platforms ios,android --empty ${folder}` })
    else if (stack === 'NestJS')
      out.push({
        command: `npx @nestjs/cli@11 new ${id} --directory ${folder} --package-manager pnpm --skip-install --skip-git --strict`,
      })
    else if (stack === 'Expo') out.push({ command: `npx create-expo-app@latest ${folder} --template blank-typescript --no-install` })
    else if (stack === 'Supabase') {
      // `supabase init` makes a `supabase/` folder where it runs.
      const segments = folder.split('/')
      const workdir = segments.at(-1) === 'supabase' ? segments.slice(0, -1).join('/') : folder
      out.push({ command: workdir && workdir !== '.' ? `supabase init --workdir ${workdir}` : 'supabase init' })
    } else if (stack === 'Firebase') out.push({ command: t('creation.commands.firebase', { folder }), manual: true })
    else if (folder !== '.') out.push({ command: `mkdir -p ${folder}` })
  }
  if (js) out.push({ command: 'pnpm install' })
  const hasManifest = decisions.some((x) => parseKey(x.key)?.kind === 'manifest')
  const servers = decisions.filter((x) => parseKey(x.key)?.kind === 'mcp').sort(byPosition).map((x) => x.value)
  if (hasManifest || servers.length > 0)
    out.push({
      command: [hasManifest && t('creation.commands.manifest'), servers.length > 0 && t('creation.commands.mcp', { servers: servers.join(', ') })]
        .filter(Boolean)
        .join(' ; '),
    })
  out.push({ command: 'git add -A && git commit -m "Squelette"' })
  out.push({ command: `gh repo create ${org}/${name} ${visibility} --source=. --push` })
  return out
}
