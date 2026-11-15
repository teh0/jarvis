import { describe, expect, it } from 'vitest'
import { fitTo, LIVE_MAX, pickLive, seen, wheelZoom, zoomAt, ZOOM } from './camera'

describe("the design canvas's camera", () => {
  it('zooms around the pointer: the world point under it stays under it', () => {
    const c = { x: 100, y: 50, z: 1 }
    const next = zoomAt(c, 2, 300, 200)
    const before = { x: (300 - c.x) / c.z, y: (200 - c.y) / c.z }
    const after = { x: (300 - next.x) / next.z, y: (200 - next.y) / next.z }
    expect(after).toEqual(before)
    expect(next.z).toBe(2)
  })

  it('keeps the zoom within its bounds', () => {
    expect(zoomAt({ x: 0, y: 0, z: 1 }, 1000, 0, 0).z).toBe(ZOOM.max)
    expect(zoomAt({ x: 0, y: 0, z: 1 }, 0.0001, 0, 0).z).toBe(ZOOM.min)
  })

  it('fits a box whole and centred, never closer than asked', () => {
    const c = fitTo({ x: 1000, y: 0, width: 2000, height: 1000 }, { width: 1100, height: 700 }, 50)
    expect(c.z).toBe(0.5)
    const area = seen(c, { width: 1100, height: 700 })
    expect(area.x + area.width / 2).toBe(2000)
    expect(area.y + area.height / 2).toBe(500)
    expect(fitTo({ x: 0, y: 0, width: 10, height: 10 }, { width: 1000, height: 1000 }, 0, 1).z).toBe(1)
  })

  it('draws live only the pages looked at closely, the most seen first, and the selected one in view', () => {
    const view = { width: 1000, height: 800 }
    const frames = Array.from({ length: 8 }, (_, i) => ({ id: `f${i}`, x: i * 450, y: 0, width: 390, height: 844 }))
    expect(pickLive(frames, { x: 0, y: 0, z: 0.1 }, view, null)).toEqual([])
    expect(pickLive(frames, { x: 0, y: 0, z: 0.1 }, view, 'f2')).toEqual(['f2'])
    const close = pickLive(frames, { x: 0, y: 0, z: 1 }, view, null)
    expect(close[0]).toBe('f0')
    expect(close.length).toBeLessThanOrEqual(LIVE_MAX)
    expect(close).not.toContain('f5')
    expect(pickLive(frames, { x: 0, y: 0, z: 1 }, view, 'f7')).not.toContain('f7')
  })

  it('turns a pinch and a mouse notch into even zoom steps', () => {
    expect(wheelZoom(-10)).toBeGreaterThan(1)
    expect(wheelZoom(10)).toBeLessThan(1)
    expect(wheelZoom(1000)).toBe(wheelZoom(60))
  })
})
