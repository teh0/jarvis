import { describe, expect, it } from 'vitest'
import { foldShares, tokenShares } from './tokenShares'

const usage = (agents: { role: string; tokens: number }[], total: number) => ({ total, agents })

describe('tokenShares: where the tokens went, by who spent them', () => {
  it('puts the conversation and each role in one group, heaviest first, with its share', () => {
    const s = tokenShares(
      usage(
        [
          { role: 'planner', tokens: 30 },
          { role: 'reviewer', tokens: 10 },
          { role: 'planner', tokens: 20 },
        ],
        200,
      ),
      140,
    )
    expect(s.map((g) => [g.key, g.tokens, g.share])).toEqual([
      ['conversation', 140, 70],
      ['planner', 50, 25],
      ['reviewer', 10, 5],
    ])
  })

  it('reads a role from its agent type, an unknown one as an agent', () => {
    const s = tokenShares(usage([{ role: 'jarvis:implementer', tokens: 5 }, { role: 'general-purpose', tokens: 3 }], 8), 0)
    expect(s.map((g) => g.key)).toEqual(['implementer', 'agent'])
  })

  it('leaves out the conversation when it spent nothing', () => {
    expect(tokenShares(usage([{ role: 'demo', tokens: 4 }], 4), 0).map((g) => g.key)).toEqual(['demo'])
  })

  it('has nothing to say of nothing', () => {
    expect(tokenShares(usage([], 0), 0)).toEqual([])
  })
})

describe('foldShares: the first rows shown, the rest folded', () => {
  it('shows the first four and folds the rest', () => {
    expect(foldShares([1, 2, 3, 4, 5, 6, 7])).toEqual({ shown: [1, 2, 3, 4], rest: [5, 6, 7] })
  })

  it('never folds a lone row: five show whole', () => {
    expect(foldShares([1, 2, 3, 4, 5])).toEqual({ shown: [1, 2, 3, 4, 5], rest: [] })
  })
})
