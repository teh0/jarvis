import { describe, expect, it } from 'vitest'
import { assignTrees, seasonOf, stageOf } from './forest.js'
import type { HomeTicket } from './home.js'

const tk = (id: string, tokens: number, createdAt: string, alive = false): HomeTicket =>
  ({ id, tokens, createdAt, alive, shipped: false }) as HomeTicket

describe('the forest', () => {
  it("cuts a tree per 100,000 tokens, oldest ticket first; a working ticket's next tree is being cut", () => {
    const trees = assignTrees([tk('b', 250_000, '2026-10-14', true), tk('a', 120_000, '2026-10-13')], 8)
    expect(trees.map((x) => (x.ticket ? `${x.kind}:${x.ticket.id}` : x.kind))).toEqual([
      'cut:a',
      'cut:b',
      'cut:b',
      'cut:b',
      'cutting:b',
      'alive',
      'alive',
      'alive',
    ])
  })
})

describe('the village', () => {
  it('reads the season from the month, turned round in the south', () => {
    expect(seasonOf(new Date('2026-10-14'))).toBe('autumn')
    expect(seasonOf(new Date('2026-01-10'))).toBe('winter')
    expect(seasonOf(new Date('2026-04-10'))).toBe('spring')
    expect(seasonOf(new Date('2026-07-10'))).toBe('summer')
    expect(seasonOf(new Date('2026-07-10'), -33)).toBe('winter')
  })
  it("raises a ticket's building as the ticket goes", () => {
    const base = { shipped: false, prState: '', board: 'todo' as const, demo: null, alive: false }
    expect(stageOf(base)).toBe('foundation')
    expect(stageOf({ ...base, board: 'inProgress' })).toBe('walls')
    expect(stageOf({ ...base, board: 'toReview' })).toBe('roof')
    expect(stageOf({ ...base, prState: 'MERGED' })).toBe('done')
    expect(stageOf({ ...base, shipped: true })).toBe('done')
  })
})
