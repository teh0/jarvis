import { describe, expect, it } from 'vitest'
import type { ThreadEvent } from './thread.js'
import { structureChapters } from './readable.js'
import { passages, swimlanes, type Passage } from './passages.js'

const at = (m: number, s = 0): string => `2026-10-13T10:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.000Z`
const ms = (m: number, s = 0): number => Date.parse(at(m, s))
const skill = (m: number, name: string): ThreadEvent => ({ at: at(m), agent: 'main', kind: 'skill', text: `jarvis:${name}` })
const bash = (m: number): ThreadEvent => ({ at: at(m), agent: 'main', kind: 'bash', text: 'npm test' })
const launched = (m: number, agent: string, description: string, s = 0): ThreadEvent => ({
  at: at(m, s),
  agent,
  kind: 'launched',
  text: 'lancé',
  description,
  model: 'sonnet',
})
const finished = (m: number, agent: string, result: string, tokens: number): ThreadEvent => ({
  at: at(m),
  agent,
  kind: 'finished',
  text: 'fini',
  result,
  tokens,
})

const STAGES = { plan: 'Plan', implement: 'Code', review: 'Relecture', 'foundation-update': 'Relecture', demo: 'Démo', tdd: 'tdd' }
/** A subagent loading its skill. */
const loads = (m: number, agent: string, name: string, s = 1): ThreadEvent => ({ at: at(m, s), agent, kind: 'skill', text: `jarvis:${name}` })
const chaptersOf = (events: ThreadEvent[], busy = false) =>
  structureChapters(events, { stageLabels: STAGES, phases: true, orchestrators: ['jarvis:ticket'], busy })

describe('passages', () => {
  it('one per passage through a phase, numbered when the session comes back to it', () => {
    const c = chaptersOf([skill(0, 'ticket'), skill(1, 'plan'), skill(5, 'implement'), skill(20, 'review'), skill(25, 'implement'), bash(30)])
    const p = passages(c, ms(59))
    expect(p.map((x) => [x.label, x.round])).toEqual([
      ['Plan', 1],
      ['Code', 1],
      ['Relecture', 1],
      ['Code', 2],
    ])
    expect(p.map((x) => x.duration / 60_000)).toEqual([4, 15, 5, 5])
    expect(p.every((x) => !x.inProgress)).toBe(true)
  })

  it('a plan written by its own subagent is the Plan passage, what the session read before it included', () => {
    const c = chaptersOf([skill(0, 'ticket'), bash(1), launched(2, 'plan·1', 'Plan'), loads(2, 'plan·1', 'plan', 5), finished(9, 'plan·1', 'Prêt', 1000), skill(10, 'implement'), bash(20)])
    // from the session's first gesture (the orchestrator's skill opens nothing) to the code
    expect(passages(c, ms(59)).map((x) => [x.label, x.duration / 60_000])).toEqual([
      ['Plan', 9],
      ['Code', 10],
    ])
  })

  it('a skill loaded mid-step stays in its passage', () => {
    const c = chaptersOf([skill(1, 'plan'), skill(5, 'implement'), skill(8, 'tdd'), bash(12)])
    expect(passages(c, ms(59)).map((x) => [x.label, x.duration / 60_000])).toEqual([
      ['Plan', 4],
      ['Code', 7],
    ])
  })

  it('the passage at work runs until now', () => {
    const c = chaptersOf([skill(1, 'plan'), skill(5, 'implement')], true)
    const last = passages(c, ms(9)).at(-1)
    expect(last).toMatchObject({ label: 'Code', inProgress: true, duration: 4 * 60_000 })
  })

  it('keeps its subagents and what they spent', () => {
    const c = chaptersOf([
      skill(1, 'implement'),
      launched(2, 'implement·1', 'Implement task 1'),
      finished(6, 'implement·1', 'Fait.', 40_000),
      launched(6, 'implement·2', 'Implement task 2'),
      finished(9, 'implement·2', 'Fait.', 2_000),
    ])
    const [code] = passages(c, ms(59))
    expect(code.cards.map((x) => x.name)).toEqual(['implement·1', 'implement·2'])
    expect(code.tokens).toBe(42_000)
    expect(passages(chaptersOf([skill(1, 'plan')]), ms(2))[0].tokens).toBeNull()
  })

  it('a subagent still at work keeps its passage open past the next one', () => {
    const c = chaptersOf([
      skill(1, 'implement'),
      launched(40, 'foundation·1', 'Fondation'),
      loads(40, 'foundation·1', 'foundation-update', 5),
      launched(40, 'scenario·1', 'Scénario', 20),
      loads(40, 'scenario·1', 'demo', 25),
    ])
    const p = passages(c, ms(50))
    expect(p.map((x) => [x.label, x.inProgress])).toEqual([
      ['Code', false],
      ['Relecture', true],
      ['Démo', true],
    ])
    expect(p[1].end).toBe(ms(50))
  })
})

describe('swimlanes: one line per phase, time from left to right', () => {
  const p = (key: string, step: Passage['step'], start: number, end: number, inProgress = false): Passage => ({
    key,
    step,
    label: key,
    round: 1,
    start: ms(start),
    end: ms(end),
    duration: ms(end) - ms(start),
    inProgress,
    cards: [],
    tokens: null,
  })
  const run = [
    p('plan', 'plan', 0, 6),
    p('code', 'implement', 6, 26),
    p('review', 'review', 26, 30),
    p('code2', 'implement', 30, 34),
    p('review2', 'review', 34, 35),
    p('foundation', 'review', 35, 36),
    p('demo', 'demo', 35, 37, true),
  ]

  it('keeps only the phases met, in their order, and places each passage on its own line', () => {
    const l = swimlanes(run)
    expect(l.rows).toEqual(['plan', 'implement', 'review', 'demo'])
    const row = (k: string): number => l.segments.find((x) => x.key === k)!.row
    expect(row('code')).toBe(row('code2'))
    expect(row('foundation')).not.toBe(row('demo'))
  })

  it('time goes left to right, every passage readable, passages sent together one after the other', () => {
    const l = swimlanes(run)
    const seg = (k: string) => l.segments.find((x) => x.key === k)!
    for (const x of l.segments) expect(x.x2 - x.x1).toBeGreaterThanOrEqual(16)
    expect(seg('plan').x1).toBeLessThan(seg('code').x1)
    expect(seg('code2').x1).toBeGreaterThan(seg('review').x1)
    // sent together: one after the other, never crossing
    expect(seg('demo').x1).toBeGreaterThanOrEqual(seg('foundation').x2)
    expect(l.width).toBeGreaterThanOrEqual(Math.max(...l.segments.map((x) => x.x2)))
  })

  it('a short passage is widened without running over the one after it', () => {
    const l = swimlanes(run)
    const seg = (k: string) => l.segments.find((x) => x.key === k)!
    expect(seg('review2').x2 - seg('review2').x1).toBe(100)
    expect(seg('foundation').x1).toBeGreaterThanOrEqual(seg('review2').x2)
    expect(seg('code2').x1).toBeGreaterThanOrEqual(seg('review').x2)
  })
})

describe('swimlanes: live time, or flattened', () => {
  const p = (key: string, step: Passage['step'], start: number, end: number, inProgress = false): Passage => ({
    key, step, label: key, round: 1, start: ms(start), end: ms(end), duration: ms(end) - ms(start), inProgress, cards: [], tokens: null,
  })
  const run = [p('plan', 'plan', 0, 6), p('code', 'implement', 6, 26), p('review', 'review', 26, 27, true)]

  it('in time, a minute is always the same width: the line grows as the session works', () => {
    const l = swimlanes(run, { now: ms(27) })
    const seg = (k: string) => l.segments.find((x) => x.key === k)!
    expect(seg('code').x2 - seg('code').x1).toBeCloseTo((seg('plan').x2 - seg('plan').x1) * (20 / 6), 0)
    const later = swimlanes(run, { now: ms(30) })
    expect(later.width).toBeGreaterThan(l.width)
    expect(later.now).toBeGreaterThan(l.now)
  })

  it('flattened, every passage takes the same width, in order', () => {
    const l = swimlanes(run, { now: ms(27), flat: true })
    const w = l.segments.map((x) => x.x2 - x.x1)
    expect(new Set(w).size).toBe(1)
    expect(l.segments[1].x1).toBeGreaterThan(l.segments[0].x2 - 1)
  })
})

describe('swimlanes: a subagent working for another phase', () => {
  const card = (name: string, skill: string, start: number, end: number | null) => ({
    name, callId: '', agentType: '', model: '', description: `${name} desc`, startedAt: at(start), endedAt: end === null ? null : at(end),
    status: '', result: '', duration: null, tokens: null, skill,
  })
  const review: Passage = {
    key: 'r', step: 'review', label: 'Relecture', round: 1, start: ms(10), end: ms(20), duration: ms(20) - ms(10), inProgress: true,
    cards: [card('relecture', 'jarvis:review', 10, 12), card('fix', 'jarvis:implement', 14, 18)], tokens: null,
  }
  it('sits on its phase line, inside the passage, linked to it; the passage stays the phase at work', () => {
    const l = swimlanes([review], { now: ms(20) })
    expect(l.rows).toEqual(['implement', 'review'])
    expect(l.delegations).toHaveLength(1)
    const [d] = l.delegations
    const seg = l.segments[0]
    expect(d.card.name).toBe('fix')
    expect(d.row).toBe(l.rows.indexOf('implement'))
    expect(d.from).toBe(seg.row)
    expect(d.x1).toBeGreaterThan(seg.x1)
    expect(d.x2).toBeLessThan(seg.x2)
    expect(d.inProgress).toBe(false)
  })
})

describe('stepOfSubagent', () => {
  it('is the skill it loaded, and nothing else: no words read', async () => {
    const { stepOfSubagent } = await import('./phases.js')
    expect(stepOfSubagent({ skill: 'jarvis:debug' })).toBe('implement')
    expect(stepOfSubagent({ skill: 'jarvis:review' })).toBe('review')
    expect(stepOfSubagent({ skill: '' })).toBe('')
  })
})
