import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { journeyStateOf, journeysOf, managerLine } from './factoryMap'

describe('journeyStateOf', () => {
  it('reads the closed vocabulary, in English or French, and keeps the phrase after it', () => {
    expect(journeyStateOf('done: merged `1a7d86a`')).toEqual({ state: 'done', vague: false, note: 'merged `1a7d86a`' })
    expect(journeyStateOf('fait : fusionné')).toEqual({ state: 'done', vague: false, note: 'fusionné' })
    expect(journeyStateOf('in progress: back to integrate main').state).toBe('running')
    expect(journeyStateOf('en cours : relu').state).toBe('running')
    expect(journeyStateOf('next: needs 4, 5')).toEqual({ state: 'next', vague: false, note: 'needs 4, 5' })
    expect(journeyStateOf('à venir : après 8').state).toBe('next')
    expect(journeyStateOf('not yet precise: the URLs')).toEqual({ state: 'next', vague: true, note: 'the URLs' })
    expect(journeyStateOf('pas encore précis : les URL')).toEqual({ state: 'next', vague: true, note: 'les URL' })
    expect(journeyStateOf('waits: question 2').state).toBe('waiting')
    expect(journeyStateOf('attend : question 2')).toEqual({ state: 'waiting', vague: false, note: 'question 2' })
    expect(journeyStateOf('blocked: the build fails').state).toBe('blocked')
    expect(journeyStateOf('Bloqué — la démo échoue')).toEqual({ state: 'blocked', vague: false, note: 'la démo échoue' })
  })

  it('reads a bare keyword, and anything else as next with the whole cell as its phrase', () => {
    expect(journeyStateOf('done')).toEqual({ state: 'done', vague: false, note: '' })
    expect(journeyStateOf('maybe later')).toEqual({ state: 'next', vague: false, note: 'maybe later' })
    expect(journeyStateOf('nextjs first').state).toBe('next')
    expect(journeyStateOf('donezo')).toEqual({ state: 'next', vague: false, note: 'donezo' })
    expect(journeyStateOf('')).toEqual({ state: 'next', vague: false, note: '' })
  })
})

describe('journeysOf', () => {
  it("reads Ritmo's real map (in French)", () => {
    const map = readFileSync(join(import.meta.dirname, '__fixtures__/ritmo-factory.md'), 'utf8')
    const j = journeysOf(map)!
    expect(j).toHaveLength(18)
    expect(j[0]).toMatchObject({ number: '1', state: 'done', tickets: ['RIT-1'] })
    expect(j[0].name.startsWith('Minuteur rapide')).toBe(true)
    expect(j[0].note.startsWith('fusionné')).toBe(true)
    expect(j.find((x) => x.number === '2b')).toMatchObject({ state: 'next', tickets: [] })
    expect(j.find((x) => x.number === '5')).toMatchObject({ state: 'running', tickets: ['RIT-5'] })
    expect(j.find((x) => x.number === '4b')).toMatchObject({ state: 'next', tickets: ['RIT-7'] })
    expect(j.find((x) => x.number === '7')).toMatchObject({ state: 'next', vague: true })
    expect(j.filter((x) => x.state === 'done')).toHaveLength(5)
    expect(j.find((x) => x.number === '10')!.screens).toBe('—')
  })

  it('reads the same table written in English', () => {
    const map = [
      '# Factory',
      '',
      '## Journeys',
      '',
      '| # | Journey | Screens | State | Tickets |',
      '|---|---|---|---|---|',
      '| 1 | Quick timer | Home, Setup | done: merged `1a7d86a` | RIT-1 |',
      '| 5 | History | History | in progress: back to integrate `main` | RIT-5, RIT-8 |',
      '| 7 | Settings | Settings | not yet precise: the URLs | |',
      '| 9 | Onboarding | Onboarding | waits: question 3 | |',
      '| 10 | Health | — | blocked: HealthKit refused | RIT-9 |',
      '',
      '## Questions for the person',
    ].join('\n')
    expect(journeysOf(map)).toEqual([
      { number: '1', name: 'Quick timer', screens: 'Home, Setup', state: 'done', vague: false, note: 'merged `1a7d86a`', tickets: ['RIT-1'] },
      { number: '5', name: 'History', screens: 'History', state: 'running', vague: false, note: 'back to integrate `main`', tickets: ['RIT-5', 'RIT-8'] },
      { number: '7', name: 'Settings', screens: 'Settings', state: 'next', vague: true, note: 'the URLs', tickets: [] },
      { number: '9', name: 'Onboarding', screens: 'Onboarding', state: 'waiting', vague: false, note: 'question 3', tickets: [] },
      { number: '10', name: 'Health', screens: '—', state: 'blocked', vague: false, note: 'HealthKit refused', tickets: ['RIT-9'] },
    ])
  })

  it('finds its columns by name, in any order, and keeps an escaped pipe', () => {
    const map = '## Parcours\n\n| État | Parcours | Tickets |\n|:--|:--|:--|\n| fait | A \\| B | ABC-2 |\n'
    expect(journeysOf(map)).toEqual([{ number: '1', name: 'A | B', screens: '', state: 'done', vague: false, note: '', tickets: ['ABC-2'] }])
  })

  it('is null without a journeys table: the page shows the raw map', () => {
    expect(journeysOf('')).toBeNull()
    expect(journeysOf('# Factory\n\nNothing yet.')).toBeNull()
    expect(journeysOf('## Journeys\n\nNot written yet.\n\n## Log\n\n| a | b |\n|---|---|\n| 1 | 2 |')).toBeNull()
    expect(journeysOf('## Journeys\n\n| # | Screens |\n|---|---|\n| 1 | Home |')).toBeNull()
  })
})

describe('managerLine', () => {
  it('follows the factory state: nothing while it works, asleep while on, paused, stopped', () => {
    expect(managerLine('on', true)).toBe('none')
    expect(managerLine('on', false)).toBe('asleep')
    expect(managerLine('paused', false)).toBe('paused')
    expect(managerLine('', false)).toBe('stopped')
  })
})
