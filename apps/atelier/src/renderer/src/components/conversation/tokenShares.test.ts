import { describe, expect, it } from 'vitest'
import { tokenShares } from './tokenShares'

const usage = (agents: { role: string; description: string; tokens: number }[], total: number) => ({ total, agents })

describe('tokenShares: where the tokens went, by who spent them', () => {
  it('puts the conversation and each role in one group, heaviest first, with its share', () => {
    const s = tokenShares(
      usage(
        [
          { role: 'planner', description: 'Planifier LAR-5', tokens: 30 },
          { role: 'reviewer', description: 'Relire LAR-5', tokens: 10 },
          { role: 'planner', description: 'Replanifier', tokens: 20 },
        ],
        200,
      ),
      140,
    )
    expect(s.groups.map((g) => [g.key, g.tokens, g.share])).toEqual([
      ['conversation', 140, 70],
      ['planner', 50, 25],
      ['reviewer', 10, 5],
    ])
  })

  it('lists a role’s runs, heaviest first; the conversation has none', () => {
    const s = tokenShares(usage([{ role: 'planner', description: 'A', tokens: 5 }, { role: 'planner', description: 'B', tokens: 9 }], 20), 6)
    expect(s.groups.find((g) => g.key === 'planner')?.runs.map((r) => r.title)).toEqual(['B', 'A'])
    expect(s.groups.find((g) => g.key === 'conversation')?.runs).toEqual([])
  })

  it('reads a role from its agent type, an unknown one as an agent', () => {
    const s = tokenShares(usage([{ role: 'jarvis:implementer', description: '', tokens: 5 }, { role: 'general-purpose', description: 'Fouille', tokens: 3 }], 8), 0)
    expect(s.groups.map((g) => g.key)).toEqual(['implementer', 'agent'])
    // A run with no title takes its role's name.
    expect(s.groups[0].runs[0].title).toBe('Implémenteur')
  })

  it('leaves out the conversation when it spent nothing', () => {
    expect(tokenShares(usage([{ role: 'demo', description: 'D', tokens: 4 }], 4), 0).groups.map((g) => g.key)).toEqual(['demo'])
  })

  it('calls out the three heaviest runs only when there are more runs than roles', () => {
    const few = tokenShares(usage([{ role: 'demo', description: 'D', tokens: 4 }, { role: 'planner', description: 'P', tokens: 2 }], 6), 0)
    expect(few.heaviest).toEqual([])
    const many = tokenShares(
      usage(
        [
          { role: 'agent', description: 'a', tokens: 1 },
          { role: 'agent', description: 'b', tokens: 7 },
          { role: 'agent', description: 'c', tokens: 3 },
          { role: 'agent', description: 'd', tokens: 5 },
        ],
        16,
      ),
      0,
    )
    expect(many.heaviest.map((r) => [r.title, r.role])).toEqual([
      ['b', 'agent'],
      ['d', 'agent'],
      ['c', 'agent'],
    ])
  })

  it('never divides by nothing', () => {
    expect(tokenShares(usage([], 0), 0)).toEqual({ groups: [], heaviest: [] })
  })
})
