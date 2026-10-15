import { describe, expect, it } from 'vitest'
import { minutesOfStage, population, seedOf, settled, sizeOf, stageOf, step } from './creature.js'

describe('the small being', () => {
  it('grows by stages, ever slower, its grid widening up to 48', () => {
    expect([0, 19, 20, 79, 80, 180].map(stageOf)).toEqual([0, 0, 1, 1, 2, 3])
    expect(minutesOfStage(3)).toBe(180)
    expect([0, 1, 9, 20].map(sizeOf)).toEqual([12, 16, 48, 48])
  })

  it('is born a blinker, which blinks by the rules of the game', () => {
    const g = seedOf(0, '2026-10-15')
    expect(population(g)).toBe(3)
    const once = step(g, 12)
    expect(population(once)).toBe(3)
    expect(once).not.toEqual(g)
    expect(step(once, 12)).toEqual(g)
    // A blinker repeats every two generations: it counts as settled, to be given life again.
    expect(settled(step(once, 12), g)).toBe(true)
  })

  it('draws the same body from the same birth, another from a rebirth', () => {
    expect(seedOf(4, 'a')).toEqual(seedOf(4, 'a'))
    expect(seedOf(4, 'a', 1)).not.toEqual(seedOf(4, 'a'))
    expect(population(seedOf(4, 'a'))).toBeGreaterThan(population(seedOf(0, 'a')))
  })

  it('lives on a grid whose edges meet: a glider crossing one comes back by the other', () => {
    const n = 12
    let g: Uint8Array = new Uint8Array(n * n)
    for (const [r, c] of [[0, 1], [1, 2], [2, 0], [2, 1], [2, 2]]) g[((r + 10) % n) * n + ((c + 10) % n)] = 1
    for (let i = 0; i < 48; i++) g = step(g, n)
    expect(population(g)).toBe(5)
  })
})
