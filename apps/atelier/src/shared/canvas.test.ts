import { describe, expect, it } from 'vitest'
import { boundsOf, buildCanvas, defaultSize, frameUrl, GAP, kindOf, type AssetFile } from './canvas.js'

const files: AssetFile[] = [
  { path: 'screens/home.html', mtime: 10, natural: { width: 390, height: 844 } },
  { path: 'screens/pay.html', mtime: 11 },
  { path: 'moodboard/a.jpg', mtime: 12, natural: { width: 3200, height: 1600 } },
  { path: 'notes.md', mtime: 13 },
  { path: 'tokens.json', mtime: 14, natural: { width: 1200, height: 900 } },
  { path: 'tokens.css', mtime: 15 },
  { path: 'canvas.json', mtime: 16 },
]
const manifest = (v: unknown): string => JSON.stringify(v)

describe('the design canvas', () => {
  it('draws pages, images, videos, notes and the token sheet; not stylesheets nor the manifest', () => {
    expect(['a.html', 'b.PNG', 'c.svg', 'd.mp4', 'e.md', 'tokens.json', 'tokens.css', 'canvas.json', 'x/tokens.json'].map(kindOf)).toEqual([
      'html', 'image', 'image', 'video', 'markdown', 'tokens', null, null, 'tokens',
    ])
  })

  it('sizes a frame by its own size, a huge image brought to 1600 on its long side, else by its kind', () => {
    expect(defaultSize('image', { width: 3200, height: 1600 })).toEqual({ width: 1600, height: 800 })
    expect(defaultSize('html', { width: 390, height: 844 })).toEqual({ width: 390, height: 844 })
    expect(defaultSize('html')).toEqual({ width: 1440, height: 900 })
    expect(defaultSize('tokens', { width: 1200, height: 2419 })).toEqual({ width: 1200, height: 2419 })
    expect(defaultSize('video')).toEqual({ width: 960, height: 540 })
  })

  it('without a manifest, shows every asset in one untitled section, sorted', () => {
    const c = buildCanvas(null, files)
    expect(c.declared).toBe(false)
    expect(c.sections).toHaveLength(1)
    expect(c.sections[0].title).toBe('')
    expect(c.sections[0].frames.map((f) => f.file)).toEqual(['moodboard/a.jpg', 'notes.md', 'screens/home.html', 'screens/pay.html', 'tokens.json'])
  })

  it('follows the manifest: free sections, frames in order, titles, notes, sizes, a string as a file', () => {
    const c = buildCanvas(
      manifest({ sections: [
        { title: 'Écrans', width: 390, height: 844, frames: ['screens/pay.html', { file: 'screens/home.html', title: 'Accueil', note: 'v2', width: 430 }] },
        { title: 'Système', frames: [{ file: 'tokens.json' }], color: 'ignored' },
      ], extra: true }),
      files,
    )
    expect(c.declared).toBe(true)
    expect(c.sections.map((s) => s.title)).toEqual(['Écrans', 'Système'])
    const [pay, home] = c.sections[0].frames
    expect([pay.file, pay.width, pay.height, pay.title]).toEqual(['screens/pay.html', 390, 844, 'pay.html'])
    expect([home.title, home.note, home.width, home.height]).toEqual(['Accueil', 'v2', 430, 844])
    expect(c.sections[1].frames[0].kind).toBe('tokens')
  })

  it('shows a file the manifest names but the folder lacks as missing', () => {
    const c = buildCanvas(manifest({ sections: [{ title: 'A', frames: ['gone.html'] }] }), files)
    expect(c.sections[0].frames[0]).toMatchObject({ file: 'gone.html', missing: true, stamp: 'missing' })
  })

  it('skips, and says why, a frame without a file, one outside the folder, one of a kind it cannot draw', () => {
    const c = buildCanvas(manifest({ sections: [{ title: 'A', frames: [{ title: 'x' }, '../secret.html', '/etc/a.png', 'tokens.css', 'notes.md'] }] }), files)
    expect(c.sections[0].frames.map((f) => f.file)).toEqual(['notes.md'])
    expect(c.problems).toHaveLength(4)
  })

  it('says a manifest that does not read, and shows the folder meanwhile', () => {
    for (const bad of ['{ nope', '[]', '{"sections": 3}']) {
      const c = buildCanvas(bad, files)
      expect(c.error).toMatch(/JSON|sections/)
      expect(c.declared).toBe(false)
      expect(c.sections[0].frames.length).toBe(5)
    }
  })

  it('lays sections out as bands, frames in a row that wraps, tops aligned', () => {
    const phones = Array.from({ length: 12 }, (_, i) => `p${i}.html`)
    const c = buildCanvas(manifest({ sections: [{ title: 'A', width: 390, height: 844, frames: phones }, { title: 'B', frames: ['moodboard/a.jpg'] }] }), [])
    const [a, b] = c.sections
    expect(a.frames[0]).toMatchObject({ x: 0, y: GAP.title })
    expect(a.frames[1].x).toBe(390 + GAP.frame)
    const perRow = a.frames.filter((f) => f.y === GAP.title).length
    expect(perRow * 390 + (perRow - 1) * GAP.frame).toBeLessThanOrEqual(GAP.row_width)
    expect(a.frames[perRow]).toMatchObject({ x: 0, y: GAP.title + 844 + GAP.row })
    expect(b.y).toBe(a.y + a.height + GAP.section)
  })

  it('stands a frame or a section where its x/y say, from its section or the origin', () => {
    const c = buildCanvas(manifest({ sections: [{ title: 'A', x: 5000, y: 100, frames: [{ file: 'a.html', x: 10, y: 20 }, 'b.html'] }] }), [])
    const [free, flowing] = c.sections[0].frames
    expect([free.x, free.y]).toEqual([5010, 100 + GAP.title + 20])
    expect([flowing.x, flowing.y]).toEqual([5000, 100 + GAP.title])
  })

  it('stamps a page with what it reads beside it, an image with itself', () => {
    const c = buildCanvas(null, files, 99)
    const by = Object.fromEntries(c.sections[0].frames.map((f) => [f.file, f.stamp]))
    expect(by['screens/home.html']).toBe('10-99')
    expect(by['moodboard/a.jpg']).toBe('12')
  })

  it('bounds everything drawn, and gives each frame its address', () => {
    const c = buildCanvas(null, files)
    expect(boundsOf(c.sections)).toMatchObject({ x: 0, y: 0 })
    expect(boundsOf([])).toBeNull()
    expect(frameUrl('app', { file: 'screens/a b.html', kind: 'html', stamp: '3' })).toBe('atelier://design/app/screens/a%20b.html?v=3')
    expect(frameUrl('app', { file: 'tokens.json', kind: 'tokens', stamp: '3' })).toBe('atelier://design-sheet/app/tokens.json?v=3')
    expect(frameUrl('app', { file: 'directions/tide/tokens.json', kind: 'tokens', stamp: '3' })).toBe('atelier://design-sheet/app/directions/tide/tokens.json?v=3')
  })
})
