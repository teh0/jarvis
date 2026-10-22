import { describe, expect, it } from 'vitest'
import {
  stepDurations,
  todoOf,
} from './demo.js'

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
