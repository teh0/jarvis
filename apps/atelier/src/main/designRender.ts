import { BrowserWindow, nativeImage, screen, session, type NativeImage, type Session } from 'electron'
import { execFile } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { designResponse } from './designCanvas.js'

/**
 * Drawing the design to take it out (main/designExport.ts): a page or a drawing as a PNG at its own size, as dense as
 * asked; a page printed to PDF; an SVG mark drawn on a canvas at any size, its alpha kept. In a hidden window of its own
 * session — a page's zoom is per site in Chromium, so the canvas's pictures (designSnapshot.ts) and the browser panel
 * never see this one's —, one job at a time, the window closed after. `enableLargerThanScreen`: a page taller than the
 * screen is laid out at its size and drawn whole, never shrunk to fit. A capture comes in the display's colours (Display
 * P3 on a Mac's screen, its profile attached): brought to sRGB, so `#1f6feb` reads `#1f6feb` in Figma or a colour picker.
 */

const TIMEOUT = 15_000
const PARTITION = 'design-export'
/** The largest side drawn: Chromium's textures stop at 16384. */
const MAX_SIDE = 16_000

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))

let own: Session | null = null
/** The export's session, serving the design as the canvas's does (`atelier://design/…`, `atelier://design-sheet/…`). */
function exportSession(): Session {
  if (own) return own
  own = session.fromPartition(PARTITION)
  own.protocol.handle('atelier', (request) => {
    const u = new URL(request.url)
    return u.hostname === 'design' || u.hostname === 'design-sheet' ? designResponse(u) : new Response('', { status: 404 })
  })
  return own
}

let chain: Promise<unknown> = Promise.resolve()
/** One hidden window, one job, then closed; jobs wait their turn. */
function inWindow<T>(job: (w: BrowserWindow) => Promise<T>): Promise<T> {
  const run = chain.then(async () => {
    const w = new BrowserWindow({
      show: false,
      skipTaskbar: true,
      enableLargerThanScreen: true,
      backgroundColor: '#ffffff',
      webPreferences: { backgroundThrottling: false, sandbox: true, session: exportSession() },
    })
    try {
      return await job(w)
    } finally {
      if (!w.isDestroyed()) w.destroy()
    }
  })
  chain = run.catch(() => undefined)
  return run
}

/** Fonts loaded, images decoded, two frames painted — or four seconds (designSnapshot.ts's SETTLED). */
const SETTLED = `Promise.race([
  Promise.all([document.fonts.ready, ...[...document.images].map((i) => i.complete ? 0 : new Promise((r) => { i.onload = i.onerror = r }))]),
  new Promise((r) => setTimeout(r, 4000)),
]).then(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(true)))))`

async function load(w: BrowserWindow, url: string): Promise<void> {
  let status = 0
  w.webContents.once('did-navigate', (_e, _url, code) => void (status = code))
  await Promise.race([w.loadURL(url), sleep(TIMEOUT).then(() => Promise.reject(new Error('timeout')))])
  if (status >= 400) throw new Error(`not found (${status})`)
}

const run = promisify(execFile)
const SRGB = '/System/Library/ColorSync/Profiles/sRGB Profile.icc'

/** A captured picture as an sRGB PNG (macOS's `sips` matches its profile to sRGB); as it was when that fails. */
async function srgb(image: NativeImage): Promise<Buffer> {
  const png = image.toPNG()
  const dir = mkdtempSync(join(tmpdir(), 'jarvis-export-'))
  try {
    writeFileSync(join(dir, 'in.png'), png)
    await run('sips', ['-m', SRGB, join(dir, 'in.png'), '--out', join(dir, 'out.png')])
    return readFileSync(join(dir, 'out.png'))
  } catch {
    return png
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

/** A side clamped to what Chromium draws. */
const side = (n: number): number => Math.max(1, Math.min(MAX_SIDE, Math.round(n)))

/**
 * `url` laid out at `width` × `height` CSS px and drawn `scale` times as dense: the window sized for the screen's
 * density and the page zoomed by what is left, so its layout is the frame's; the picture brought to exactly
 * `width·scale` × `height·scale`, an sRGB PNG.
 */
export function renderPage(url: string, width: number, height: number, scale: number): Promise<Buffer> {
  return inWindow(async (w) => {
    const dpr = screen.getPrimaryDisplay().scaleFactor || 1
    const zoom = scale / dpr
    const target = { width: side(width * scale), height: side(height * scale) }
    w.setContentSize(Math.ceil(target.width / dpr), Math.ceil(target.height / dpr))
    w.webContents.setZoomFactor(zoom)
    await load(w, url)
    w.webContents.setZoomFactor(zoom)
    await Promise.race([w.webContents.executeJavaScript(SETTLED), sleep(5000)])
    await sleep(150)
    const image = await w.webContents.capturePage()
    if (image.isEmpty()) throw new Error('nothing drawn')
    const got = image.getSize()
    return srgb(got.width === target.width && got.height === target.height ? image : image.resize({ ...target, quality: 'best' }))
  })
}

/**
 * `url` laid out at `width` × `height` CSS px, printed on one page, its backgrounds kept: the frame's size, or the
 * page's whole length when it runs longer — a board cut onto a second sheet reads as two.
 */
export function printPage(url: string, width: number, height: number): Promise<Buffer> {
  return inWindow(async (w) => {
    w.setContentSize(side(width), side(height))
    await load(w, url)
    await Promise.race([w.webContents.executeJavaScript(SETTLED), sleep(5000)])
    const long: number = await w.webContents.executeJavaScript('Math.max(document.documentElement.scrollHeight, document.body ? document.body.scrollHeight : 0)').catch(() => height)
    // 96 CSS px to the inch; one sheet, no margin, a pixel to spare against rounding.
    const sheet = { width: (width + 1) / 96, height: (Math.min(Math.max(height, long), MAX_SIDE) + 1) / 96 }
    return w.webContents.printToPDF({ printBackground: true, pageSize: sheet, margins: { top: 0, bottom: 0, left: 0, right: 0 }, preferCSSPageSize: false })
  })
}

/** A drawing (a diagram's SVG) on its white sheet, at its size, `scale` times as dense. */
export function renderSvgSheet(svg: string, width: number, height: number, scale: number): Promise<Buffer> {
  const html = `<!doctype html><meta charset="utf-8"><style>html,body{margin:0;background:#fff}svg{display:block;width:${width}px;height:${height}px;max-width:none}</style>${svg}`
  return renderPage(`data:text/html;base64,${Buffer.from(html).toString('base64')}`, width, height, scale)
}

/**
 * How an SVG is drawn onto a canvas: `width` × `height` px; the mark contained in `fit` of it, centred; on `ground`
 * (else transparent); cut round; `tint`: every opaque pixel of the mark in that colour, its alpha kept.
 */
export type SvgDraw = { width: number; height: number; fit?: number; ground?: string; round?: boolean; tint?: string | null }

/** The script drawing it, in the page: the SVG as an image, onto a canvas, read back as a PNG data URL. */
const DRAW = `async (svg, o) => {
  const img = new Image()
  img.src = 'data:image/svg+xml;base64,' + svg
  await img.decode()
  const c = document.createElement('canvas')
  c.width = o.width
  c.height = o.height
  const g = c.getContext('2d')
  if (o.round) {
    g.beginPath()
    g.arc(o.width / 2, o.height / 2, Math.min(o.width, o.height) / 2, 0, Math.PI * 2)
    g.clip()
  }
  if (o.ground) {
    g.fillStyle = o.ground
    g.fillRect(0, 0, o.width, o.height)
  }
  const k = Math.min((o.width * o.fit) / img.naturalWidth, (o.height * o.fit) / img.naturalHeight)
  const w = img.naturalWidth * k
  const h = img.naturalHeight * k
  const mark = document.createElement('canvas')
  mark.width = o.width
  mark.height = o.height
  const m = mark.getContext('2d')
  m.drawImage(img, (o.width - w) / 2, (o.height - h) / 2, w, h)
  if (o.tint) {
    m.globalCompositeOperation = 'source-in'
    m.fillStyle = o.tint
    m.fillRect(0, 0, o.width, o.height)
  }
  g.drawImage(mark, 0, 0)
  return c.toDataURL('image/png')
}`

/** An SVG drawn as each of `list` says, as PNGs, in one window; its own size must be on its root (`width`, `height`) for the browser to read it. */
export function rasterSvg(svg: string, list: SvgDraw[]): Promise<NativeImage[]> {
  return inWindow(async (w) => {
    await load(w, 'about:blank')
    const source = JSON.stringify(Buffer.from(svg).toString('base64'))
    const out: NativeImage[] = []
    for (const o of list) {
      const opts = { width: side(o.width), height: side(o.height), fit: o.fit ?? 1, ground: o.ground ?? null, round: !!o.round, tint: o.tint ?? null }
      const url: string = await w.webContents.executeJavaScript(`(${DRAW})(${source}, ${JSON.stringify(opts)})`)
      const image = nativeImage.createFromDataURL(url)
      if (image.isEmpty()) throw new Error('nothing drawn')
      out.push(image)
    }
    return out
  })
}
