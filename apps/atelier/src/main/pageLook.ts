// What a page opened in Jarvis's browser looks like, for its card in the conversation: its icon and a small capture.
import { BrowserWindow, net, webContents } from 'electron'
import { pageKey } from '../shared/prCard.js'

/** A page's icon and capture, as data URLs ('' when there is none yet). */
export type PageLook = { icon: string; shot: string }

/** The width a capture is kept at: enough for a card, small enough to hold dozens. */
const SHOT_WIDTH = 480
/** An icon heavier than this is no icon. */
const ICON_MAX = 256 * 1024
/** The pages looked at, at most: the oldest goes first. */
const KEEP = 60

const looks = new Map<string, PageLook>()

/** The sites whose icon was looked for, found or not: asked once each. */
const sought = new Map<string, Promise<string>>()

/**
 * What is known of a page, by its address: its icon and capture once the browser has shown it; before that, its site's
 * icon alone — the one its page names (`<link rel="icon">`), else `/favicon.ico` —, looked for once.
 */
export async function pageLook(url: string): Promise<PageLook> {
  const key = pageKey(url)
  const had = looks.get(key)
  if (had?.icon || !/^https?:\/\//.test(key)) return had ?? { icon: '', shot: '' }
  const origin = new URL(key).origin
  if (!sought.has(origin)) sought.set(origin, siteIcon(key).then((named) => named || iconOf(`${origin}/favicon.ico`)))
  return { icon: (await sought.get(origin)) ?? '', shot: had?.shot ?? '' }
}

/** The icon a page names in its head, fetched; '' when it names none or it can't be read. */
async function siteIcon(url: string): Promise<string> {
  try {
    const r = await net.fetch(url, { signal: AbortSignal.timeout(5000) })
    if (!r.ok || !(r.headers.get('content-type') ?? '').includes('text/html')) return ''
    const head = (await r.text()).slice(0, 200_000)
    const link = [...head.matchAll(/<link\b[^>]*>/gi)].map((m) => m[0]).find((l) => /\brel=["']?(?:shortcut )?icon\b/i.test(l) || /\brel=["'][^"']*\bicon\b/i.test(l))
    const href = link ? /\bhref=["']([^"']+)["']/i.exec(link)?.[1] : undefined
    return href ? iconOf(new URL(href, r.url || url).href) : ''
  } catch {
    return ''
  }
}

/** A page's icon as a data URL, fetched once (only an image, only a small one); '' otherwise. */
async function iconOf(url: string): Promise<string> {
  if (!/^https?:\/\//.test(url)) return /^data:image\//.test(url) ? url : ''
  try {
    const r = await net.fetch(url, { signal: AbortSignal.timeout(5000) })
    const type = r.headers.get('content-type') ?? ''
    if (!r.ok || !type.startsWith('image/')) return ''
    const bytes = Buffer.from(await r.arrayBuffer())
    return bytes.length > 0 && bytes.length <= ICON_MAX ? `data:${type.split(';')[0]};base64,${bytes.toString('base64')}` : ''
  } catch {
    return ''
  }
}

/**
 * The browser panel has shown a page (`id`: its webview's contents; `icon`: the address the page gives for its icon,
 * else its site's `/favicon.ico`): its capture taken, small, and its icon fetched, kept by its address; every window
 * told, so a card showing that page draws them. Only a webview's contents are captured, never a window of Jarvis.
 */
export async function keepPage(id: number, url: string, icon: string): Promise<void> {
  const key = pageKey(url)
  if (!/^https?:\/\//.test(key)) return
  const wc = webContents.fromId(id)
  if (!wc || wc.isDestroyed() || wc.getType() !== 'webview') return
  const had = looks.get(key)
  const [shot, ico] = await Promise.all([
    wc
      .capturePage()
      .then((img) => (img.isEmpty() ? '' : `data:image/jpeg;base64,${img.resize({ width: SHOT_WIDTH, quality: 'good' }).toJPEG(72).toString('base64')}`))
      .catch(() => ''),
    had?.icon ? Promise.resolve(had.icon) : iconOf(icon || `${new URL(key).origin}/favicon.ico`),
  ])
  looks.delete(key)
  looks.set(key, { icon: ico, shot: shot || had?.shot || '' })
  while (looks.size > KEEP) looks.delete(looks.keys().next().value as string)
  for (const w of BrowserWindow.getAllWindows()) if (!w.isDestroyed()) w.webContents.send('page:looked', key)
}
