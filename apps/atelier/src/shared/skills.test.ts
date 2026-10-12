import { describe, expect, it } from 'vitest'
import { skillGroups } from './skills'

const s = (name: string, origin: string) => ({ name, origin })

describe('the installed skills, by tab', () => {
  const skills = [
    s('a', 'posthog'),
    s('b', 'posthog'),
    s('c', 'personnel'),
    s('d', 'ruflo-adr'),
    s('e', 'ruflo-core'),
    s('f', 'ruflo-docs'),
    s('g', 'mattpocock-skills'),
  ]

  it('puts yours first, then the largest, a family of plugins in one tab', () => {
    expect(skillGroups(skills, 'personnel').map((g) => [g.id, g.skills.length])).toEqual([
      ['personnel', 1],
      ['ruflo', 3],
      ['posthog', 2],
      ['mattpocock-skills', 1],
    ])
  })

  it('keeps two plugins sharing a prefix apart', () => {
    expect(skillGroups([s('a', 'x-one'), s('b', 'x-two')], 'personnel').map((g) => g.id)).toEqual(['x-one', 'x-two'])
  })
})
