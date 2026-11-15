import { BrowserWindow, screen } from 'electron'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

/**
 * A page of the design canvas as a picture: what the canvas shows while it moves or from afar, where thirty live
 * pages would be too heavy (docs/design/canvas.md). Drawn in hidden windows at the frame's size, once its fonts and
 * images are in, kept on disk by the page's stamp: the same page unchanged is never drawn twice. Two windows at most,
 * closed after a short idle.
 */

const POOL = 2
const IDLE = 30_000
const TIMEOUT = 12_000
/** The widest picture kept: sharp on a Retina screen up to the zoom where the live page takes over. */
const MAX_WIDTH = 1800

type Job = { url: string; width: number; height: number; out: string; done: (ok: boolean) => void }

const queue: Job[] = []
const idle: BrowserWindow[] = []
let alive = 0
let closing: NodeJS.Timeout | undefined
const pending = new Map<string, Promise<string | null>>()

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))

/** Fonts loaded, images decoded, two frames painted — or four seconds, whichever comes first. */
const SETTLED = `Promise.race([
  Promise.all([document.fonts.ready, ...[...document.images].map((i) => i.complete ? 0 : new Promise((r) => { i.onload = i.onerror = r }))]),
  new Promise((r) => setTimeout(r, 4000)),
]).then(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(true)))))`

/**
 * Laid out at the frame's size, drawn smaller when it would not fit the screen: macOS keeps a window within the screen
 * (a tall token sheet came out shrunk and cut), so the window is the frame scaled to fit and the page zoomed by as much
 * — its layout stays the frame's (designShot.ts draws the same way). Captured with the window's own `capturePage`:
 * offscreen windows and the debugger's screenshot both crashed the main process on 2026-11-15.
 */
async function draw(w: BrowserWindow, job: Job): Promise<boolean> {
  const area = screen.getPrimaryDisplay().workAreaSize
  const k = Math.min(1, (area.width - 40) / job.width, (area.height - 80) / job.height)
  const size = { width: Math.floor(job.width * k), height: Math.floor(job.height * k) }
  w.setContentSize(size.width, size.height)
  w.webContents.setZoomFactor(k)
  await Promise.race([w.loadURL(job.url), sleep(TIMEOUT).then(() => Promise.reject(new Error('timeout')))])
  if (w.isDestroyed()) return false
  w.webContents.setZoomFactor(k)
  await Promise.race([w.webContents.executeJavaScript(SETTLED), sleep(5000)])
  await sleep(120)
  if (w.isDestroyed()) return false
  const image = await w.webContents.capturePage({ x: 0, y: 0, ...size })
  if (image.isEmpty()) return false
  const target = Math.min(MAX_WIDTH, job.width * 2)
  writeFileSync(job.out, (image.getSize().width > target ? image.resize({ width: target, quality: 'good' }) : image).toJPEG(84))
  return true
}

function pump(): void {
  while (queue.length > 0 && (idle.length > 0 || alive < POOL)) {
    const job = queue.shift()!
    let w = idle.pop()
    if (w?.isDestroyed()) {
      alive--
      w = undefined
    }
    if (!w) {
      w = new BrowserWindow({
        show: false,
        skipTaskbar: true,
        backgroundColor: '#ffffff',
        webPreferences: { backgroundThrottling: false, sandbox: true },
      })
      alive++
    }
    const win = w
    clearTimeout(closing)
    void draw(win, job)
      .catch(() => false)
      .then((ok) => {
        job.done(ok)
        if (win.isDestroyed()) alive--
        else idle.push(win)
        pump()
        if (queue.length === 0 && idle.length === alive) closing = setTimeout(closeAll, IDLE)
      })
  }
}

function closeAll(): void {
  for (const w of idle.splice(0)) if (!w.isDestroyed()) w.destroy()
  alive = 0
}

/**
 * The picture of a frame (`url` at `width`×`height`, as it is at `stamp`), as an `atelier://design-snapshot/` address;
 * drawn now if it never was. Null when the page can't be drawn: the canvas then shows the page itself.
 */
export function snapshot(data: string, url: string, width: number, height: number, stamp: string): Promise<string | null> {
  const key = createHash('sha1').update(`${url.replace(/\?.*$/, '')}|${width}|${height}|${stamp}`).digest('hex').slice(0, 24)
  const folder = join(data, 'design-snapshots')
  const out = join(folder, `${key}.jpg`)
  const address = `atelier://design-snapshot/${key}.jpg`
  if (existsSync(out)) return Promise.resolve(address)
  const known = pending.get(key)
  if (known) return known
  mkdirSync(folder, { recursive: true })
  const made = new Promise<string | null>((resolve) => {
    queue.push({ url, width: Math.round(Math.min(width, 4000)), height: Math.round(Math.min(height, 8000)), out, done: (ok) => resolve(ok ? address : null) })
    pump()
  }).finally(() => pending.delete(key))
  pending.set(key, made)
  return made
}

/** `atelier://design-snapshot/<key>.jpg`: a picture drawn by `snapshot`. */
export function snapshotResponse(data: string, name: string): Response {
  if (!/^[0-9a-f]{24}\.jpg$/.test(name)) return new Response('', { status: 404 })
  try {
    return new Response(readFileSync(join(data, 'design-snapshots', name)) as unknown as BodyInit, { headers: { 'content-type': 'image/jpeg' } })
  } catch {
    return new Response('', { status: 404 })
  }
}
