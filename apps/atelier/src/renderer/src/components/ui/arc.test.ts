import { describe, expect, it } from 'vitest'
import { cellAngles, litCells, pointAt, zoneAt, type Zone } from './arc'

const close = (a: number, b: number): void => expect(Math.abs(a - b)).toBeLessThan(1e-6)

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

describe('cellAngles: the cells spread along the sweep', () => {
  it('puts the first at the start, the last at the end, evenly between', () => {
    expect(cellAngles(5)).toEqual([-120, -60, 0, 60, 120])
  })

  it('centres a lone cell', () => {
    expect(cellAngles(1)).toEqual([0])
  })
})

describe('litCells: how many cells a value lights', () => {
  it('rounds the share of the cells', () => {
    expect(litCells(50, 24)).toBe(12)
    expect(litCells(88, 24)).toBe(21)
    expect(litCells(100, 24)).toBe(24)
  })

  it('lights one cell for anything used, none for nothing, all for an overflow', () => {
    expect(litCells(0.4, 24)).toBe(1)
    expect(litCells(0, 24)).toBe(0)
    expect(litCells(130, 24)).toBe(24)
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
