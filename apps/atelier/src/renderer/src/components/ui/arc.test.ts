import { describe, expect, it } from 'vitest'
import { angleOf, arcPath, pointAt, slices, ticksOf, zoneAt, type Zone } from './arc'

const close = (a: number, b: number): void => expect(Math.abs(a - b)).toBeLessThan(1e-6)

describe('angleOf: a share of the dial as an angle, 0° straight up, clockwise', () => {
  it('spreads 0–100 over 240°, centred on the top', () => {
    expect(angleOf(0)).toBe(-120)
    expect(angleOf(50)).toBe(0)
    expect(angleOf(100)).toBe(120)
  })

  it('clamps what overflows the dial', () => {
    expect(angleOf(-8)).toBe(-120)
    expect(angleOf(140)).toBe(120)
  })

  it('takes another sweep', () => {
    expect(angleOf(100, 180)).toBe(90)
  })
})

describe('pointAt: a point on a circle at an angle', () => {
  it('goes up at 0°, right at 90°, down at 180°', () => {
    const up = pointAt(50, 50, 10, 0)
    close(up.x, 50)
    close(up.y, 40)
    const right = pointAt(50, 50, 10, 90)
    close(right.x, 60)
    close(right.y, 50)
    const down = pointAt(50, 50, 10, 180)
    close(down.x, 50)
    close(down.y, 60)
  })
})

describe('arcPath: an arc drawn clockwise from one angle to another', () => {
  it('starts and ends on the circle, its small arc under 180°', () => {
    expect(arcPath(50, 50, 10, 0, 90)).toBe('M 50 40 A 10 10 0 0 1 60 50')
  })

  it('sets the large-arc flag past 180°', () => {
    expect(arcPath(50, 50, 10, -120, 120)).toMatch(/A 10 10 0 1 1 /)
  })
})

describe('ticksOf: the dial’s marks', () => {
  it('gives a major mark every step and a minor one between', () => {
    const ticks = ticksOf(10)
    expect(ticks.filter((x) => x.major).map((x) => x.value)).toEqual([0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100])
    expect(ticks.filter((x) => !x.major).map((x) => x.value)).toEqual([5, 15, 25, 35, 45, 55, 65, 75, 85, 95])
  })

  it('leaves the minor marks out when asked', () => {
    expect(ticksOf(25, false).map((x) => x.value)).toEqual([0, 25, 50, 75, 100])
  })
})

describe('zoneAt: which zone of the dial a value falls in', () => {
  const zones: Zone[] = [
    { to: 80, tone: 'calm' },
    { to: 95, tone: 'warning' },
    { to: 100, tone: 'danger' },
  ]

  it('keeps a zone up to its bound, included', () => {
    expect(zoneAt(0, zones)).toBe('calm')
    expect(zoneAt(80, zones)).toBe('calm')
    expect(zoneAt(80.5, zones)).toBe('warning')
    expect(zoneAt(95, zones)).toBe('warning')
    expect(zoneAt(96, zones)).toBe('danger')
  })

  it('puts an overflow in the last zone', () => {
    expect(zoneAt(130, zones)).toBe('danger')
  })
})

describe('slices: shares of a ring, clockwise from the top', () => {
  it('splits 360° by weight, a gap between two slices', () => {
    const s = slices([3, 1], 2)
    expect(s).toHaveLength(2)
    close(s[0].from, 1)
    close(s[0].to, 269)
    close(s[1].from, 271)
    close(s[1].to, 359)
  })

  it('draws one slice whole, without a gap', () => {
    expect(slices([0, 5, 0], 2)).toEqual([
      { index: 0, from: 0, to: 0 },
      { index: 1, from: 0, to: 360 },
      { index: 2, from: 0, to: 0 },
    ])
  })

  it('never lets a tiny share vanish under its gaps', () => {
    const s = slices([1000, 1], 2)
    expect(s[1].to - s[1].from).toBeGreaterThan(0)
  })

  it('draws nothing for nothing', () => {
    expect(slices([0, 0], 2).every((x) => x.to === x.from)).toBe(true)
  })
})
