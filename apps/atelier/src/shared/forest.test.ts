import { describe, expect, it } from 'vitest'
import { assignTrees } from './forest.js'
import type { HomeTicket } from './home.js'

const tk = (id: string, tokens: number, createdAt: string, alive = false): HomeTicket =>
  ({ id, tokens, createdAt, alive, shipped: false }) as HomeTicket

describe('the forest', () => {
  it("burns a tree per 100,000 tokens, oldest ticket first; a working ticket's next trees are on fire", () => {
    const trees = assignTrees([tk('b', 250_000, '2026-10-14', true), tk('a', 120_000, '2026-10-13')], 8)
    expect(trees.map((x) => (x.ticket ? `${x.kind}:${x.ticket.id}` : x.kind))).toEqual([
      'burnt:a',
      'burnt:b',
      'burnt:b',
      'burnt:b',
      'burning:b',
      'burning:b',
      'alive',
      'alive',
    ])
  })
})
