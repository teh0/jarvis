import { describe, expect, it } from 'vitest'
import { boundsOf, buildCanvas, defaultSize, frameUrl, galleryKindOf, kindOf, readManifest, type AssetFile, type CanvasScope } from './canvas.js'
import { parseGalleryList } from './designGallery.js'
import { GAP } from './canvasLayout.js'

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

  it('without a manifest, shows the assets one section per folder, the root first and untitled, each sorted', () => {
    const c = buildCanvas(null, files)
    expect(c.declared).toBe(false)
    expect(c.sections.map((s) => [s.title, s.frames.map((f) => f.file)])).toEqual([
      ['', ['notes.md', 'tokens.json']],
      ['moodboard', ['moodboard/a.jpg']],
      ['screens', ['screens/home.html', 'screens/pay.html']],
    ])
  })

  it('draws a scope alone: the manifest sections that are its own, then its files no section names, by folder', () => {
    const screens = { id: 'screens', owns: (f: string) => f.startsWith('screens/'), folder: () => '' }
    expect(buildCanvas(null, files, 0, 1.6, screens).sections.map((s) => s.frames.map((f) => f.file))).toEqual([['screens/home.html', 'screens/pay.html']])
    const m = manifest({ sections: [
      { title: 'Mood', frames: ['moodboard/a.jpg'] },
      { title: 'Flow', frames: ['screens/pay.html'] },
      { title: 'Named', deliverable: 'screens', frames: ['notes.md'] },
    ] })
    expect(buildCanvas(m, files, 0, 1.6, screens).sections.map((s) => [s.title, s.frames.map((f) => f.file)])).toEqual([
      ['Flow', ['screens/pay.html']],
      ['Named', ['notes.md']],
      ['', ['screens/home.html']],
    ])
    // No section of its own: its files, by folder.
    const mood = { id: 'moodboard', owns: (f: string) => f.startsWith('moodboard/'), folder: () => 'world' }
    expect(buildCanvas(manifest({ sections: [{ title: 'Flow', frames: ['screens/pay.html'] }] }), files, 0, 1.6, mood).sections.map((s) => s.title)).toEqual(['world'])
  })

  it('reads the deliverables a manifest declares skipped, with or without sections', () => {
    expect(readManifest(manifest({ deliverables: { logo: { status: 'skipped', why: 'an existing brand' }, persona: { status: 'done' } } }))).toEqual({
      sections: [],
      skipped: { logo: { why: 'an existing brand' } },
      gallery: null,
    })
  })

  it("draws the design system and the screens from the app's list: a section per component or screen, a phone-sized frame per entry", () => {
    const gallery = { platform: 'ios', build: 'flutter build ios --simulator --debug -t lib/main_gallery.dart', app: 'build/ios/iphonesimulator/Runner.app', bundle: 'com.example.coche' }
    const scope = (dir: string): CanvasScope => ({ id: dir, owns: (f) => f.startsWith(`${dir}/`), folder: (f) => f.split('/').slice(1, -1).join('/') })
    const old = { title: '1.0', deliverable: 'screens', frames: [{ file: 'screens/captures/old.png', entry: 'screens/1-0-aujourdhui/vide' }] }
    const shot: AssetFile[] = [
      { path: 'screens/captures/1-0-aujourdhui-vide.png', mtime: 1 },
      { path: 'screens/captures/gone-state.png', mtime: 2 },
      { path: 'system/components.md', mtime: 3 },
    ]
    const list = parseGalleryList(JSON.stringify([
      { id: 'components/task-row/a-faire', title: 'À faire' },
      { id: 'screens/1-0-aujourdhui/vide', title: 'Vide' },
      { id: 'screens/1-0-aujourdhui/normal', title: 'Normal' },
      { id: 'screens/1-0-aujourdhui/normal', title: 'Normal', mode: 'dark' },
      { id: 'screens/3-1-coche-plus/annuel', title: 'Annuel', wired: true },
    ]))
    if ('error' in list) throw new Error(list.error)
    const screens = new Map([['1.0', "Aujourd'hui"]])
    const c = buildCanvas(manifest({ gallery, sections: [old] }), shot, 0, undefined, scope('screens'), { kind: 'screens', list, screens })
    expect([c.listed, c.gallery, c.problems]).toEqual([true, gallery, []])
    // The manifest's old entry frames are not read, nor captures no entry names.
    expect(c.sections.map((s) => [s.title, s.frames.map((f) => [f.title, f.file, f.entry, f.mode, f.missing, f.width, f.height])])).toEqual([
      ["1.0 · Aujourd'hui", [
        ['Vide', 'screens/captures/1-0-aujourdhui-vide.png', 'screens/1-0-aujourdhui/vide', 'light', false, 390, 844],
        ['Normal', 'screens/captures/1-0-aujourdhui-normal.png', 'screens/1-0-aujourdhui/normal', 'light', true, 390, 844],
        ['Normal · sombre', 'screens/captures/1-0-aujourdhui-normal-dark.png', 'screens/1-0-aujourdhui/normal', 'dark', true, 390, 844],
      ]],
      ['3.1 · coche plus', [['Annuel', 'screens/captures/3-1-coche-plus-annuel.png', 'screens/3-1-coche-plus/annuel', 'light', true, 390, 844]]],
    ])
    // Each screen in the app or in the gallery only, as its entries say; a component says neither.
    expect(c.sections.map((s) => s.wired)).toEqual([false, true])
    const system = buildCanvas(manifest({ gallery }), shot, 0, undefined, scope('system'), { kind: 'components', list, screens })
    expect(system.sections.map((s) => [s.title, s.frames.map((f) => f.file)])).toEqual([
      ['', ['system/components.md']],
      ['task-row', ['system/captures/task-row-a-faire.png']],
    ])
    expect(system.sections.map((s) => s.wired)).toEqual([undefined, undefined])
    // Before any build: its files, said not listed yet; without a gallery to build, a folder like any other.
    const before = buildCanvas(manifest({ gallery }), shot, 0, undefined, scope('screens'), { kind: 'screens', list: null, screens })
    expect([before.listed, before.sections.length]).toEqual([false, 0])
    expect(buildCanvas(manifest({}), shot, 0, undefined, scope('screens'), { kind: 'screens', list, screens }).listed).toBeUndefined()
  })

  it('takes the deliverable whose folder holds a kind of captures as drawn from the gallery', () => {
    const scope = (dir: string): CanvasScope => ({ id: dir, owns: (f) => f.startsWith(`${dir}/`), folder: () => '' })
    expect(['system', 'screens', 'moodboard'].map((d) => galleryKindOf(scope(d)))).toEqual(['components', 'screens', null])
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
    // What it doesn't name follows, by folder: nothing disappears.
    expect(c.sections.map((s) => s.title)).toEqual(['Écrans', 'Système', '', 'moodboard'])
    expect(c.sections[2].frames.map((f) => f.file)).toEqual(['notes.md'])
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
      expect(c.sections.flatMap((s) => s.frames).length).toBe(5)
    }
  })

  it('wraps a section\'s frames in rows, tops aligned, a row after the last as far as a row gap', () => {
    const phones = Array.from({ length: 12 }, (_, i) => `p${i}.html`)
    const c = buildCanvas(manifest({ sections: [{ title: 'A', width: 390, height: 844, frames: phones }] }), [], 0, 1)
    const [a] = c.sections
    expect(a.frames[0]).toMatchObject({ x: 0, y: GAP.title })
    expect(a.frames[1].x).toBe(390 + GAP.frame)
    const firstRow = a.frames.filter((f) => f.y === GAP.title).length
    expect(firstRow).toBeLessThan(12)
    expect(a.frames[firstRow]).toMatchObject({ x: 0, y: GAP.title + 844 + GAP.row })
  })

  it('fills the view\'s shape: wide sections one under the other, small ones side by side, never overlapping', () => {
    const frames = (n: number, w: number): unknown[] => Array.from({ length: n }, (_, i) => ({ file: `s${w}-${i}.html`, width: w, height: 900 }))
    const sections = [{ title: 'Wide', frames: frames(4, 1440) }, { title: 'S1', frames: frames(2, 390) }, { title: 'S2', frames: frames(2, 390) }, { title: 'S3', frames: frames(1, 390) }]
    const wide = buildCanvas(manifest({ sections }), [], 0, 1.8).sections
    const box = boundsOf(wide)!
    expect(box.width / box.height).toBeGreaterThan(1)
    // The small sections share a row.
    expect(new Set(wide.slice(1).map((s) => s.y)).size).toBeLessThan(3)
    // No two sections overlap, and a row of sections clears the one above by the section gap.
    for (const a of wide)
      for (const b of wide)
        if (a !== b && a.y < b.y) expect(b.y >= a.y + a.height + GAP.section || b.x >= a.x + a.width || a.x >= b.x + b.width).toBe(true)
    const tall = boundsOf(buildCanvas(manifest({ sections }), [], 0, 0.6).sections)!
    expect(tall.width / tall.height).toBeLessThan(box.width / box.height)
  })

  it('stands a frame or a section where its x/y say, from its section or the origin', () => {
    const c = buildCanvas(manifest({ sections: [{ title: 'A', x: 5000, y: 100, frames: [{ file: 'a.html', x: 10, y: 20 }, 'b.html'] }] }), [])
    const [free, flowing] = c.sections[0].frames
    expect([free.x, free.y]).toEqual([5010, 100 + GAP.title + 20])
    expect([flowing.x, flowing.y]).toEqual([5000, 100 + GAP.title])
  })

  it('stamps a page with what it reads beside it, an image with itself', () => {
    const c = buildCanvas(null, files, 99)
    const by = Object.fromEntries(c.sections.flatMap((s) => s.frames).map((f) => [f.file, f.stamp]))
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
    expect(frameUrl('Studio/app', { file: 'logo/a.svg', kind: 'image', stamp: '3' })).toBe('atelier://design/Studio%2Fapp/logo/a.svg?v=3')
  })
})
