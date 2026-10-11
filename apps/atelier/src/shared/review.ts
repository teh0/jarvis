import { SHEET_PARTS } from './demo.js'
import { MANIFEST_PARTS, parseKey, type Decision, type TreeNode } from './creation.js'
import type { CreationStepRow } from './creationPlan.js'
import type { FolderNode } from './types.js'

/**
 * The « Mise en place » screen read as a review, like a pull request
 * (docs/design/maquettes/mise-en-place.html): what the session wrote, cut into
 * blocks you read and mark « Vu », in the order the agents need them. A block
 * is seen once none of its decisions is still only proposed: if the session
 * writes it again, it is to read again, as a file changed since « Viewed » on
 * GitHub.
 */

export type ReviewGroup = 'sheet' | 'parts' | 'project' | 'tools' | 'settings'

export type ReviewBlock = {
  /** sheet.<part>, part:<id>, parts, manifest, choices, mcp, figma, root */
  id: string
  group: ReviewGroup
  /** the tree's nodes it stands for: a click on one of them comes here */
  nodes: string[]
  decisions: Decision[]
}

/** Beyond this many sub-projects, one block lists them all rather than one block each. */
export const PARTS_ONE_BY_ONE = 6

export function reviewBlocks(tree: TreeNode[], decisions: Decision[]): ReviewBlock[] {
  const blocks: ReviewBlock[] = []
  const push = (b: ReviewBlock): void => {
    if (b.decisions.length > 0) blocks.push(b)
  }
  const of = (prefix: string): Decision[] => decisions.filter((d) => d.key.startsWith(prefix)).sort((a, b) => a.position - b.position)

  for (const p of SHEET_PARTS) push({ id: `sheet.${p}`, group: 'sheet', nodes: ['sheet', `sheet.${p}`], decisions: of(`sheet.${p}`) })

  const parts = tree.filter((n) => n.id.startsWith('part:') && n.decisions.length > 0)
  if (parts.length <= PARTS_ONE_BY_ONE) for (const n of parts) push({ id: n.id, group: 'parts', nodes: [n.id], decisions: n.decisions })
  else push({ id: 'parts', group: 'parts', nodes: parts.map((n) => n.id), decisions: parts.flatMap((n) => n.decisions) })

  push({ id: 'manifest', group: 'project', nodes: ['agents'], decisions: MANIFEST_PARTS.flatMap((m) => of(`manifest.${m}`)) })
  push({ id: 'choices', group: 'project', nodes: ['agents'], decisions: decisions.filter((d) => parseKey(d.key)?.kind === 'choice').sort((a, b) => a.position - b.position) })
  push({ id: 'mcp', group: 'tools', nodes: ['mcp'], decisions: decisions.filter((d) => parseKey(d.key)?.kind === 'mcp').sort((a, b) => a.position - b.position) })
  push({ id: 'figma', group: 'tools', nodes: ['figma'], decisions: of('figma.') })
  push({ id: 'root', group: 'settings', nodes: ['root'], decisions: tree.find((n) => n.id === 'root')?.decisions ?? [] })
  return blocks
}

/** Read and accepted: nothing in it is only proposed any more. */
export const isSeen = (b: ReviewBlock): boolean => b.decisions.every((d) => d.state !== 'proposed')

export function reviewCount(blocks: ReviewBlock[]): { seen: number; total: number } {
  return { seen: blocks.filter(isSeen).length, total: blocks.length }
}

/** The block a node of the tree leads to; a plain folder leads nowhere. */
export function blockOfNode(blocks: ReviewBlock[], node: string): string | null {
  return blocks.find((b) => b.nodes.includes(node))?.id ?? null
}

/** A node is seen once every block it leads to is. */
export function nodeSeen(blocks: ReviewBlock[], node: string): boolean {
  const mine = blocks.filter((b) => b.nodes.includes(node))
  return mine.length > 0 && mine.every(isSeen)
}

export type LiveState = 'todo' | 'running' | 'done' | 'failed' | 'skipped'

/**
 * While Jarvis creates the project: the state of the step that makes a node
 * exist. The root is the folder, a part its scaffold (or its folder), a group
 * its folder, AGENTS.md the manifest, what lives in Jarvis its declaration.
 */
export function liveStateOf(node: TreeNode, steps: CreationStepRow[]): LiveState | null {
  const at = (id: string): LiveState | null => steps.find((x) => x.id === id)?.state ?? null
  // What lives in Jarvis exists once the project is declared there.
  if (node.inJarvis || node.id === 'sheet' || node.id.startsWith('sheet.')) return at('declare')
  if (node.id === 'root') return at('folder')
  if (node.id.startsWith('part:')) {
    const folder = node.decisions[0]?.value ?? ''
    return at(node.id) ?? at(`mkdir:${folder}`)
  }
  if (node.id.startsWith('group:')) return at(`mkdir:${node.id.slice('group:'.length)}`)
  if (node.id === 'agents') return at('manifest')
  if (node.id === 'mcp') return at('mcp')
  return null
}

/**
 * What the disk holds under each part once Jarvis made it: its folders, one
 * level, under the part's node — the tree fills as the scaffolds run.
 */
export function withDisk(tree: TreeNode[], folders: FolderNode[]): TreeNode[] {
  const find = (list: FolderNode[], path: string): FolderNode | null => {
    for (const f of list) {
      if (f.path.replace(/\/$/, '') === path) return f
      const inner = find(f.children, path)
      if (inner) return inner
    }
    return null
  }
  return tree.flatMap((n) => {
    if (!n.id.startsWith('part:')) return [n]
    const folder = n.decisions[0]?.value.replace(/\/$/, '') ?? ''
    const onDisk = folder && folder !== '.' ? find(folders, folder) : null
    const children: TreeNode[] = (onDisk?.children ?? []).map((c) => ({ id: `disk:${c.path}`, name: `${c.name}/`, depth: n.depth + 1, decisions: [] }))
    return [n, ...children]
  })
}

// ── The steps (docs/design/maquettes/mise-en-place-etapes.html) ───────────

/**
 * The same review cut into steps you can skip: one screen each, the step
 * bar always in view. Creating starts with « Décrire » (the conversation)
 * and ends with « Créer »; importing ends with « Ajouter ».
 */
export type StepId = 'describe' | 'project' | 'sheet' | 'tools' | 'finish'

export type ReviewStep = { id: StepId; blocks: ReviewBlock[]; done: boolean }

const STEP_GROUPS: Record<'project' | 'sheet' | 'tools', ReviewGroup[]> = {
  project: ['settings', 'parts', 'project'],
  sheet: ['sheet'],
  tools: ['tools'],
}

export function stepsOf(mode: 'create' | 'import', blocks: ReviewBlock[], facts: { started: boolean }): ReviewStep[] {
  const step = (id: 'project' | 'sheet' | 'tools'): ReviewStep => {
    const mine = blocks.filter((b) => STEP_GROUPS[id].includes(b.group))
    // Nothing to read is nothing to do — but the sheet is always to write.
    return { id, blocks: mine, done: mine.length > 0 ? mine.every(isSeen) : id === 'tools' && facts.started }
  }
  return [
    ...(mode === 'create' ? [{ id: 'describe' as const, blocks: [], done: blocks.length > 0 }] : []),
    step('project'),
    step('sheet'),
    step('tools'),
    { id: 'finish', blocks: [], done: false },
  ]
}

/** Where the screen opens: the first step left to do, the last one when all are. */
export function firstStep(steps: ReviewStep[]): StepId {
  return steps.find((s) => !s.done)?.id ?? 'finish'
}
