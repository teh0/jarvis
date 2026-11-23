import { describe, expect, it } from 'vitest'
import { kindOf } from './canvas.js'
import { actionsOf, allows, exportName, linkedFiles, scaleOf, zipPlan } from './designExport.js'
import { ANDROID_DENSITIES, IOS_ICONS, cleanSvg, iosContents, isHex, logoPlan, logoSvg, svgSize, withSize } from './logoExport.js'

const actions = (file: string): ReturnType<typeof actionsOf> => actionsOf(file, kindOf(file)!)

describe('what an item of the canvas offers', () => {
  it('saves an image as it is, an SVG also as PNG at 1x, 2x, 3x; both copy as a picture', () => {
    expect(actions('moodboard/a.jpg')).toEqual({ download: ['file'], copy: 'image' })
    expect(actions('logo/logo.svg')).toEqual({ download: ['file', 'png1', 'png2', 'png3'], copy: 'image' })
  })

  it('saves a page as its picture at 2x or a PDF (its source too), copies its picture', () => {
    expect(actions('moodboard/board.html')).toEqual({ download: ['page-png', 'pdf', 'file'], copy: 'image' })
  })

  it('saves the token sheet as tokens.json and tokens.css, copies the CSS; a note as its .md, copied as text', () => {
    expect(actions('tokens.json')).toEqual({ download: ['tokens-json', 'tokens-css'], copy: 'text' })
    expect(actions('design.md')).toEqual({ download: ['file'], copy: 'text' })
  })

  it('saves a diagram as its drawing (SVG, PNG) or its source; a video as it is, never copied', () => {
    expect(actions('flows/order.mmd')).toEqual({ download: ['diagram-svg', 'diagram-png', 'file'], copy: 'image' })
    expect(actions('moodboard/motion.mp4')).toEqual({ download: ['file'], copy: null })
  })

  it('refuses a format the kind does not have', () => {
    expect(allows('moodboard/a.jpg', 'image', 'png2')).toBe(false)
    expect(allows('a.html', 'html', 'pdf')).toBe(true)
    expect(allows('a.md', 'markdown', 'pdf')).toBe(false)
  })

  it('names each save as a developer expects', () => {
    expect(exportName('logo/logo.svg', 'png1')).toBe('logo.png')
    expect(exportName('logo/logo.svg', 'png3')).toBe('logo@3x.png')
    expect(exportName('moodboard/board.html', 'page-png')).toBe('board@2x.png')
    expect(exportName('moodboard/board.html', 'pdf')).toBe('board.pdf')
    expect(exportName('directions/a/tokens.json', 'tokens-css')).toBe('tokens.css')
    expect(exportName('flows/order.mmd', 'diagram-svg')).toBe('order.svg')
    expect(exportName('moodboard/a.jpg', 'file')).toBe('a.jpg')
    expect([scaleOf('png1'), scaleOf('png2'), scaleOf('png3'), scaleOf('page-png')]).toEqual([1, 2, 3, 2])
  })
})

describe('a deliverable taken out whole', () => {
  it('keeps its paths, adds what its pages link and each page’s picture beside it', () => {
    const plan = zipPlan(['moodboard/board.html', 'moodboard/world/a.jpg', 'moodboard/board.png', 'moodboard/b.htm'], ['tokens.css', 'moodboard/world/a.jpg'])
    expect(plan).toEqual([
      { path: 'moodboard/b.htm', from: 'moodboard/b.htm' },
      { path: 'moodboard/board.html', from: 'moodboard/board.html' },
      { path: 'moodboard/board.png', from: 'moodboard/board.png' },
      { path: 'moodboard/world/a.jpg', from: 'moodboard/world/a.jpg' },
      { path: 'tokens.css', from: 'tokens.css' },
      { path: 'moodboard/board.html.png', from: 'moodboard/board.html', render: true },
      { path: 'moodboard/b.png', from: 'moodboard/b.htm', render: true },
    ])
  })

  it('reads the files a page links, never one leaving the folder nor an address', () => {
    const html = `<link rel="stylesheet" href="../tokens.css"><img src="world/a%20b.jpg"><img src="https://x.y/z.png">
      <a href="#top"></a><img src="/abs.png"><img src="../../out.png"><div style="background:url('img/bg.png?v=2')"></div><script src="data:text/javascript,1"></script>`
    expect(linkedFiles('moodboard/board.html', html).sort()).toEqual(['moodboard/img/bg.png', 'moodboard/world/a b.jpg', 'tokens.css'])
  })
})

describe('the logo’s variants', () => {
  const plan = logoPlan({ mark: '#ffffff', ground: '#0a7cff' })
  const raster = (path: string) => plan.rasters.find((r) => r.path === path)

  it('makes the iOS icon set Xcode reads: every size, 1024 for the store, opaque', () => {
    const contents = JSON.parse(iosContents())
    expect(contents.info).toEqual({ author: 'xcode', version: 1 })
    expect(contents.images).toHaveLength(IOS_ICONS.length)
    expect(contents.images).toContainEqual({ filename: 'Icon-60@3x.png', idiom: 'iphone', scale: '3x', size: '60x60' })
    expect(contents.images).toContainEqual({ filename: 'Icon-83.5@2x.png', idiom: 'ipad', scale: '2x', size: '83.5x83.5' })
    expect(contents.images).toContainEqual({ filename: 'Icon-1024.png', idiom: 'ios-marketing', scale: '1x', size: '1024x1024' })
    const files = new Set(contents.images.map((i: { filename: string }) => i.filename))
    const ios = plan.rasters.filter((r) => r.path.startsWith('ios/AppIcon.appiconset/'))
    expect(new Set(ios.map((r) => r.path.split('/').pop()))).toEqual(files)
    expect(raster('ios/AppIcon.appiconset/Icon-1024.png')).toMatchObject({ size: 1024, ground: true, opaque: true })
    expect(raster('ios/AppIcon.appiconset/Icon-60@3x.png')?.size).toBe(180)
    expect(raster('ios/AppIcon.appiconset/Icon-83.5@2x.png')?.size).toBe(167)
    expect(ios.every((r) => r.opaque && r.ground)).toBe(true)
    expect(plan.texts.find((t) => t.path === 'ios/AppIcon.appiconset/Contents.json')?.text).toBe(iosContents())
  })

  it('makes Android’s launcher icons at each density, legacy and adaptive, with its background colour', () => {
    expect(ANDROID_DENSITIES.map(([d]) => d)).toEqual(['mdpi', 'hdpi', 'xhdpi', 'xxhdpi', 'xxxhdpi'])
    expect(raster('android/mipmap-mdpi/ic_launcher.png')?.size).toBe(48)
    expect(raster('android/mipmap-xxxhdpi/ic_launcher.png')?.size).toBe(192)
    expect(raster('android/mipmap-hdpi/ic_launcher_round.png')).toMatchObject({ size: 72, round: true })
    expect(raster('android/mipmap-xxhdpi/ic_launcher_foreground.png')).toMatchObject({ size: 324, ground: false })
    expect(plan.texts.find((t) => t.path === 'android/mipmap-anydpi-v26/ic_launcher.xml')?.text).toContain('@mipmap/ic_launcher_foreground')
    expect(plan.texts.find((t) => t.path === 'android/values/ic_launcher_background.xml')?.text).toContain('>#0A7CFF</color>')
  })

  it('makes the web’s favicons: an .ico of 16, 32, 48, the SVG one, the Apple touch icon and the PWA’s', () => {
    expect(plan.icos).toEqual([{ path: 'web/favicon.ico', sizes: [16, 32, 48], fit: 0.78 }])
    expect(raster('web/apple-touch-icon.png')).toMatchObject({ size: 180, opaque: true })
    expect([raster('web/icon-192.png')?.size, raster('web/icon-512.png')?.size]).toEqual([192, 512])
    expect(plan.svgs).toEqual([{ path: 'logo.svg', icon: false }, { path: 'web/icon.svg', icon: true }])
    expect(JSON.parse(plan.texts.find((t) => t.path === 'web/site.webmanifest')!.text).icons).toHaveLength(2)
  })

  it('takes colours as #rrggbb only', () => {
    expect([isHex('#0a7cff'), isHex('#FFF'), isHex('red'), isHex('#0a7cff;}')]).toEqual([true, false, false, false])
  })

  it('reads an SVG’s own size', () => {
    expect(svgSize('<svg viewBox="0 0 96 48">')).toEqual({ width: 96, height: 48 })
    expect(svgSize('<svg width="200px" height="100" viewBox="0 0 20 10">')).toEqual({ width: 200, height: 100 })
    expect(svgSize('<svg width="192" viewBox="0 0 96 48">')).toEqual({ width: 192, height: 96 })
    expect(svgSize('<svg>')).toEqual({ width: 300, height: 150 })
    expect(withSize('<svg width="10em" viewBox="0 0 96 48"><g/></svg>')).toBe('<svg viewBox="0 0 96 48" width="96" height="48"><g/></svg>')
  })

  it('cleans the mark, and sets its colour for the favicon', () => {
    const raw = `<?xml version="1.0"?>\n<!DOCTYPE svg>\n<svg viewBox="0 0 96 96" inkscape:version="1.2">\n  <!-- grid -->\n  <metadata>x</metadata>\n  <sodipodi:namedview id="n"/>\n  <g fill="#0d0e10"><path d="M0 0h96" stroke="currentColor" style="fill:#111;stroke:none"/><path fill="none" d="M1 1"/></g>\n</svg>`
    const clean = cleanSvg(raw)
    expect(clean).toBe('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><g fill="#0d0e10"><path d="M0 0h96" stroke="currentColor" style="fill:#111;stroke:none"/><path fill="none" d="M1 1"/></g></svg>\n')
    const tinted = cleanSvg(raw, '#ff0000')
    expect(tinted).toContain('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" fill="#ff0000">')
    expect(tinted).toContain('<g fill="#ff0000">')
    expect(tinted).toContain('stroke="#ff0000" style="fill:#ff0000;stroke:none"')
    expect(tinted).toContain('<path fill="none"')
  })

  it('writes the favicon’s SVG as the icon: the mark in its colour on its ground, legible on any tab', () => {
    const mark = '<svg viewBox="0 0 96 96" width="96" height="96"><path fill="currentColor" d="M0 0h96v96z"/></svg>'
    expect(logoSvg(mark, { mark: null, ground: '#ffffff' }, false)).toBe('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" width="96" height="96"><path fill="currentColor" d="M0 0h96v96z"/></svg>\n')
    const icon = logoSvg(mark, { mark: '#ffffff', ground: '#1f6feb' }, true)
    expect(icon).toMatch(/^<svg xmlns="http:\/\/www.w3.org\/2000\/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="#1f6feb"\/><svg [^>]*viewBox="0 0 96 96"[^>]* x="11" y="11" width="78" height="78">/)
    expect(icon).toContain('<path fill="#ffffff"')
    expect(logoSvg(mark, { mark: null, ground: '#ffffff' }, true)).toContain('<path fill="#000000"')
  })
})
