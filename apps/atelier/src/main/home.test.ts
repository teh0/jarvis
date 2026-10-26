import { describe, expect, it } from 'vitest'
import { activityOf, dayOf, slotOf, tokensOf } from './home.js'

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

describe("the home page's token use", () => {
  it('sums each answer once by its id, by local day, cache reads aside, from a date on', () => {
    const answer = (id: string, iso: string, u: Record<string, number>): string => JSON.stringify({ type: 'assistant', timestamp: iso, message: { id, usage: u } })
    const a = new Date('2026-10-14T09:10:00'), b = new Date('2026-10-15T23:30:00')
    const u = { input_tokens: 10, cache_creation_input_tokens: 100, cache_read_input_tokens: 5000, output_tokens: 30 }
    const lines = [answer('m1', a.toISOString(), u), answer('m1', a.toISOString(), u), answer('m2', b.toISOString(), { input_tokens: 1, output_tokens: 9 }), answer('m0', '2026-10-01T09:00:00Z', u), 'not json']
    const m = tokensOf(lines, new Date('2026-10-10T00:00:00'))
    expect(m.get(dayOf(a))).toBe(140)
    expect(m.get(dayOf(b))).toBe(10)
    expect(m.size).toBe(2)
  })
})
