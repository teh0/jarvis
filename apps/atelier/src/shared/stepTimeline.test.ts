import { describe, expect, it } from 'vitest'
import { changedStages, currentOf, freshlyDone, isOpen, itemStates, railTarget, stageCount, statesOf, totalCount, type TimelineStage } from './stepTimeline'

const leaf = (id: string, state: 'done' | 'current' | 'todo'): TimelineStage['steps'][number] => ({ id, title: id, state })
const stages: TimelineStage[] = [
  { id: 'repo', title: 'Le dépôt', state: 'done', steps: [leaf('repo/read', 'done'), leaf('repo/understood', 'done')] },
  { id: 'tech', title: 'La technique', state: 'current', steps: [leaf('tech/parts', 'done'), leaf('tech/layers', 'current'), leaf('tech/bricks', 'todo')] },
  { id: 'build', title: 'La construction', state: 'todo', steps: [] },
]

describe('the step timeline, counted', () => {
  it('counts a stage by its steps, a stage without steps as one, the whole by every step', () => {
    expect(stageCount(stages[0])).toEqual({ done: 2, total: 2 })
    expect(stageCount(stages[1])).toEqual({ done: 1, total: 3 })
    expect(stageCount(stages[2])).toEqual({ done: 0, total: 1 })
    expect(totalCount(stages)).toEqual({ done: 3, total: 6 })
  })
})

describe('the step timeline, folded', () => {
  it('opens the stage at work, folds the finished ones and those to come', () => {
    expect(stages.map((s) => isOpen(s, new Map()))).toEqual([false, true, false])
  })
  it('keeps what the person set, either way', () => {
    const toggled = new Map([['repo', true], ['tech', false]])
    expect(stages.map((s) => isOpen(s, toggled))).toEqual([true, false, false])
  })
  it('opens every stage of a workflow described rather than run', () => {
    expect(stages.map((s) => isOpen(s, new Map(), true))).toEqual([true, true, true])
  })
  it('forgets a fold once its stage changes state', () => {
    const before = statesOf(stages)
    const next = stages.map((s) => (s.id === 'tech' ? { ...s, state: 'done' as const } : s.id === 'build' ? { ...s, state: 'current' as const } : s))
    expect(changedStages(before, next)).toEqual(['tech', 'build'])
  })
})

describe('the step timeline, its rail', () => {
  it('lights the rail down to the step at work when its stage is open, to its stage when folded', () => {
    expect(currentOf(stages)?.leaf?.id).toBe('tech/layers')
    expect(railTarget(stages, (s) => isOpen(s, new Map()))).toBe('tech/layers')
    expect(railTarget(stages, () => false)).toBe('tech')
  })
  it('lights the whole rail once all is done, none of it before anything began', () => {
    expect(railTarget(stages.map((s) => ({ ...s, state: 'done' as const })), () => false)).toBe('end')
    expect(railTarget(stages.map((s) => ({ ...s, state: 'todo' as const })), () => false)).toBe('start')
  })
  it('a stage without steps at work is its own target', () => {
    expect(railTarget([{ ...stages[0] }, { ...stages[2], state: 'current' }], () => true)).toBe('build')
  })
})

describe('the step timeline, what just ended', () => {
  it('names only what has just been finished, never what was already done', () => {
    const before = statesOf(stages)
    const next: TimelineStage[] = [stages[0], { ...stages[1], steps: [leaf('tech/parts', 'done'), leaf('tech/layers', 'done'), leaf('tech/bricks', 'current')] }, stages[2]]
    expect([...freshlyDone(before, next)]).toEqual(['tech/layers'])
  })
})

describe('the step timeline, items one by one', () => {
  it('done before the one at work, it current, to come after', () => {
    expect(itemStates(['App iOS', 'Serveur IA', 'Admin'], 'Serveur IA', 'current').map((i) => i.state)).toEqual(['done', 'current', 'todo'])
  })
  it('all done once its step is, all to come before it starts', () => {
    expect(itemStates(['a', 'b'], 'a', 'done').map((i) => i.state)).toEqual(['done', 'done'])
    expect(itemStates(['a', 'b'], '', 'todo').map((i) => i.state)).toEqual(['todo', 'todo'])
  })
})
