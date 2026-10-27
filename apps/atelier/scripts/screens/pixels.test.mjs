import { describe, expect, it } from 'vitest'
import { decodePng, encodePng } from './png.mjs'
import { diffImages, formatReport } from './pixels.mjs'

const image = (width, height, fill = [10, 20, 30, 255]) => {
  const data = new Uint8Array(width * height * 4)
  for (let i = 0; i < width * height; i++) data.set(fill, i * 4)
  return { width, height, data }
}

describe('png', () => {
  it('reads back what it writes, pixel for pixel', () => {
    const img = image(3, 2)
    img.data.set([255, 0, 0, 255], 4)
    const back = decodePng(encodePng(img))
    expect(back.width).toBe(3)
    expect(back.height).toBe(2)
    expect([...back.data]).toEqual([...img.data])
  })
})

describe('the difference between two shots', () => {
  it('counts no pixel when nothing changed', () => {
    expect(diffImages(image(4, 4), image(4, 4)).changed).toBe(0)
  })

  it('counts each changed pixel and frames them', () => {
    const after = image(4, 4)
    after.data.set([11, 20, 30, 255], (1 * 4 + 2) * 4)
    after.data.set([10, 20, 30, 0], (2 * 4 + 1) * 4)
    after.data.set([10, 20, 30, 0], (3 * 4 + 0) * 4)
    const d = diffImages(image(4, 4), after)
    expect(d.changed).toBe(3)
    expect(d.box).toEqual({ x: 0, y: 1, width: 3, height: 3 })
  })

  it('leaves out a lone changed pixel, which no change to the interface makes', () => {
    const after = image(5, 5)
    after.data.set([200, 20, 30, 255], (2 * 5 + 2) * 4)
    const d = diffImages(image(5, 5), after)
    expect(d.changed).toBe(0)
    expect(d.ignored).toBe(1)
  })

  it('paints the changed pixels red over a dimmed copy of the new shot', () => {
    const after = image(3, 1)
    after.data.set([200, 200, 200, 255], 4)
    after.data.set([200, 200, 200, 255], 8)
    const d = diffImages(image(3, 1), after)
    expect([...d.image.data.slice(4, 8)]).toEqual([255, 0, 64, 255])
    expect(d.image.data[0]).toBeLessThan(10)
  })

  it('leaves out, but counts apart, the pixels that moved within the tolerance', () => {
    const after = image(4, 1)
    after.data.set([13, 20, 30, 255], 0)
    after.data.set([13, 20, 30, 255], 4)
    after.data.set([60, 20, 30, 255], 8)
    after.data.set([60, 20, 30, 255], 12)
    const d = diffImages(image(4, 1), after, { tolerance: 3 })
    expect(d.changed).toBe(2)
    expect(d.ignored).toBe(2)
    expect(diffImages(image(4, 1), after).changed).toBe(4)
  })

  it('says the size changed rather than comparing two different frames', () => {
    const d = diffImages(image(4, 4), image(5, 4))
    expect(d.sizeChanged).toBe(true)
    expect(d.changed).toBe(20)
  })
})

describe('the report', () => {
  it('names the changed screens with their pixel count, and says when all is identical', () => {
    expect(formatReport([{ name: 'home', changed: 0 }, { name: 'settings', changed: 0 }])).toBe('2 screens, 0 changed pixel.')
    expect(formatReport([{ name: 'home', changed: 0, ignored: 3 }])).toBe('1 screens, 0 changed pixel (3 px of noise left out).')
    const text = formatReport([
      { name: 'home', changed: 0 },
      { name: 'settings', changed: 1234, box: { x: 10, y: 20, width: 30, height: 40 }, diff: '/tmp/settings.diff.png' },
      { name: 'menu', missing: true },
    ])
    expect(text).toContain('settings  1234 px changed in 30×40 at 10,20  /tmp/settings.diff.png')
    expect(text).toContain('menu  no reference')
    expect(text).toContain('2 of 3 screens changed')
  })
})
