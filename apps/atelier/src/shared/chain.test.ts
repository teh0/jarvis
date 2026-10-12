import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { nextAfter, parseChain, planProgress } from './chain'

const real = () => parseChain(readFileSync(join(import.meta.dirname, '../../../../chain.yaml'), 'utf8'))

describe('parseChain', () => {
  it('reads the chain shipped with the plugin', () => {
    const c = real()
    expect(c.start).toBe('plan')
    expect(c.steps.plan.skill).toBe('jarvis:plan')
    expect(c.steps.review.verdicts.accepted).toBe('demo')
    expect(c.rounds['review.to_fix']).toBe(2)
    expect(c.retries).toBe(1)
  })

  it('refuses a step without skill, an unknown target, a round on no verdict', () => {
    const base = (extra: string) =>
      `start: plan\nsteps:\n  plan: {skill: a, verdicts: {ready: implement}}\n  implement: {skill: b, verdicts: {done: review}}\n  review: {skill: c, verdicts: {accepted: demo}}\n${extra}`
    expect(() => parseChain(base(''))).not.toThrow()
    expect(() => parseChain(base('').replace('skill: a', 'skill: ""'))).toThrow(/plan/)
    expect(() => parseChain(base('').replace('ready: implement', 'ready: deploy'))).toThrow(/deploy/)
    expect(() => parseChain(base('rounds: {review.nope: 1}'))).toThrow(/review.nope/)
    expect(() => parseChain(base('').replace('start: plan', 'start: demo'))).toThrow(/start/)
  })
})

describe('nextAfter', () => {
  it('follows the table', () => {
    const c = real()
    expect(nextAfter(c, 'plan', 'ready', [])).toBe('implement')
    expect(nextAfter(c, 'plan', 'missing_info', [])).toBe('wait')
    expect(nextAfter(c, 'implement', 'done', [])).toBe('review')
    expect(nextAfter(c, 'review', 'accepted', [])).toBe('demo')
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
