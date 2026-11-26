import { describe, expect, it } from 'vitest'
import { PERIOD, nextBlink } from './blink'

describe('nextBlink', () => {
  it('each face blinks once every six seconds, over the last 6 % of its period, at its own moment', () => {
    // No shift: the eyes close from 5.64 s into each period.
    expect(nextBlink(0, 0)).toBe(5640)
    expect(nextBlink(5640, 0)).toBe(5640)
    expect(nextBlink(5641, 0)).toBe(5640 + PERIOD)
    // Shifted by 1.2 s, it blinks 1.2 s earlier in the period.
    expect(nextBlink(0, 1200)).toBe(4440)
    // Always ahead, never more than a period away.
    for (const [now, shift] of [[123, 5900], [99_999, 300], [7, 0]]) {
      const at = nextBlink(now, shift)
      expect(at).toBeGreaterThanOrEqual(now)
      expect(at - now).toBeLessThan(PERIOD)
    }
  })
})
