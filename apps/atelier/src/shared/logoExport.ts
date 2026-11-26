/**
 * The logo's variants for the app's code (docs/design/canvas.md, « The logo's variants »): from its mark
 * (`logo/logo.svg`, skills/design-logo), the iOS app icon set, Android's launcher icons (adaptive and legacy), the web's
 * favicons and the mark cleaned. Pure: what to draw and write, at which size; main draws (main/designRender.ts) and
 * writes (main/designExport.ts).
 */

/** The colours of a variant: the mark's (null: its own colours) and the ground under it on an icon. */
export type LogoColours = { mark: string | null; ground: string }
/** What the export proposes before the person chooses: the mark in black when one colour is asked, on white. */
export const LOGO_DEFAULTS = { mark: '#000000', ground: '#ffffff' }

/**
 * A picture to draw from the mark: its size; how much of it the mark fills (`fit`, of the side, centred); on the
 * ground or transparent; cut round (Android's round icon); without an alpha channel (the App Store refuses one).
 */
export type Raster = { path: string; size: number; fit: number; ground: boolean; round?: true; opaque?: true }
/** A favicon: the mark on its ground at each size, in one `.ico`. */
export type Ico = { path: string; sizes: number[]; fit: number }
/** An SVG written: the mark cleaned for the code, or as an icon (`icon`: on its ground, in its colour). */
export type LogoPlan = { rasters: Raster[]; icos: Ico[]; texts: { path: string; text: string }[]; svgs: { path: string; icon: boolean }[] }

/** How much of an icon the mark fills: an app icon keeps a margin; Android's adaptive foreground keeps its safe zone (66 of 108 dp, masked round). */
const ICON_FIT = 0.62
const ADAPTIVE_FIT = 0.5
/** A favicon is seen at 16 px, on a light tab or a dark one: the mark large, on its ground, legible on both. */
const FAVICON_FIT = 0.78

/** iOS's icon set: each icon by its idiom, its size in points and its scale (Xcode's full list, the 1024 marketing one last). */
export const IOS_ICONS: { idiom: 'iphone' | 'ipad' | 'ios-marketing'; points: number; scale: 1 | 2 | 3 }[] = [
  ...([20, 29, 40, 60] as const).flatMap((points) => ([2, 3] as const).map((scale) => ({ idiom: 'iphone' as const, points, scale }))),
  ...([20, 29, 40, 76] as const).flatMap((points) => ([1, 2] as const).map((scale) => ({ idiom: 'ipad' as const, points, scale }))),
  { idiom: 'ipad', points: 83.5, scale: 2 },
  { idiom: 'ios-marketing', points: 1024, scale: 1 },
]

const iosName = (points: number, scale: number): string => (points === 1024 ? 'Icon-1024.png' : `Icon-${points}@${scale}x.png`)

/** The `Contents.json` of `AppIcon.appiconset`, as Xcode writes it. */
export function iosContents(): string {
  const images = IOS_ICONS.map((i) => ({ filename: iosName(i.points, i.scale), idiom: i.idiom, scale: `${i.scale}x`, size: `${i.points}x${i.points}` }))
  return `${JSON.stringify({ images, info: { author: 'xcode', version: 1 } }, null, 2)}\n`
}

/** Android's densities and their factor over mdpi. */
export const ANDROID_DENSITIES: [string, number][] = [
  ['mdpi', 1],
  ['hdpi', 1.5],
  ['xhdpi', 2],
  ['xxhdpi', 3],
  ['xxxhdpi', 4],
]

const ADAPTIVE_XML = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background"/>
    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>
    <monochrome android:drawable="@mipmap/ic_launcher_foreground"/>
</adaptive-icon>
`

/** A colour said `#rrggbb`, the only form the variants take. */
export const isHex = (c: unknown): c is string => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c)

/** Everything the export writes, from the folder it goes in. */
export function logoPlan(colours: LogoColours): LogoPlan {
  const ios = 'ios/AppIcon.appiconset'
  const iosSizes = [...new Map(IOS_ICONS.map((i) => [iosName(i.points, i.scale), Math.round(i.points * i.scale)])).entries()]
  const rasters: Raster[] = [
    ...iosSizes.map(([name, size]): Raster => ({ path: `${ios}/${name}`, size, fit: ICON_FIT, ground: true, opaque: true })),
    ...ANDROID_DENSITIES.flatMap(([d, k]): Raster[] => [
      { path: `android/mipmap-${d}/ic_launcher.png`, size: 48 * k, fit: ICON_FIT, ground: true },
      { path: `android/mipmap-${d}/ic_launcher_round.png`, size: 48 * k, fit: ICON_FIT, ground: true, round: true },
      { path: `android/mipmap-${d}/ic_launcher_foreground.png`, size: 108 * k, fit: ADAPTIVE_FIT, ground: false },
    ]),
    { path: 'android/ic_launcher-playstore.png', size: 512, fit: ICON_FIT, ground: true, opaque: true },
    { path: 'web/apple-touch-icon.png', size: 180, fit: ICON_FIT, ground: true, opaque: true },
    { path: 'web/icon-192.png', size: 192, fit: ICON_FIT, ground: true },
    { path: 'web/icon-512.png', size: 512, fit: ICON_FIT, ground: true },
  ]
  const manifest = { icons: [192, 512].map((s) => ({ src: `/icon-${s}.png`, sizes: `${s}x${s}`, type: 'image/png' })) }
  return {
    rasters,
    icos: [{ path: 'web/favicon.ico', sizes: [16, 32, 48], fit: FAVICON_FIT }],
    texts: [
      { path: `${ios}/Contents.json`, text: iosContents() },
      { path: 'android/mipmap-anydpi-v26/ic_launcher.xml', text: ADAPTIVE_XML },
      { path: 'android/mipmap-anydpi-v26/ic_launcher_round.xml', text: ADAPTIVE_XML },
      { path: 'android/values/ic_launcher_background.xml', text: `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">${colours.ground.toUpperCase()}</color>\n</resources>\n` },
      { path: 'web/site.webmanifest', text: `${JSON.stringify(manifest, null, 2)}\n` },
    ],
    // The mark for the code keeps `currentColor` (it takes the text's colour); the favicon is the icon, a browser tab has no text colour.
    svgs: [
      { path: 'logo.svg', icon: false },
      { path: 'web/icon.svg', icon: true },
    ],
  }
}

/** An SVG's own size in px: its `width` and `height`, else its `viewBox`'s, else the 300 × 150 a browser gives. */
export function svgSize(svg: string): { width: number; height: number } {
  const root = /<svg\b[^>]*>/i.exec(svg)?.[0] ?? ''
  const attr = (name: string): number | undefined => {
    const v = new RegExp(`\\s${name}\\s*=\\s*["']\\s*([\\d.]+)(px)?\\s*["']`, 'i').exec(root)
    return v ? Number(v[1]) || undefined : undefined
  }
  const box = /\sviewBox\s*=\s*["']\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)\s*["']/i.exec(root)
  const w = attr('width')
  const h = attr('height')
  if (w && h) return { width: w, height: h }
  if (box) {
    const [bw, bh] = [Number(box[1]), Number(box[2])]
    if (bw > 0 && bh > 0) return w ? { width: w, height: (w * bh) / bw } : h ? { width: (h * bw) / bh, height: h } : { width: bw, height: bh }
  }
  return { width: w ?? 300, height: h ?? 150 }
}

/** The SVG with its own size written on its root, as a browser needs it to draw it as an image. */
export function withSize(svg: string): string {
  const { width, height } = svgSize(svg)
  return svg.replace(/<svg\b([^>]*)>/i, (_, attrs: string) => `<svg${attrs.replace(/\s(width|height)\s*=\s*("[^"]*"|'[^']*')/gi, '')} width="${width}" height="${height}">`)
}

/**
 * The mark cleaned for the code: no XML prolog, doctype, comment, editor metadata (Inkscape, Sodipodi, Illustrator),
 * whitespace between tags collapsed, the SVG namespace set. `colour`: every fill and stroke but `none` and a paint
 * server's set to it, `currentColor` too, and the root given it — the favicon's mark in one colour.
 */
export function cleanSvg(svg: string, colour?: string): string {
  let out = svg
    .replace(/<\?xml[\s\S]*?\?>/g, '')
    .replace(/<!DOCTYPE[\s\S]*?>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<metadata[\s\S]*?<\/metadata>/gi, '')
    .replace(/<(sodipodi|inkscape):[^>]*?(\/>|>[\s\S]*?<\/\1:[^>]+>)/gi, '')
    .replace(/\s(?:sodipodi|inkscape|xmlns:sodipodi|xmlns:inkscape|xmlns:i|i):[\w-]+\s*=\s*"[^"]*"/gi, '')
    .replace(/>\s+</g, '><')
    .trim()
  if (!/<svg\b[^>]*\sxmlns\s*=/.test(out)) out = out.replace(/<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"')
  if (!colour) return `${out}\n`
  const paint = (v: string): string => (/^(none|transparent)$/i.test(v.trim()) || /^url\(/i.test(v.trim()) ? v : colour)
  out = out
    .replace(/\s(fill|stroke)\s*=\s*"([^"]*)"/gi, (_, a: string, v: string) => ` ${a}="${paint(v)}"`)
    .replace(/(fill|stroke)\s*:\s*([^;"']+)/gi, (_, a: string, v: string) => `${a}:${paint(v)}`)
    .replace(/currentColor/g, colour)
  out = out.replace(/<svg\b([^>]*)>/i, (whole, attrs: string) => (/\sfill\s*=/.test(attrs) ? whole : `<svg${attrs} fill="${colour}">`))
  return `${out}\n`
}

/**
 * An SVG of the export: the mark cleaned for the code, or — `icon` — the favicon's: the mark in its colour (black where
 * it said `currentColor` and keeps its own), contained in `FAVICON_FIT` of a square of the ground, as the `.ico` draws it.
 */
export function logoSvg(source: string, colours: LogoColours, icon: boolean): string {
  if (!icon) return cleanSvg(source)
  const mark = (colours.mark ? cleanSvg(source, colours.mark) : cleanSvg(source).replace(/currentColor/g, '#000000')).trim()
  const at = Math.round((1 - FAVICON_FIT) * 50 * 100) / 100
  const inner = mark.replace(/<svg\b([^>]*)>/i, (_, attrs: string) => `<svg${attrs.replace(/\s(x|y|width|height)\s*=\s*("[^"]*"|'[^']*')/gi, '')} x="${at}" y="${at}" width="${Math.round(FAVICON_FIT * 100)}" height="${Math.round(FAVICON_FIT * 100)}">`)
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="${colours.ground}"/>${inner}</svg>\n`
}
