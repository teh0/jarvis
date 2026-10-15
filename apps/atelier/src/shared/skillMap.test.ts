import { describe, expect, it } from 'vitest'
import { refsOf, skillMap } from './skillMap'

describe('the map of skills', () => {
  it('reads the skills a text names', () => {
    expect(refsOf('Load `ticket` then jarvis:plan, never `ls`.', ['ticket', 'plan', 'brain'], 'brain')).toEqual(['ticket', 'plan'])
  })

  it('lays them out from brain: what it names, then what each has under it', () => {
    const s = (name: string, refs: string[] = []) => ({ name, description: name, refs })
    const m = skillMap([
      s('brain', ['to-ticket', 'ticket', 'foundation', 'domain-modeling']),
      s('to-ticket', ['plan']),
      s('ticket', ['plan', 'implement', 'review']),
      s('foundation', ['foundation-run', 'domain-modeling']),
      s('plan'), s('implement'), s('review'), s('foundation-run'), s('domain-modeling'), s('orphan'),
    ])!
    expect(m.children.map((c) => c.name)).toEqual(['to-ticket', 'ticket', 'foundation', 'domain-modeling', 'orphan'])
    expect(m.children[1].children.map((c) => c.name)).toEqual(['plan', 'implement', 'review'])
    expect(m.children[0].children).toEqual([])
    expect(m.children[2].children.map((c) => c.name)).toEqual(['foundation-run'])
  })
})
