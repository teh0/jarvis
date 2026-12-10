import { describe, expect, it } from 'vitest'
import { commandsFor } from './commandMenu'

const flows = [{ name: 'mission', title: 'Une mission', description: '' }]
const skills = [
  { name: 'design', description: 'Le design', hint: '' },
  { name: 'jarvis:memory', description: 'La mémoire', hint: '' },
  { name: 'jarvis:design-review', description: 'Relire', hint: '' },
]

describe('the commands the box offers', () => {
  it('offers the workflows after @', () => {
    expect(commandsFor('@mi', flows, skills).map((c) => `${c.sigil}${c.name}`)).toEqual(['@mission'])
  })

  it('offers the skills after /, those starting with what is typed first', () => {
    expect(commandsFor('/', flows, skills)).toHaveLength(3)
    expect(commandsFor('/des', flows, skills).map((c) => `${c.sigil}${c.name}`)).toEqual(['/design', '/jarvis:design-review'])
    expect(commandsFor('/mem', flows, skills).map((c) => c.title)).toEqual(['La mémoire'])
  })

  it('offers nothing once a space follows the command', () => {
    expect(commandsFor('/design la home', flows, skills)).toEqual([])
  })
})
