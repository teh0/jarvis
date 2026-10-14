import { describe, expect, it } from 'vitest'
import { sunPosition } from './sun.js'

describe('where the sun is', () => {
  it('high and south at a Paris summer noon, below the horizon at midnight', () => {
    const noon = sunPosition(new Date('2026-06-21T11:50:00Z'), 48.86, 2.35)
    expect(noon.elevation).toBeGreaterThan(62)
    expect(noon.elevation).toBeLessThan(66)
    expect(Math.abs(noon.azimuth - 180)).toBeLessThan(8)
    expect(sunPosition(new Date('2026-06-21T23:50:00Z'), 48.86, 2.35).elevation).toBeLessThan(-15)
  })
  it('in the east in the morning, near the horizon at an October sunrise', () => {
    const morning = sunPosition(new Date('2026-10-14T06:15:00Z'), 48.86, 2.35)
    expect(Math.abs(morning.elevation)).toBeLessThan(4)
    expect(morning.azimuth).toBeGreaterThan(95)
    expect(morning.azimuth).toBeLessThan(115)
  })
})
