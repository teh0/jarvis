import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

/**
 * The icon of an MCP server reached over http, for its card when Jarvis has no logo of its own for the service: the
 * favicon of its site, asked of the server's own host then of its registrable parent (`mcp.railway.com`, then
 * `railway.com`) — never through a favicon service, which would learn which servers you use. Each page is read for its
 * `<link rel="icon">` or `apple-touch-icon`, else `/favicon.ico`; an image only, small, within a short time. What was
 * found — or that nothing was — is kept on disk per host, so a card never asks twice; a miss is asked again after a day.
 */

const TIMEOUT = 4000
const PAGE_CAP = 512 * 1024
const ICON_CAP = 256 * 1024
const KEPT = 30 * 24 * 3600 * 1000
const MISS_KEPT = 24 * 3600 * 1000

/** The host itself, then its registrable parent: the last two labels, three under a second level like `co.uk`. */
export function originsOf(host: string): string[] {
  const labels = host.toLowerCase().split('.').filter(Boolean)
  if (labels.length < 2 || /^[\d.]+$/.test(host) || host === 'localhost') return []
  const second = labels.at(-2) ?? ''
  const keep = labels.length > 2 && labels.at(-1)!.length === 2 && ['co', 'com', 'org', 'net', 'ac', 'gov', 'edu'].includes(second) ? 3 : 2
  const parent = labels.slice(-keep).join('.')
  return [...new Set([labels.join('.'), parent])].map((h) => `https://${h}`)
}

/** A page's icons, best first: a drawing (svg), then the largest declared, then the touch icon, then any. */
export function iconLinks(html: string, base: string): string[] {
  const found: { href: string; score: number }[] = []
  for (const tag of html.match(/<link\b[^>]*>/gi) ?? []) {
    const attr = (name: string): string => tag.match(new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i'))?.slice(1).find((x) => x !== undefined) ?? ''
    const rel = attr('rel').toLowerCase().split(/\s+/)
    const href = attr('href')
    if (!href || !(rel.includes('icon') || rel.includes('apple-touch-icon'))) continue
    const size = Math.max(0, ...attr('sizes').split(/\s+/).map((s) => parseInt(s, 10) || 0))
    const svg = /\.svg(\?|$)/i.test(href) || attr('type').includes('svg')
    const score = svg ? 1000 : rel.includes('apple-touch-icon') ? 180 : size || 16
    try {
      found.push({ href: new URL(href, base).href, score })
    } catch {
      /* an href that isn't one */
    }
  }
  return found.sort((a, b) => b.score - a.score).map((x) => x.href)
}

/** What an image is, read from its first bytes — a server's word for it (`text/plain` for an .ico) is not trusted. */
export function imageType(bytes: Uint8Array): string | null {
  const at = (i: number, ...xs: number[]): boolean => xs.every((x, k) => bytes[i + k] === x)
  if (at(0, 0x89, 0x50, 0x4e, 0x47)) return 'image/png'
  if (at(0, 0x00, 0x00, 0x01, 0x00)) return 'image/x-icon'
  if (at(0, 0x47, 0x49, 0x46, 0x38)) return 'image/gif'
  if (at(0, 0xff, 0xd8, 0xff)) return 'image/jpeg'
  if (at(0, 0x52, 0x49, 0x46, 0x46) && at(8, 0x57, 0x45, 0x42, 0x50)) return 'image/webp'
  const head = new TextDecoder().decode(bytes.slice(0, 512)).trimStart().toLowerCase()
  if (head.startsWith('<svg') || (head.startsWith('<?xml') && head.includes('<svg'))) return 'image/svg+xml'
  return null
}

/** A body read up to `cap` bytes, in time; null past either. */
async function fetchCapped(url: string, cap: number): Promise<{ bytes: Uint8Array; url: string } | null> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT), redirect: 'follow', headers: { 'user-agent': 'Mozilla/5.0 Jarvis' } })
    if (!res.ok || !res.body) return null
    if (Number(res.headers.get('content-length') ?? 0) > cap) return null
    const reader = res.body.getReader()
    const parts: Uint8Array[] = []
    let size = 0
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > cap) {
        void reader.cancel()
        return null
      }
      parts.push(value)
    }
    const bytes = new Uint8Array(size)
    let at = 0
    for (const p of parts) (bytes.set(p, at), (at += p.byteLength))
    return { bytes, url: res.url || url }
  } catch {
    return null
  }
}

/** The first of these addresses that is an image, as a data URL. */
async function firstImage(urls: string[]): Promise<string | null> {
  for (const u of urls) {
    const got = await fetchCapped(u, ICON_CAP)
    const type = got && got.bytes.byteLength > 0 ? imageType(got.bytes) : null
    if (got && type) return `data:${type};base64,${Buffer.from(got.bytes).toString('base64')}`
  }
  return null
}

/** One host's icon, asked of the network: its page's icons, then its `/favicon.ico`; then the same of its parent. */
async function lookUp(host: string): Promise<string | null> {
  for (const origin of originsOf(host)) {
    const page = await fetchCapped(`${origin}/`, PAGE_CAP)
    const links = page ? iconLinks(new TextDecoder().decode(page.bytes), page.url) : []
    const icon = await firstImage([...links.slice(0, 3), `${origin}/favicon.ico`])
    if (icon) return icon
  }
  return null
}

const asking = new Map<string, Promise<string | null>>()

/** A server's icon by its address, kept under `dir`: a data URL, or null for none (a command, an address with no icon). */
export function serverIcon(dir: string, address: string): Promise<string | null> {
  let host: string
  try {
    const u = new URL(address)
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return Promise.resolve(null)
    host = u.hostname.toLowerCase()
  } catch {
    return Promise.resolve(null)
  }
  const file = join(dir, `${host.replace(/[^a-z0-9.-]/g, '_')}.json`)
  try {
    const kept = JSON.parse(readFileSync(file, 'utf8')) as { at: number; icon: string | null }
    if (Date.now() - kept.at < (kept.icon ? KEPT : MISS_KEPT)) return Promise.resolve(kept.icon)
  } catch {
    /* never asked, or unreadable: asked again */
  }
  const pending = asking.get(host)
  if (pending) return pending
  const ask = lookUp(host)
    .then((icon) => {
      try {
        mkdirSync(dir, { recursive: true })
        writeFileSync(file, JSON.stringify({ at: Date.now(), icon }))
      } catch {
        /* not kept: asked again next time */
      }
      return icon
    })
    .finally(() => asking.delete(host))
  asking.set(host, ask)
  return ask
}
