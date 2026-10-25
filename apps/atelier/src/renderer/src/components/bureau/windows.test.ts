import { describe, expect, it } from 'vitest'
import { frameOf, keyMode, snapAt, type Mode } from './windows'

const area = { w: 1000, h: 800 }

describe('frameOf (the window model, Windows 10\'s)', () => {
  it('gives the whole area, a half or a quarter by mode, and the window\'s own place kept inside otherwise', () => {
    const place = { x: 900, y: 700, w: 400, h: 300 }
    expect(frameOf({ mode: 'max', place }, area)).toEqual({ x: 0, y: 0, w: 1000, h: 800 })
    expect(frameOf({ mode: 'left', place }, area)).toEqual({ x: 0, y: 0, w: 500, h: 800 })
    expect(frameOf({ mode: 'right', place }, area)).toEqual({ x: 500, y: 0, w: 500, h: 800 })
    expect(frameOf({ mode: 'tl', place }, area)).toEqual({ x: 0, y: 0, w: 500, h: 400 })
    expect(frameOf({ mode: 'br', place }, area)).toEqual({ x: 500, y: 400, w: 500, h: 400 })
    // Its own place is brought back whole into the area, never under the taskbar nor off screen.
    expect(frameOf({ mode: 'normal', place }, area)).toEqual({ x: 600, y: 500, w: 400, h: 300 })
  })
  it('the halves and quarters tile the area exactly, whatever its parity', () => {
    const odd = { w: 1001, h: 801 }
    const l = frameOf({ mode: 'left', place: { x: 0, y: 0, w: 0, h: 0 } }, odd)
    const r = frameOf({ mode: 'right', place: { x: 0, y: 0, w: 0, h: 0 } }, odd)
    expect(l.w + r.w).toBe(1001)
    const tl = frameOf({ mode: 'tl', place: { x: 0, y: 0, w: 0, h: 0 } }, odd)
    const bl = frameOf({ mode: 'bl', place: { x: 0, y: 0, w: 0, h: 0 } }, odd)
    expect(tl.h + bl.h).toBe(801)
  })
})

describe('snapAt (a window dropped against an edge or a corner)', () => {
  it('a corner gives its quarter, the top the whole area, a side its half, the middle nothing', () => {
    expect(snapAt(2, 2, area)).toBe('tl')
    expect(snapAt(999, 3, area)).toBe('tr')
    expect(snapAt(0, 799, area)).toBe('bl')
    expect(snapAt(1000, 800, area)).toBe('br')
    expect(snapAt(500, 0, area)).toBe('max')
    expect(snapAt(0, 400, area)).toBe('left')
    expect(snapAt(1000, 400, area)).toBe('right')
    expect(snapAt(500, 400, area)).toBeNull()
    // The bottom edge alone does nothing: the taskbar is there.
    expect(snapAt(500, 800, area)).toBeNull()
  })
})

describe('keyMode (⌘ and the arrows, as Win and the arrows)', () => {
  it('walks its own place, the whole area, the halves and the quarters, and comes back', () => {
    const walk = (from: Mode, keys: Parameters<typeof keyMode>[1][]): (Mode | 'min' | null)[] => {
      let m: Mode = from
      return keys.map((k) => {
        const r = keyMode(m, k)
        if (r && r !== 'min') m = r
        return r
      })
    }
    expect(walk('normal', ['ArrowUp', 'ArrowDown'])).toEqual(['max', 'normal'])
    expect(walk('normal', ['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowDown'])).toEqual(['left', 'tl', 'tr', 'right', 'br'])
    expect(walk('normal', ['ArrowRight', 'ArrowLeft'])).toEqual(['right', 'normal'])
    expect(keyMode('normal', 'ArrowDown')).toBe('min')
    expect(keyMode('bl', 'ArrowDown')).toBe('min')
    expect(keyMode('max', 'ArrowUp')).toBeNull()
  })
})
