import { describe, expect, it } from 'vitest'
import {
  stepDurations,
  demoFacts,
  demoOutcome,
  testResultMessage,
  approvalMessage,
  demoProgress,
  todoOf,
  type DemoRow,
  type DemoStepRow,
} from './demo.js'

const demo = (x: Partial<DemoRow>): DemoRow => ({
  id: 1,
  ticket: 't1',
  attempt: 1,
  state: 'toTest',
  priority: 0,
  queued_at: '2026-10-10T10:00:00.000Z',
  started_at: null,
  ended_at: null,
  session: '',
  reason: '',
  summary: '',
  todo: '[]',
  reply: '',
  origin: '',
  feedback: '',
  planned_at: null,
  ...x,
})

const step = (x: Partial<DemoStepRow>): DemoStepRow => ({
  id: 1,
  demo: 1,
  n: 1,
  action: 'choisir 4 repas et 1 petit-déjeuner',
  expected: 'la liste affiche 1 petit-déjeuner, sans ligne à 0',
  surface: 'iOS',
  title: 'La liste n\'affiche que le choisi',
  status: 'todo',
  note: '',
  ended_at: null,
  screenshot_path: '',
  screenshot: false,
  ...x,
})

describe('a demo’s outcome', () => {
  it('no outcome while a step is left to report, nor without a plan', () => {
    expect(demoOutcome([])).toBeNull()
    expect(demoOutcome([{ status: 'ok' }, { status: 'todo' }])).toBeNull()
  })
  it('all verified: passed', () => {
    expect(demoOutcome([{ status: 'ok' }, { status: 'ok' }, { status: 'ok' }])).toBe('passed')
  })
  it('a failed step: failed; a blocked step wins', () => {
    expect(demoOutcome([{ status: 'ok' }, { status: 'failed' }])).toBe('failed')
    expect(demoOutcome([{ status: 'failed' }, { status: 'blocked' }])).toBe('blocked')
  })
})

describe('demoFacts and progress', () => {
  it('to test: "à tester 1/3"', () => {
    const steps = [1, 2, 3].map((n) => step({ id: n, n, status: n === 1 ? 'ok' : 'todo' }))
    const f = demoFacts({ latest: demo({}), steps })
    expect(f.state).toBe('toTest')
    expect(demoProgress(f)).toMatchObject({ stage: 'demo', done: 1, total: 3 })
  })

  it('running: "démo 3/5"', () => {
    const steps = [1, 2, 3, 4, 5].map((n) => step({ id: n, n, status: n <= 3 ? 'ok' : 'todo' }))
    const f = demoFacts({ latest: demo({ state: 'running' }), steps })
    expect(f.state).toBe('running')
    expect(demoProgress(f)).toMatchObject({ stage: 'demo', done: 3, total: 5, label: 'démo 3/5' })
  })

  it('failed: with the failed step', () => {
    const steps = [step({ n: 1, status: 'ok' }), step({ id: 2, n: 2, status: 'failed', note: 'une ligne à 0' })]
    const f = demoFacts({ latest: demo({ state: 'failed', attempt: 2 }), steps })
    expect(f.state).toBe('failed')
    expect(f.step).toMatchObject({ n: 2, note: 'une ligne à 0' })
    expect(demoProgress(f)?.label).toBe('démo · étape 2 ratée')
  })

  it('blocked: with the reason', () => {
    const f = demoFacts({ latest: demo({ state: 'blocked', reason: 'la session s’est arrêtée' }), steps: [] })
    expect(f).toMatchObject({ state: 'blocked', reason: 'la session s’est arrêtée' })
  })

  it('no demo, or a cancelled one: nothing to say', () => {
    expect(demoFacts({ latest: null, steps: [] }).state).toBe('none')
    expect(demoFacts({ latest: demo({ state: 'cancelled' }), steps: [] }).state).toBe('none')
  })
})

describe('durations', () => {
  it('each step lasts from the end of the previous one (or the plan) to its own', () => {
    const l = stepDurations('2026-10-10T10:00:00Z', [
      { ended_at: '2026-10-10T10:00:30Z' },
      { ended_at: '2026-10-10T10:02:00Z' },
      { ended_at: null },
    ])
    expect(l).toEqual([30_000, 90_000, null])
  })
})

describe('todoOf', () => {
  it('reads the list, and a broken value as nothing', () => {
    expect(todoOf('["Appliquer la migration", " "]')).toEqual(['Appliquer la migration'])
    expect(todoOf('pas du json')).toEqual([])
    expect(todoOf(undefined)).toEqual([])
  })
})

describe('testResultMessage: the person tested by hand', () => {
  it('lists every step, works or not with what they saw, under "Test"', () => {
    const m = testResultMessage(2, [
      step({ n: 1, action: 'ouvrir la liste', expected: '1 petit-déjeuner', status: 'ok' }),
      step({ id: 2, n: 2, action: 'choisir 4 repas', expected: 'pas de ligne à 0', status: 'failed', note: 'une ligne à 0 en bas' }),
    ])
    expect(m.split('\n')[0]).toBe('Test (attempt 2): the person tested by hand.')
    expect(m).toContain('1. ouvrir la liste → 1 petit-déjeuner — works')
    expect(m).toContain("2. choisir 4 repas → pas de ligne à 0 — doesn't work: une ligne à 0 en bas")
  })
})

describe('approvalMessage: the person accepts an AI demo that passed', () => {
  it('says it is good, with nothing to test again', () => {
    expect(approvalMessage(3)).toBe('Test (attempt 3): the person accepts the AI demo that passed — all good, nothing to test again.')
  })
})
