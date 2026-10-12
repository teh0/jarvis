import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { codeDone, nextAfter, parseChain, planProgress } from './chain'

const real = () => parseChain(readFileSync(join(import.meta.dirname, '../../../../chain.yaml'), 'utf8'))

describe('parseChain', () => {
  it('reads the chain shipped with the plugin', () => {
    const c = real()
    expect(c.start).toBe('plan')
    expect(c.steps.plan.skill).toBe('jarvis:plan')
    expect(c.steps.review.verdicts.accepted).toBe('foundation')
    expect(c.steps.foundation.verdicts.updated).toBe('demo')
    expect(c.rounds['review.to_fix']).toBe(2)
    expect(c.retries).toBe(1)
    // Decision 021: the session plans and codes; fresh subagents review and update the foundation.
    expect([c.steps.plan.by, c.steps.implement.by, c.steps.review.by, c.steps.foundation.by]).toEqual(['session', 'session', 'agent', 'agent'])
  })

  it('refuses a step without skill, an unknown target, a round on no verdict', () => {
    const base = (extra: string) =>
      `start: plan\nsteps:\n  plan: {skill: a, verdicts: {ready: implement}}\n  implement: {skill: b, verdicts: {done: review}}\n  review: {skill: c, verdicts: {accepted: foundation}}\n  foundation: {skill: d, verdicts: {unchanged: demo}}\n${extra}`
    expect(() => parseChain(base(''))).not.toThrow()
    expect(() => parseChain(base('').replace('skill: a', 'skill: ""'))).toThrow(/plan/)
    expect(() => parseChain(base('').replace('ready: implement', 'ready: deploy'))).toThrow(/deploy/)
    expect(() => parseChain(base('rounds: {review.nope: 1}'))).toThrow(/review.nope/)
    expect(() => parseChain(base('').replace('start: plan', 'start: demo'))).toThrow(/start/)
    expect(parseChain(base('')).steps.plan.by).toBe('session')
    expect(() => parseChain(base('').replace('skill: c,', 'skill: c, by: robot,'))).toThrow(/review.by/)
  })
})

describe('nextAfter', () => {
  it('follows the table', () => {
    const c = real()
    expect(nextAfter(c, 'plan', 'ready', [])).toBe('implement')
    expect(nextAfter(c, 'plan', 'missing_info', [])).toBe('wait')
    expect(nextAfter(c, 'implement', 'done', [])).toBe('review')
    expect(nextAfter(c, 'review', 'accepted', [])).toBe('foundation')
    expect(nextAfter(c, 'foundation', 'unchanged', [])).toBe('demo')
  })

  it('an unknown verdict waits for the person', () => {
    expect(nextAfter(real(), 'review', 'lgtm', [])).toBe('wait')
  })

  it('sends back to implement twice, then waits', () => {
    const c = real()
    const fix = { step: 'review', verdict: 'to_fix' }
    expect(nextAfter(c, 'review', 'to_fix', [fix])).toBe('implement')
    expect(nextAfter(c, 'review', 'to_fix', [fix, fix])).toBe('implement')
    expect(nextAfter(c, 'review', 'to_fix', [fix, fix, fix])).toBe('wait')
  })
})

describe('codeDone', () => {
  it('is done when the verdict leads to the demo, the demo passed or not yet run', () => {
    expect(codeDone('demo', '2026-10-12T10:00', null)).toBe(true)
    expect(codeDone('demo', '2026-10-12T10:00', { state: 'passed', queued_at: '2026-10-12T10:01' })).toBe(true)
    expect(codeDone('demo', '2026-10-12T10:00', { state: 'running', queued_at: '2026-10-12T10:01' })).toBe(true)
  })

  it('a verdict older than a failed demo is stale; a newer one counts', () => {
    expect(codeDone('demo', '2026-10-12T10:00', { state: 'failed', queued_at: '2026-10-12T10:01' })).toBe(false)
    expect(codeDone('demo', '2026-10-12T10:05', { state: 'failed', queued_at: '2026-10-12T10:01' })).toBe(true)
  })

  it('anything but the demo is not done', () => {
    expect(codeDone('implement', '2026-10-12T10:00', null)).toBe(false)
    expect(codeDone(null, '', null)).toBe(false)
  })
})

describe('planProgress', () => {
  it('counts tasks whose boxes are all ticked', () => {
    const body = [
      '# A portion at 0 still offers a recipe',
      '### Tâche 1 : le compteur',
      '- [x] Rouge',
      '- [x] Vert',
      '### Tâche 2 : l’écran',
      '- [x] Rouge',
      '- [ ] Vert',
      '## Relecture (tour 1)',
      '- [ ] not a task box',
    ].join('\n')
    expect(planProgress(body)).toEqual({ done: 1, total: 2 })
  })

  it('ignores headings in code blocks, and says nothing without a plan', () => {
    expect(planProgress('```\n### Task 1: x\n- [x] a\n```')).toBeNull()
    expect(planProgress('# Just a request')).toBeNull()
  })
})
