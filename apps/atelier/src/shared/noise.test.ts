import { describe, expect, it } from 'vitest'
import { fbm, valueNoise } from './noise.js'

describe('seeded noise', () => {
  it('the same seed gives the same land; another seed, another', () => {
    expect(fbm(3.3, 7.1, 42)).toBe(fbm(3.3, 7.1, 42))
    expect(fbm(3.3, 7.1, 42)).not.toBe(fbm(3.3, 7.1, 43))
  })
  it('stays in [0, 1) and is continuous', () => {
    for (let i = 0; i < 200; i++) {
      const v = valueNoise(i * 0.37, i * 0.11, 7)
      expect(v).toBeGreaterThanOrEqual(0)
      expect(v).toBeLessThan(1)
    }
    expect(Math.abs(valueNoise(2.5, 2.5, 1) - valueNoise(2.501, 2.5, 1))).toBeLessThan(0.01)
  })
})
