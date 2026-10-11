import { t } from './i18n/index.js'
import { MANIFEST_PARTS, parseKey, screenCorrection, sheetDecisions, sheetNode, type Decision, type TreeNode } from './creation.js'
import { varsOf, type McpServer } from './mcp.js'
import type { FoundRow, ScopeChoice } from './setup.js'
import type { FolderNode, ScopeKind } from './types.js'

/**
 * Importing an existing project with the AI (ticket 17;
 * .scratch/onboarding/issues/16): the same draft, session and screen as a
 * creation, from a folder instead of an idea. The project is shown AS IT IS:
 * Jarvis seeds the draft with what the folder and the detection say, and the
 * session describes it without restructuring — it keeps or sets aside a
 * sub-project, says its role, writes the manifest from the code, proposes the
 * sheet, the MCP servers, the Figma files. Nothing is written in the repo
 * unless you tick « Écrire dans le dépôt ».
 */

/** How Jarvis's first message starts: the conversation doesn't show it as yours. */
export const IMPORT_KICKOFF_START = 'Un projet existant à importer dans Jarvis'

/** What the session receives with the folder: it's the agent's, so in French. */
export const IMPORT_KICKOFF = (path: string): string =>
  [
    `${IMPORT_KICKOFF_START} : ${path} (c'est ton dossier de travail).`,
    "Lis le dépôt d'abord (creation_read te donne ce que Jarvis a détecté), puis ne me demande que ce que le code ne dit pas.",
  ].join(' ')

/** What a part of an imported project carries: the detected sub-project and what was decided about it. */
export type ImportedPart = {
  /** the sub-project's path as the detection writes it: `apps/mobile/`, `.` for the root */
  scope: string
  /** kept as a sub-project (checked), or set aside */
  kept: boolean
  kind: ScopeKind
  /** a folder you checked yourself, which the detection had not found */
  added: boolean
}

/** The imported sub-project a part decision describes; null for any other decision. */
export function importedPartOf(dec: Decision): ImportedPart | null {
  if (parseKey(dec.key)?.kind !== 'part' || !dec.data) return null
  try {
    const p = JSON.parse(dec.data) as Partial<ImportedPart>
    if (typeof p.scope !== 'string') return null
    return { scope: p.scope, kept: p.kept !== false, kind: p.kind ?? 'app', added: p.added === true }
  } catch {
    return null
  }
}

/** A sub-project's part id: its path, short, lowercase, with dashes; `root` for the root. */
export function partIdOf(path: string, taken: Set<string>): string {
  const base =
    path === '.'
      ? 'root'
      : path
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '') || 'part'
  let id = base
  for (let n = 2; taken.has(id); n++) id = `${base}-${n}`
  taken.add(id)
  return id
}

/** A decision Jarvis writes when the folder is chosen. */
export type Seed = Pick<Decision, 'key' | 'label' | 'value' | 'why' | 'state' | 'by' | 'data'>

const folderOfScope = (scope: string): string => (scope === '.' ? '.' : scope.replace(/\/+$/, ''))

/** One sub-project as two decisions: the part (its folder) and its detected stack. */
export function partSeeds(r: FoundRow, id: string, projectName: string): Seed[] {
  const evidence = [r.kindEvidence, ...r.stacks.map((h) => h.evidence)].filter(Boolean).join(' · ')
  const folder = folderOfScope(r.path)
  const stacks = r.stacks.map((h) => h.stack).filter((s) => s && s !== '—')
  const part: ImportedPart = { scope: r.path, kept: r.kept, kind: r.kind, added: r.added }
  return [
    {
      key: `part.${id}`,
      label: folder === '.' ? projectName : (folder.split('/').at(-1) ?? folder),
      value: folder,
      why: evidence,
      state: 'proposed',
      by: 'ai',
      data: JSON.stringify(part),
    },
    ...(stacks.length > 0
      ? [{ key: `part.${id}.stack`, label: '', value: stacks.join(' + '), why: r.stacks.map((h) => h.evidence).join(' · '), state: 'proposed' as const, by: 'ai' as const, data: '' }]
      : []),
  ]
}

/**
 * The draft of an imported project, before the session reads anything: the
 * project's name and folder, its GitHub organization, the sub-projects the
 * detection found (checked as « Ce qu'on a trouvé » would), and the servers
 * already in its `.mcp.json`. Nothing is invented: the manifest, the sheet,
 * the workflow are the session's.
 */
export function seedImport(input: {
  path: string
  name: string
  /** `owner/repo` on GitHub, null when the repo has no GitHub remote */
  slug: string | null
  rows: FoundRow[]
  /** the servers of the repo's `.mcp.json` */
  servers: Record<string, McpServer>
}): Seed[] {
  const out: Seed[] = [
    { key: 'project.name', label: '', value: input.name, why: t('import.seed.name'), state: 'proposed', by: 'ai', data: '' },
    // You chose the folder: it is yours, and the project doesn't move.
    { key: 'project.location', label: '', value: input.path, why: '', state: 'kept', by: 'you', data: '' },
  ]
  const owner = input.slug?.split('/')[0]
  if (owner) out.push({ key: 'project.org', label: '', value: owner, why: t('import.seed.org', { slug: input.slug ?? '' }), state: 'proposed', by: 'ai', data: '' })
  const taken = new Set<string>()
  for (const r of input.rows) out.push(...partSeeds(r, partIdOf(r.path, taken), input.name))
  for (const [name, server] of Object.entries(input.servers)) {
    // A key holds no dot: a server whose name has one is left to the session.
    if (!/^[a-z0-9][a-z0-9_-]*$/.test(name)) continue
    out.push({
      key: `mcp.${name}`,
      label: '',
      value: name,
      why: t('import.seed.mcp'),
      state: 'proposed',
      by: 'ai',
      data: JSON.stringify({ vars: varsOf(server), config: server, source: '.mcp.json', existing: true }),
    })
  }
  return out
}

/** The sub-projects as « Ce qu'on a trouvé » stores them, read from the part decisions. */
export function choicesFromParts(decisions: Decision[]): ScopeChoice[] {
  return [...decisions]
    .sort((a, b) => a.position - b.position)
    .flatMap((x) => {
      const p = importedPartOf(x)
      return p ? [{ path: p.scope, kept: p.kept, kind: p.kind, added: p.added }] : []
    })
}

/** You checked or unchecked a sub-project: the session hears it (in French, it's the agent's). */
export function keptMessage(dec: Decision, kept: boolean): string {
  const scope = importedPartOf(dec)?.scope ?? dec.value
  return screenCorrection(`sous-projet ${scope} ${kept ? 'gardé' : 'écarté'}`)
}

/** You checked a folder the detection had missed: it becomes a sub-project. */
export function addedMessage(scope: string, stacks: string): string {
  return screenCorrection(`sous-projet ajouté : ${scope}${stacks ? ` (${stacks})` : ''}`)
}

// ── The tree ──────────────────────────────────────────────────────────────

/**
 * The imported project as it is: its folders (`folderTree`), each detected
 * sub-project in its folder, checked or not, then the manifest, `.mcp.json`,
 * Figma and the sheet — always there, filled as the session writes.
 */
export function importTreeOf(decisions: Decision[], folders: FolderNode[]): TreeNode[] {
  const all = [...decisions].sort((a, b) => a.position - b.position)
  const field = (f: string): string => all.find((x) => x.key === `project.${f}`)?.value ?? ''
  const of = (kind: string): Decision[] => all.filter((x) => parseKey(x.key)?.kind === kind)
  const name = field('name')

  const nodes: TreeNode[] = [
    {
      id: 'root',
      name: name ? `${name}/` : '',
      depth: 0,
      meta: field('location') || undefined,
      decisions: all.filter((x) => parseKey(x.key)?.kind === 'project'),
    },
  ]

  const parts = of('part').flatMap((p) => {
    const imported = importedPartOf(p)
    return imported ? [{ p, imported, id: p.key.slice('part.'.length) }] : []
  })
  const placed = new Set<string>()
  const partNode = (x: (typeof parts)[number], depth: number, folderName: string): TreeNode => {
    placed.add(x.id)
    const stack = all.find((d) => d.key === `part.${x.id}.stack`)
    const arch = all.find((d) => d.key === `part.${x.id}.architecture`)
    return {
      id: `part:${x.id}`,
      name: folderName,
      depth,
      path: x.imported.scope,
      checked: x.imported.kept,
      open: false,
      stack: stack?.value.split(' + ')[0],
      meta: [stack?.value, arch?.value].filter(Boolean).join(' · ') || undefined,
      decisions: [x.p, ...(stack ? [stack] : []), ...(arch ? [arch] : [])],
    }
  }

  const root = parts.find((x) => x.imported.scope === '.')
  if (root) nodes.push(partNode(root, 1, './'))

  const walk = (list: FolderNode[], depth: number): void => {
    for (const f of list) {
      const part = parts.find((x) => x.imported.scope === f.path)
      if (part) nodes.push(partNode(part, depth, `${f.name}/`))
      else
        nodes.push({
          id: `folder:${f.path}`,
          name: `${f.name}/`,
          depth,
          path: f.path,
          checked: false,
          open: parts.some((x) => x.imported.scope !== f.path && x.imported.scope.startsWith(f.path)),
          decisions: [],
        })
      walk(f.children, depth + 1)
    }
  }
  walk(folders, 1)
  // A sub-project deeper than the folders read, or in a hidden one: shown by its path.
  for (const x of parts) if (!placed.has(x.id)) nodes.push(partNode(x, 1, x.imported.scope))

  const manifest = MANIFEST_PARTS.flatMap((m) => all.filter((x) => x.key === `manifest.${m}`))
  nodes.push({ id: 'agents', name: 'AGENTS.md', depth: 1, file: true, meta: t('creation.tree.manifest'), decisions: [...manifest, ...of('choice')] })
  const mcp = of('mcp')
  nodes.push({ id: 'mcp', name: '.mcp.json', depth: 1, file: true, meta: mcp.map((x) => x.value).join(' · ') || undefined, decisions: mcp })
  const figma = of('figma')
  const links = figma.filter((x) => x.key !== 'figma.none')
  nodes.push({
    id: 'figma',
    name: 'Figma',
    depth: 1,
    inJarvis: true,
    meta: links.length > 0 ? links.map((x) => x.label || x.value).join(' · ') : figma.length > 0 ? t('creation.tree.noDesign') : undefined,
    decisions: figma,
  })
  nodes.push(sheetNode(sheetDecisions(all)))
  return nodes
}

/** The nodes shown: a closed folder (or sub-project) hides what is below it. */
export function visibleNodes(tree: TreeNode[], isOpen: (n: TreeNode) => boolean): TreeNode[] {
  const out: TreeNode[] = []
  let hiddenBelow: number | null = null
  for (const n of tree) {
    if (hiddenBelow !== null && n.depth > hiddenBelow) continue
    hiddenBelow = null
    out.push(n)
    if (n.path !== undefined && !isOpen(n)) hiddenBelow = n.depth
  }
  return out
}

// ── What « Ajouter le projet » may write in the repo ──────────────────────

/** The manifest's block in AGENTS.md: written again, it replaces itself. */
export const MANIFEST_START = '<!-- jarvis:manifest -->'
export const MANIFEST_END = '<!-- /jarvis:manifest -->'

const MANIFEST_TITLES = { product: 'Produit', tech: 'Technique', structure: 'Structure', choices: 'Choix structurants' } as const

/** The manifest as Markdown, its parts in order; empty when none is written. */
export function manifestMarkdown(decisions: Decision[]): string {
  return MANIFEST_PARTS.flatMap((m) => {
    const text = decisions.find((x) => x.key === `manifest.${m}`)?.value.trim()
    return text ? [`## ${MANIFEST_TITLES[m]}\n\n${text}`] : []
  }).join('\n\n')
}

/**
 * AGENTS.md with the manifest: a new file, or the existing one with the
 * manifest's block added at the end — or replaced, if Jarvis wrote it before.
 * Not a line of what was there is lost.
 */
export function manifestFile(existing: string | null, manifest: string): string {
  const block = `${MANIFEST_START}\n${manifest.trim()}\n${MANIFEST_END}`
  if (!existing || existing.trim() === '') return `${block}\n`
  const start = existing.indexOf(MANIFEST_START)
  const end = existing.indexOf(MANIFEST_END)
  if (start !== -1 && end > start) return existing.slice(0, start) + block + existing.slice(end + MANIFEST_END.length)
  return `${existing.trimEnd()}\n\n${block}\n`
}

/**
 * The servers `.mcp.json` would hold: those already there, as they are, and
 * the proposed ones with a known configuration. Describing without
 * restructuring: none is removed or rewritten.
 */
export function serversToWrite(decisions: Decision[], existing: Record<string, McpServer>): Record<string, McpServer> {
  const out: Record<string, McpServer> = { ...existing }
  for (const x of decisions) {
    const k = parseKey(x.key)
    if (k?.kind !== 'mcp' || x.value in out) continue
    try {
      const config = (JSON.parse(x.data || '{}') as { config?: McpServer | null }).config
      if (config && typeof config === 'object') out[x.value] = config
    } catch {
      /* no configuration: nothing to write */
    }
  }
  return out
}
