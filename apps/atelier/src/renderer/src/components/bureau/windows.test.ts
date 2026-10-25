import { describe, expect, it } from 'vitest'
import { BOOK_SIZE, MIN_H, MIN_W, SNAP, TITLE, clampPlace, cycled, frameOf, recallPlace, releasedPlace, rememberPlace, snapFor, type PlaceBook } from './windows'

const area = { w: 1200, h: 800 }

describe('rule 1: a place is kept in the work area', () => {
  it('leaves a place that fits alone', () => {
    expect(clampPlace({ x: 100, y: 50, w: 600, h: 400 }, area)).toEqual({ x: 100, y: 50, w: 600, h: 400 })
  })
  it('brings a window back inside: never off the right or the bottom, never above or left of the corner', () => {
    expect(clampPlace({ x: 900, y: 700, w: 600, h: 400 }, area)).toEqual({ x: 600, y: 400, w: 600, h: 400 })
    expect(clampPlace({ x: -40, y: -20, w: 600, h: 400 }, area)).toEqual({ x: 0, y: 0, w: 600, h: 400 })
  })
  it('keeps the minimum size, and never more than the area', () => {
    expect(clampPlace({ x: 0, y: 0, w: 10, h: 10 }, area)).toEqual({ x: 0, y: 0, w: MIN_W, h: MIN_H })
    expect(clampPlace({ x: 0, y: 0, w: 5000, h: 5000 }, area)).toEqual({ x: 0, y: 0, w: 1200, h: 800 })
  })
  it('changes nothing while the area is not measured', () => {
    expect(clampPlace({ x: -5, y: -5, w: 10, h: 10 }, { w: 0, h: 0 })).toEqual({ x: -5, y: -5, w: 10, h: 10 })
  })
})

describe('rule 2: where a snapped window is drawn', () => {
  const place = { x: 100, y: 100, w: 500, h: 300 }
  it('cuts the whole, the halves and the quarters out of the area, the taskbar never covered', () => {
    expect(frameOf({ mode: 'max', place }, area)).toEqual({ x: 0, y: 0, w: 1200, h: 800 })
    expect(frameOf({ mode: 'left', place }, area)).toEqual({ x: 0, y: 0, w: 600, h: 800 })
    expect(frameOf({ mode: 'right', place }, area)).toEqual({ x: 600, y: 0, w: 600, h: 800 })
    expect(frameOf({ mode: 'top-left', place }, area)).toEqual({ x: 0, y: 0, w: 600, h: 400 })
    expect(frameOf({ mode: 'top-right', place }, area)).toEqual({ x: 600, y: 0, w: 600, h: 400 })
    expect(frameOf({ mode: 'bottom-left', place }, area)).toEqual({ x: 0, y: 400, w: 600, h: 400 })
    expect(frameOf({ mode: 'bottom-right', place }, area)).toEqual({ x: 600, y: 400, w: 600, h: 400 })
  })
  it('gives an odd area to the two halves without a gap or an overlap', () => {
    const odd = { w: 1201, h: 801 }
    const l = frameOf({ mode: 'top-left', place }, odd)
    const r = frameOf({ mode: 'bottom-right', place }, odd)
    expect(l.w + r.w).toBe(1201)
    expect(l.h + r.h).toBe(801)
    expect(r.x).toBe(l.w)
    expect(r.y).toBe(l.h)
  })
  it('draws a normal window at its own place, kept inside', () => {
    expect(frameOf({ mode: 'normal', place }, area)).toEqual(place)
    expect(frameOf({ mode: 'normal', place: { ...place, x: 1100 } }, area)).toEqual({ ...place, x: 700 })
  })
  it('lets a snapped window go under the pointer, at its own size, inside the area', () => {
    expect(releasedPlace(place, { x: 600, y: 10 }, area)).toEqual({ x: 350, y: 0, w: 500, h: 300 })
    expect(releasedPlace(place, { x: 600, y: 300 }, area)).toEqual({ x: 350, y: 300 - TITLE / 2, w: 500, h: 300 })
    expect(releasedPlace(place, { x: 1190, y: 790 }, area)).toEqual({ x: 700, y: 500, w: 500, h: 300 })
  })
})

describe('rule 3: the snap the pointer decides', () => {
  it('snaps nothing in the middle, nor along the bottom edge alone', () => {
    expect(snapFor({ x: 600, y: 400 }, area)).toBeNull()
    expect(snapFor({ x: 600, y: 800 - SNAP }, area)).toBeNull()
    expect(snapFor({ x: 600, y: 900 }, area)).toBeNull()
  })
  it('takes the whole along the top, a half along a side', () => {
    expect(snapFor({ x: 600, y: SNAP }, area)).toBe('max')
    expect(snapFor({ x: 600, y: -30 }, area)).toBe('max')
    expect(snapFor({ x: SNAP, y: 400 }, area)).toBe('left')
    expect(snapFor({ x: 1200 - SNAP, y: 400 }, area)).toBe('right')
    expect(snapFor({ x: 1250, y: 400 }, area)).toBe('right')
  })
  it('stops one pixel past the zone', () => {
    expect(snapFor({ x: 600, y: SNAP + 1 }, area)).toBeNull()
    expect(snapFor({ x: SNAP + 1, y: 400 }, area)).toBeNull()
    expect(snapFor({ x: 1200 - SNAP - 1, y: 400 }, area)).toBeNull()
  })
  it('takes a quarter where a side meets the top or the bottom', () => {
    expect(snapFor({ x: 0, y: 0 }, area)).toBe('top-left')
    expect(snapFor({ x: 1200, y: SNAP }, area)).toBe('top-right')
    expect(snapFor({ x: SNAP, y: 800 }, area)).toBe('bottom-left')
    expect(snapFor({ x: 1200, y: 800 - SNAP }, area)).toBe('bottom-right')
  })
  it('snaps nothing while the area is not measured', () => {
    expect(snapFor({ x: 0, y: 0 }, { w: 0, h: 0 })).toBeNull()
  })
})

describe('rule 4: the book of places', () => {
  const place = { x: 40, y: 30, w: 700, h: 500 }
  it('writes a window in as the newest entry, once', () => {
    let book: PlaceBook = {}
    book = rememberPlace(book, 'a', { place, mode: 'normal' })
    book = rememberPlace(book, 'b', { place, mode: 'left' })
    book = rememberPlace(book, 'a', { place: { ...place, x: 50 }, mode: 'max' })
    expect(Object.keys(book)).toEqual(['b', 'a'])
    expect(book.a).toEqual({ place: { ...place, x: 50 }, mode: 'max' })
  })
  it('lets the oldest go beyond its size', () => {
    let book: PlaceBook = {}
    for (let i = 0; i < BOOK_SIZE + 3; i++) book = rememberPlace(book, `w${i}`, { place, mode: 'normal' })
    expect(Object.keys(book)).toHaveLength(BOOK_SIZE)
    expect(book.w0).toBeUndefined()
    expect(book.w2).toBeUndefined()
    expect(book.w3).toBeDefined()
    expect(book[`w${BOOK_SIZE + 2}`]).toBeDefined()
  })
  it('reopens a window where it was left, its snap included, kept in the current area', () => {
    const book = rememberPlace({}, 'a', { place: { x: 900, y: 600, w: 700, h: 500 }, mode: 'right' })
    expect(recallPlace(book, 'a', { x: 0, y: 0, w: 300, h: 300 }, area)).toEqual({ place: { x: 500, y: 300, w: 700, h: 500 }, mode: 'right' })
  })
  it('gives a window never seen the place it is offered, at rest, kept in the area', () => {
    expect(recallPlace({}, 'new', { x: 1000, y: 0, w: 400, h: 300 }, area)).toEqual({ place: { x: 800, y: 0, w: 400, h: 300 }, mode: 'normal' })
  })
  it('ignores a broken entry', () => {
    const book = { a: { place: { x: 'no' }, mode: 'sideways' } } as unknown as PlaceBook
    expect(recallPlace(book, 'a', place, area)).toEqual({ place, mode: 'normal' })
    const half = { b: { place, mode: 'sideways' } } as unknown as PlaceBook
    expect(recallPlace(half, 'b', { x: 0, y: 0, w: 300, h: 300 }, area)).toEqual({ place, mode: 'normal' })
  })
})

describe('rule 5: the keyboard goes round the stack', () => {
  it('brings the next window to the front and sends the front one to the back, round and round', () => {
    expect(cycled(['a', 'b', 'c'])).toEqual(['b', 'c', 'a'])
    expect(cycled(cycled(cycled(['a', 'b', 'c'])))).toEqual(['a', 'b', 'c'])
  })
  it('brings the back one up, backwards', () => {
    expect(cycled(['a', 'b', 'c'], true)).toEqual(['c', 'a', 'b'])
    expect(cycled(cycled(['a', 'b', 'c']), true)).toEqual(['a', 'b', 'c'])
  })
  it('leaves one window, or none, alone', () => {
    expect(cycled(['a'])).toEqual(['a'])
    expect(cycled([])).toEqual([])
  })
})
