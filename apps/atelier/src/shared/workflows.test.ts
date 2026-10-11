import { describe, expect, it } from 'vitest'
import { launchable, toggleWorkflow, makeDefault, ticketWorkflow } from './workflows'

const ALL = ['mattpocock', 'superpowers', 'tdd']

describe('launchable', () => {
  it('without a choice, is every sheet, the first by default: Basta does not change', () => {
    expect(launchable(ALL, null)).toEqual(ALL)
  })

  it('is the checked sheets, the default first', () => {
    expect(launchable(ALL, { enabled: ['mattpocock', 'tdd'], byDefault: 'tdd' })).toEqual(['tdd', 'mattpocock'])
  })

  it('forgets a sheet that left the atelier', () => {
    expect(launchable(ALL, { enabled: ['gone', 'tdd'], byDefault: 'gone' })).toEqual(['tdd'])
  })

  it('falls back to every sheet when none of the checked ones is left', () => {
    expect(launchable(ALL, { enabled: ['gone'], byDefault: 'gone' })).toEqual(ALL)
  })

  it('is empty without any sheet', () => {
    expect(launchable([], null)).toEqual([])
  })
})

describe('toggleWorkflow', () => {
  it('starts from every sheet when nothing is stored', () => {
    expect(toggleWorkflow(ALL, null, 'tdd', false)).toEqual({ enabled: ['mattpocock', 'superpowers'], byDefault: 'mattpocock' })
  })

  it('adds a sheet in the atelier order, keeping the default', () => {
    expect(toggleWorkflow(ALL, { enabled: ['tdd'], byDefault: 'tdd' }, 'mattpocock', true)).toEqual({
      enabled: ['mattpocock', 'tdd'],
      byDefault: 'tdd',
    })
  })

  it('moves the default to the next checked one when it is unchecked', () => {
    expect(toggleWorkflow(ALL, { enabled: ['superpowers', 'tdd'], byDefault: 'tdd' }, 'tdd', false)).toEqual({
      enabled: ['superpowers'],
      byDefault: 'superpowers',
    })
  })

  it('never unchecks the last one: a project always has a workflow', () => {
    const c = { enabled: ['tdd'], byDefault: 'tdd' }
    expect(toggleWorkflow(ALL, c, 'tdd', false)).toEqual(c)
  })
})

describe('makeDefault', () => {
  it('sets the default, and checks it if it was not', () => {
    expect(makeDefault(ALL, { enabled: ['tdd'], byDefault: 'tdd' }, 'superpowers')).toEqual({
      enabled: ['superpowers', 'tdd'],
      byDefault: 'superpowers',
    })
  })
})

describe('ticketWorkflow', () => {
  const choice = { enabled: ['mattpocock', 'tdd'], byDefault: 'tdd' }

  it("takes the project's default", () => {
    expect(ticketWorkflow(ALL, choice, {})).toBe('tdd')
  })

  it('takes the first sheet for a project without a choice, as before', () => {
    expect(ticketWorkflow(ALL, null, {})).toBe('mattpocock')
  })

  it('takes another checked workflow when asked', () => {
    expect(ticketWorkflow(ALL, choice, { requested: 'mattpocock' })).toBe('mattpocock')
  })

  it('refuses a requested workflow the project did not check', () => {
    expect(ticketWorkflow(ALL, choice, { requested: 'superpowers' })).toBe('tdd')
  })

  it('keeps the workflow a ticket was launched with', () => {
    expect(ticketWorkflow(ALL, choice, { launched: 'superpowers', requested: 'mattpocock' })).toBe('superpowers')
  })

  it('is null without any sheet', () => {
    expect(ticketWorkflow([], null, {})).toBeNull()
  })
})
