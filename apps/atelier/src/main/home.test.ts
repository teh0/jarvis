import { describe, expect, it } from 'vitest'
import { activityOf, slotOf } from './home.js'

describe("the home page's activity", () => {
  it("counts Jarvis's answers by local day and hour, from a date on", () => {
    const at = (iso: string): string => JSON.stringify({ type: 'assistant', timestamp: iso })
    const a = new Date('2026-10-14T09:10:00'), b = new Date('2026-10-14T09:50:00'), c = new Date('2026-10-14T15:00:00')
    const lines = [at(a.toISOString()), at(b.toISOString()), at(c.toISOString()), JSON.stringify({ type: 'user', timestamp: a.toISOString() }), at('2026-10-01T09:00:00Z'), 'not json']
    const m = activityOf(lines, new Date('2026-10-10T00:00:00'))
    expect(m.get(slotOf(a))).toBe(2)
    expect(m.get(slotOf(c))).toBe(1)
    expect([...m.values()].reduce((x, y) => x + y, 0)).toBe(3)
  })
})
