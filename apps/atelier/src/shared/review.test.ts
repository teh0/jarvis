import { describe, expect, it } from 'vitest'
import { treeOf, type Decision } from './creation'
import type { CreationStepRow } from './creationPlan'
import { blockOfNode, isSeen, liveStateOf, nextPoint, nodeSeen, pointDone, pointsOf, reviewBlocks, reviewCount, withDisk } from './review'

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
  d('manifest.choices', '- Stripe : paiement sur la landing.'),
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
    expect(blocks.map((b) => b.id)).toEqual(['sheet.launch', 'sheet.verify', 'part:landing', 'part:mobile', 'manifest.product', 'choices', 'mcp', 'root'])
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
    expect(isSeen(blocks.find((b) => b.id === 'manifest.product')!)).toBe(false)
    expect(reviewCount(blocks)).toEqual({ seen: 1, total: 8 })
  })

  it('leads a node of the tree to its block, and says it seen when all its blocks are', () => {
    expect(blockOfNode(blocks, 'agents')).toBe('manifest.product')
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

describe('what the project is, a point per text', () => {
  it('cuts the manifest into its parts, the choices with their summary', () => {
    const all = [...DRAFT, d('manifest.tech', 'Flutter.')]
    const blocks = reviewBlocks(treeOf(all), all)
    expect(blocks.filter((b) => b.group === 'project').map((b) => [b.id, b.decisions.map((x) => x.key)])).toEqual([
      ['manifest.product', ['manifest.product']],
      ['manifest.tech', ['manifest.tech']],
      ['choices', ['manifest.choices', 'choice.payments']],
    ])
  })
})

describe('point by point', () => {
  const blocks = reviewBlocks(treeOf(DRAFT), DRAFT)

  it('one point each, the sub-projects together, in the order the agents need them', () => {
    expect(pointsOf(blocks).map((p) => [p.id, p.group, p.blocks.length])).toEqual([
      ['root', 'project', 1],
      ['parts', 'project', 2],
      ['manifest.product', 'project', 1],
      ['choices', 'project', 1],
      ['sheet.launch', 'sheet', 1],
      ['sheet.verify', 'sheet', 1],
      ['mcp', 'tools', 1],
    ])
  })

  it('go on to the next point left, round again, then the end', () => {
    const points = pointsOf(blocks)
    expect(pointDone(points[0])).toBe(true)
    expect(nextPoint(points, null)).toBe('parts')
    expect(nextPoint(points, 'parts')).toBe('manifest.product')
    expect(nextPoint(points, 'mcp')).toBe('parts')
    const seen = DRAFT.map((x) => ({ ...x, state: 'kept' as const }))
    expect(nextPoint(pointsOf(reviewBlocks(treeOf(seen), seen)), 'root')).toBe('finish')
  })
})
