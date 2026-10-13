import { describe, expect, it } from 'vitest'
import type { ThreadEvent } from './thread.js'
import { structureChapters } from './readable.js'
import { layoutTrack, passages, phaseTrack, swimlanes, weightOf, type Passage } from './passages.js'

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

const STAGES = { plan: 'Plan', implement: 'Code', review: 'Relecture', tdd: 'tdd' }
const SUBAGENTS = { Relecture: 'Relecture', Fondation: 'Fondation', Scénario: 'Démo' }
const chaptersOf = (events: ThreadEvent[], busy = false) =>
  structureChapters(events, { stageLabels: STAGES, subagentStages: SUBAGENTS, orchestrators: ['jarvis:ticket'], busy })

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
    const c = chaptersOf([skill(1, 'implement'), launched(40, 'foundation·1', 'Fondation'), launched(40, 'scenario·1', 'Scénario', 20)])
    const p = passages(c, ms(50))
    expect(p.map((x) => [x.label, x.inProgress])).toEqual([
      ['Code', false],
      ['Fondation', true],
      ['Démo', true],
    ])
    expect(p[1].end).toBe(ms(50))
  })
})

describe('layoutTrack', () => {
  it('one slot per passage, in time order', () => {
    const c = chaptersOf([skill(1, 'plan'), skill(5, 'implement'), skill(20, 'review'), skill(25, 'implement'), bash(30)])
    const t = phaseTrack(c, ms(59))
    expect(t.stacked).toBe(false)
    expect(t.slots.map((s) => `${s.above.label}${s.above.round > 1 ? ` ⟳${s.above.round}` : ''}`)).toEqual([
      'Plan',
      'Code',
      'Relecture',
      'Code ⟳2',
    ])
  })

  it('subagents sent together share a slot, one above the line and one below', () => {
    const c = chaptersOf([
      skill(1, 'implement'),
      launched(40, 'foundation·1', 'Fondation'),
      launched(40, 'scenario·1', 'Scénario', 20),
      finished(44, 'foundation·1', 'Fondation à jour.', 1_000),
      finished(52, 'scenario·1', 'Démo : 6/6 vérifiées.', 1_000),
    ])
    const t = phaseTrack(c, ms(59))
    expect(t.stacked).toBe(true)
    expect(t.slots.map((s) => [s.above.label, s.below?.label])).toEqual([
      ['Code', undefined],
      ['Fondation', 'Démo'],
    ])
    // The slot is as wide as the longer of the two (12 min, the demo).
    expect(t.slots[1].weight).toBe(weightOf(12 * 60_000 - 20_000))
  })

  it('back to back is not together: the first must still run when the second starts', () => {
    const c = chaptersOf([skill(1, 'plan'), skill(1, 'implement')])
    expect(phaseTrack(c, ms(59)).slots).toHaveLength(2)
  })

  it('no chapter, no slot', () => {
    expect(layoutTrack([])).toEqual({ slots: [], stacked: false })
  })
})

describe('weightOf', () => {
  it('grows with the root of the minutes, from half a minute up', () => {
    expect(weightOf(0)).toBe(weightOf(30_000))
    expect(weightOf(4 * 60_000)).toBe(2)
    expect(weightOf(16 * 60_000)).toBe(4)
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
    p('foundation', 'foundation', 35, 36),
    p('demo', 'demo', 35, 37, true),
  ]

  it('keeps only the phases met, in their order, and places each passage on its own line', () => {
    const l = swimlanes(run)
    expect(l.rows).toEqual(['plan', 'implement', 'review', 'foundation', 'demo'])
    const row = (k: string): number => l.segments.find((x) => x.key === k)!.row
    expect(row('code')).toBe(row('code2'))
    expect(row('foundation')).not.toBe(row('demo'))
  })

  it('time goes left to right, every passage readable, sent-together passages side by side in time', () => {
    const l = swimlanes(run)
    const seg = (k: string) => l.segments.find((x) => x.key === k)!
    for (const x of l.segments) expect(x.x2 - x.x1).toBeGreaterThanOrEqual(16)
    expect(seg('plan').x1).toBeLessThan(seg('code').x1)
    expect(seg('code2').x1).toBeGreaterThan(seg('review').x1)
    // sent together: side by side, not one inside the other
    expect(seg('demo').x1 - seg('foundation').x1).toBe(14)
    expect(l.width).toBeGreaterThanOrEqual(Math.max(...l.segments.map((x) => x.x2)))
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
