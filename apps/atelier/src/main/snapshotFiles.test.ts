import { describe, expect, it } from 'vitest'
import { pictureName, PICTURE, replaced, stale } from './snapshotFiles.js'

describe("the design canvas's pictures on disk", () => {
  it('names a picture by its frame, then by its size and stamp', () => {
    const a = pictureName('atelier://design/app/a.html?v=1', 390, 844, '1')
    const b = pictureName('atelier://design/app/a.html?v=2', 390, 844, '2')
    expect(a).toMatch(PICTURE)
    expect(a.slice(0, 16)).toBe(b.slice(0, 16))
    expect(a).not.toBe(b)
    expect(pictureName('atelier://design/app/b.html', 390, 844, '1').slice(0, 16)).not.toBe(a.slice(0, 16))
  })

  it("replaces a frame's older pictures, never another frame's", () => {
    const old = pictureName('atelier://design/app/a.html', 390, 844, '1')
    const other = pictureName('atelier://design/app/b.html', 390, 844, '1')
    const made = pictureName('atelier://design/app/a.html', 390, 844, '2')
    expect(replaced([old, other, made, 'notes.txt'], made)).toEqual([old])
  })

  it('prunes at start a picture of the old naming and one untouched for a month', () => {
    const now = Date.parse('2026-11-15')
    const fresh = pictureName('x', 1, 1, '1')
    const old = pictureName('y', 1, 1, '1')
    expect(stale([{ name: fresh, mtime: now - 86_400_000 }, { name: old, mtime: now - 40 * 86_400_000 }, { name: '0123456789abcdef01234567.jpg', mtime: now }, { name: 'x.txt', mtime: 0 }], now)).toEqual([old, '0123456789abcdef01234567.jpg'])
  })
})
