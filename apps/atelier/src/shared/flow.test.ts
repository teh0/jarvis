import { describe, expect, it } from 'vitest'
import { bricks, checkFlow, parseFlow, usages } from './flow'

const mission = `
mission:
  by: jarvis
  steps:
    go:
      by: human
      next: { go: ticket, change: go }
    ticket:
      each: ticket
      steps:
        review:
          by: reviewer
          uses: [review]
`

describe('a workflow as a tree of steps', () => {
  it('reads the steps, who does them, with what, and where they go', () => {
    const m = parseFlow(mission)
    expect(m.id).toBe('mission')
    expect(m.steps.map((s) => s.id)).toEqual(['go', 'ticket'])
    expect(m.steps[0].next).toEqual([{ label: 'go', to: 'ticket' }, { label: 'change', to: 'go' }])
    expect(m.steps[1].each).toBe('ticket')
    expect(m.steps[1].steps[0]).toMatchObject({ id: 'review', by: 'reviewer', uses: ['review'] })
  })

  it('plugs another workflow in whole when steps names it', () => {
    const brain = parseFlow('brain:\n  steps:\n    work:\n      steps: mission\n', (n) => (n === 'mission' ? mission : null))
    expect(brain.steps[0].flow).toBe('mission')
    expect(brain.steps[0].steps.map((s) => s.id)).toEqual(['go', 'ticket'])
  })

  it('says what is wrong: a key past the seven, an unknown agent or skill, a next to nowhere', () => {
    const bad = 'w:\n  steps:\n    a:\n      by: nobody\n      uses: [nothing]\n      next: z\n      retries: 3\n'
    expect(checkFlow(bad, ['reviewer'], ['review'], [])).toEqual([
      'a: unknown key « retries »',
      'a: by « nobody » is neither human, jarvis nor an agent',
      'a: uses « nothing », no such skill',
      'a: next « z » is no step beside it',
    ])
    expect(checkFlow(mission, ['reviewer'], ['review'], [])).toEqual([])
  })
})

describe('where agents and skills serve', () => {
  it('lists the steps naming each, from the flows', () => {
    const u = usages([parseFlow(mission)])
    expect(u.agents.get('reviewer')).toEqual([['mission', 'ticket', 'review']])
    expect(u.skills.get('review')).toEqual([['mission', 'ticket', 'review']])
    expect(u.agents.has('human')).toBe(false)
  })
})

describe('the bricks', () => {
  it('are the workflows plugged into two others or more, with who plugs them in directly', () => {
    const load = (n: string) => (n === 'brief' ? 'brief:\n  steps:\n    draft:\n      by: jarvis\n' : null)
    const create = parseFlow('create:\n  steps:\n    brief:\n      steps: brief\n', load)
    const imp = parseFlow('import:\n  steps:\n    brief:\n      steps: brief\n', load)
    const add = parseFlow('add:\n  steps:\n    create:\n      steps: create\n', (n) => (n === 'create' ? 'create:\n  steps:\n    brief:\n      steps: brief\n' : load(n)))
    expect(bricks([add, create, imp, parseFlow(load('brief')!)])).toEqual(new Map([['brief', ['create', 'import']]]))
  })
})
