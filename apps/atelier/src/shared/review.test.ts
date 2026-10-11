import { describe, expect, it } from 'vitest'
import { treeOf, type Decision } from './creation'
import type { CreationStepRow } from './creationPlan'
import { blockOfNode, firstStep, isSeen, liveStateOf, nodeSeen, reviewBlocks, reviewCount, stepsOf, withDisk } from './review'

const d = (key: string, value: string, more: Partial<Decision> = {}): Decision => ({
  key,
  label: '',
  value,
  why: '',
  state: 'proposed',
  by: 'ai',
  position: 0,
  updated_at: '',
  data: '',
  proof: '',
  ...more,
})

const DRAFT: Decision[] = [
  d('project.name', 'fitcoach', { state: 'kept' }),
  d('project.workflow', 'superpowers', { state: 'kept' }),
  d('part.landing', 'apps/landing', { position: 1 }),
  d('part.landing.stack', 'Next.js'),
  d('part.mobile', 'apps/mobile', { position: 2 }),
  d('part.mobile.stack', 'Flutter'),
  d('manifest.product', 'Une app de coaching.'),
  d('choice.payments', 'Stripe'),
  d('mcp.figma', 'figma'),
  d('sheet.verify', 'pnpm test'),
  d('sheet.launch', 'pnpm dev'),
]

const step = (id: string, state: CreationStepRow['state']): CreationStepRow =>
  ({ id, state, kind: 'run', label: '', command: '', cwd: '.', paths: [], argv: [], position: 0, code: null, output: '', started_at: null, ended_at: null }) as CreationStepRow

describe('the review', () => {
  const blocks = reviewBlocks(treeOf(DRAFT), DRAFT)

  it('cuts the draft into blocks, in the order the agents need them, the empty ones left out', () => {
    expect(blocks.map((b) => b.id)).toEqual(['sheet.launch', 'sheet.verify', 'part:landing', 'part:mobile', 'manifest', 'choices', 'mcp', 'root'])
    expect(blocks.find((b) => b.id === 'part:mobile')?.decisions.map((x) => x.key)).toEqual(['part.mobile', 'part.mobile.stack'])
  })

  it('lists many sub-projects in one block', () => {
    const many = Array.from({ length: 7 }, (_, i) => d(`part.p${i}`, `apps/p${i}`, { position: i }))
    const ids = reviewBlocks(treeOf(many), many).map((b) => b.id)
    expect(ids).toEqual(['parts'])
    expect(blockOfNode(reviewBlocks(treeOf(many), many), 'part:p3')).toBe('parts')
  })

  it('counts a block seen once nothing in it is only proposed', () => {
    expect(isSeen(blocks.find((b) => b.id === 'root')!)).toBe(true)
    expect(isSeen(blocks.find((b) => b.id === 'manifest')!)).toBe(false)
    expect(reviewCount(blocks)).toEqual({ seen: 1, total: 8 })
  })

  it('leads a node of the tree to its block, and says it seen when all its blocks are', () => {
    expect(blockOfNode(blocks, 'agents')).toBe('manifest')
    expect(blockOfNode(blocks, 'group:apps')).toBeNull()
    expect(nodeSeen(blocks, 'root')).toBe(true)
    expect(nodeSeen(blocks, 'sheet')).toBe(false)
    expect(nodeSeen(blocks, 'group:apps')).toBe(false)
  })
})

describe('the tree while Jarvis creates the project', () => {
  const tree = treeOf(DRAFT)
  const at = (id: string) => tree.find((n) => n.id === id)!

  it('takes each node’s state from the step that makes it', () => {
    const steps = [step('folder', 'done'), step('mkdir:apps', 'done'), step('part:landing', 'done'), step('part:mobile', 'running'), step('manifest', 'todo'), step('declare', 'todo')]
    expect(liveStateOf(at('root'), steps)).toBe('done')
    expect(liveStateOf(at('group:apps'), steps)).toBe('done')
    expect(liveStateOf(at('part:mobile'), steps)).toBe('running')
    expect(liveStateOf(at('agents'), steps)).toBe('todo')
    expect(liveStateOf(at('sheet'), steps)).toBe('todo')
    expect(liveStateOf(at('mcp'), steps)).toBeNull()
    expect(liveStateOf({ ...at('root'), inJarvis: true }, steps)).toBe('todo')
  })

  it('shows what the disk holds under a part once it is made', () => {
    const folders = [{ path: 'apps/', name: 'apps', children: [{ path: 'apps/mobile/', name: 'mobile', children: [{ path: 'apps/mobile/lib/', name: 'lib', children: [] }] }] }]
    const ids = withDisk(tree, folders).map((n) => n.id)
    expect(ids.slice(ids.indexOf('part:mobile'), ids.indexOf('part:mobile') + 2)).toEqual(['part:mobile', 'disk:apps/mobile/lib/'])
    expect(withDisk(tree, []).length).toBe(tree.length)
  })
})

describe('the steps', () => {
  const blocks = reviewBlocks(treeOf(DRAFT), DRAFT)

  it('cut the review into describe, project, sheet, tools and the end', () => {
    const steps = stepsOf('create', blocks, { started: true })
    expect(steps.map((s) => [s.id, s.blocks.map((b) => b.id)])).toEqual([
      ['describe', []],
      ['project', ['part:landing', 'part:mobile', 'manifest', 'choices', 'root']],
      ['sheet', ['sheet.launch', 'sheet.verify']],
      ['tools', ['mcp']],
      ['finish', []],
    ])
    expect(stepsOf('import', blocks, { started: true })[0].id).toBe('project')
  })

  it('open on the first step left to do', () => {
    expect(firstStep(stepsOf('create', [], { started: false }))).toBe('describe')
    expect(firstStep(stepsOf('create', blocks, { started: true }))).toBe('project')
    const seen = DRAFT.map((x) => ({ ...x, state: 'kept' as const }))
    expect(firstStep(stepsOf('import', reviewBlocks(treeOf(seen), seen), { started: true }))).toBe('finish')
  })
})
