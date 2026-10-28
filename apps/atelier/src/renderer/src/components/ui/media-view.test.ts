import { describe, expect, it } from 'vitest'
import { MAX_SCALE, fitted, held, zoomedTo } from './media-view'

const stage = { w: 1000, h: 800 }

describe('fitted', () => {
  it('shrinks a wide media to the stage on its widest axis, centred on the other', () => {
    expect(fitted({ w: 2000, h: 1000 }, stage)).toEqual({ s: 0.5, x: 0, y: 150 })
  })
  it('shrinks a tall media to the stage on its height', () => {
    expect(fitted({ w: 400, h: 1600 }, stage)).toEqual({ s: 0.5, x: 400, y: 0 })
  })
  it('never grows a small media past its own size', () => {
    expect(fitted({ w: 200, h: 100 }, stage)).toEqual({ s: 1, x: 400, y: 350 })
  })
})

describe('held', () => {
  const media = { w: 2000, h: 1000 }
  it('leaves no gap on an axis where the media is larger than the stage', () => {
    expect(held({ s: 1, x: 300, y: -900 }, media, stage)).toEqual({ s: 1, x: 0, y: -200 })
  })
  it('centres it on an axis where it is smaller', () => {
    expect(held({ s: 0.6, x: -100, y: -50 }, media, stage)).toEqual({ s: 0.6, x: -100, y: 100 })
  })
})

describe('zoomedTo', () => {
  const media = { w: 2000, h: 1000 }
  const fit = fitted(media, stage)
  it('keeps the point under the pointer where it is', () => {
    // The pointer on the media's pixel (400, 300): at 0.5 it is at (200, 300) on the stage; at 1, still there.
    expect(zoomedTo(fit, 1, { x: 200, y: 300 }, media, stage)).toEqual({ s: 1, x: -200, y: 0 })
  })
  it('comes back to fitted below the fitted scale, and stops at the farthest zoom', () => {
    expect(zoomedTo(fit, 0.2, { x: 500, y: 400 }, media, stage)).toBeNull()
    expect(zoomedTo(fit, 100, { x: 500, y: 400 }, media, stage)?.s).toBe(MAX_SCALE)
  })
})
