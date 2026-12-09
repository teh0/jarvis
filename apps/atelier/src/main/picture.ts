import { lookup } from 'node:dns/promises'
import { readFile, realpath, stat } from 'node:fs/promises'
import { BlockList, isIP } from 'node:net'
import { sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { MAX_GALLERY_BYTES } from '../shared/gallery.mjs'

/**
 * A picture's bytes where the conversation showed it, for the person to keep it in a mission's gallery
 * (main/index.ts, `gallery:keep`). The address comes from a conversation, which agents write: what a click can read is
 * bounded to what that conversation can show, and never more than a kept picture holds (`MAX_GALLERY_BYTES`), checked
 * before the bytes are read rather than after.
 */

/** What a read may reach: the folders a conversation's pictures live in, and Jarvis's own addresses (`atelier://`). */
export type PictureReach = {
  /**
   * The folders a picture on the Mac may be read from: the mission's project, its worktrees, Jarvis's data folder (its
   * sessions' folders) and the temporary folders agents drop captures in. A path elsewhere — a key, a document, the
   * rest of the disk — is refused even if an agent wrote it as a picture's address.
   */
  folders: string[]
  /** Jarvis's own addresses, read through its protocol (`net.fetch`), which already bounds what each gives. */
  internal: (src: string) => Promise<Response>
  /** the web; `fetch` by default */
  fetch?: typeof fetch
  /** how long the web may take, 15 s by default */
  timeoutMs?: number
}

const TOO_BIG = 'Refused: the picture is over 15 MB.'
const MAX_REDIRECTS = 3

/**
 * The addresses a web picture may not come from: the Mac itself and the private networks around it (a router's page, a
 * development server, a cloud's metadata service). A conversation has no reason to show a picture from there that the
 * person would keep, and a click must not become a request into the local network.
 */
const PRIVATE = new BlockList()
for (const [net, bits] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.168.0.0', 16], ['224.0.0.0', 3]] as const)
  PRIVATE.addSubnet(net, bits, 'ipv4')
for (const [net, bits] of [['::', 127], ['fc00::', 7], ['fe80::', 10], ['ff00::', 8]] as const) PRIVATE.addSubnet(net, bits, 'ipv6')

/** Whether an IP address is the Mac's or a private network's, an IPv4 written as IPv6 (`::ffff:10.0.0.1`) as itself. */
export function isPrivateAddress(ip: string): boolean {
  const v4 = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip)?.[1]
  if (v4) return PRIVATE.check(v4, 'ipv4')
  const family = isIP(ip)
  return family === 0 || PRIVATE.check(ip, family === 4 ? 'ipv4' : 'ipv6')
}

/** Refuses a web address whose host is, or resolves to, the Mac or a private network. */
async function checkHost(url: URL): Promise<void> {
  const host = url.hostname.replace(/^\[|\]$/g, '')
  const addresses = isIP(host) ? [host] : (await lookup(host, { all: true })).map((a) => a.address)
  if (addresses.length === 0 || addresses.some(isPrivateAddress)) throw new Error(`Refused: ${url.host} is on this Mac or a private network.`)
}

/** A response's body, read until the cap and no further: its announced length first, then what actually arrives. */
async function cappedBody(r: Response): Promise<Uint8Array> {
  if (Number(r.headers.get('content-length') ?? 0) > MAX_GALLERY_BYTES) {
    await r.body?.cancel()
    throw new Error(TOO_BIG)
  }
  if (!r.body) return new Uint8Array(await r.arrayBuffer())
  const reader = r.body.getReader()
  const chunks: Uint8Array[] = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.length
    if (size > MAX_GALLERY_BYTES) {
      await reader.cancel()
      throw new Error(TOO_BIG)
    }
    chunks.push(value)
  }
  const bytes = new Uint8Array(size)
  let at = 0
  for (const c of chunks) {
    bytes.set(c, at)
    at += c.length
  }
  return bytes
}

/** Whether a resolved path is one of the folders, or inside one. */
const within = (path: string, folders: string[]): boolean => folders.some((f) => path === f || path.startsWith(f.endsWith(sep) ? f : f + sep))

/** A picture on the Mac, inside the reachable folders once its links are followed, and no bigger than the cap. */
async function localPicture(src: string, folders: string[]): Promise<Uint8Array> {
  const path = await realpath(src.startsWith('file://') ? fileURLToPath(src) : src).catch(() => {
    throw new Error(`Unreadable picture: ${src}`)
  })
  const roots = (await Promise.all(folders.filter(Boolean).map((f) => realpath(f).catch(() => '')))).filter(Boolean)
  if (!within(path, roots)) throw new Error(`Refused: ${src} is outside the folders this conversation can show.`)
  const s = await stat(path)
  if (!s.isFile()) throw new Error(`Unreadable picture: ${src}`)
  if (s.size > MAX_GALLERY_BYTES) throw new Error(TOO_BIG)
  return new Uint8Array(await readFile(path))
}

/** A picture written in its address (`data:`), measured before it is decoded. */
function dataPicture(src: string): Uint8Array {
  const comma = src.indexOf(',')
  if (comma < 0) throw new Error('Unreadable picture: a data address without its data.')
  const head = src.slice(5, comma)
  const body = src.slice(comma + 1)
  const base64 = /;base64$/i.test(head)
  // Base64 writes three bytes in four characters: what it holds is known from its length alone.
  if ((base64 ? Math.floor((body.length * 3) / 4) : body.length) > MAX_GALLERY_BYTES) throw new Error(TOO_BIG)
  return new Uint8Array(base64 ? Buffer.from(body, 'base64') : Buffer.from(decodeURIComponent(body), 'latin1'))
}

/** A picture on the web, from a public host, redirections followed and checked one by one, in a bounded time. */
async function webPicture(src: string, reach: PictureReach): Promise<Uint8Array> {
  const signal = AbortSignal.timeout(reach.timeoutMs ?? 15_000)
  let url = new URL(src)
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    if (!/^https?:$/.test(url.protocol)) throw new Error(`Unreadable picture: ${url.href}`)
    await checkHost(url)
    const r = await (reach.fetch ?? fetch)(url, { signal, redirect: 'manual' })
    const next = r.status >= 300 && r.status < 400 ? r.headers.get('location') : null
    if (next) {
      await r.body?.cancel()
      url = new URL(next, url)
      continue
    }
    if (!r.ok) throw new Error(`Unreadable picture (${r.status}): ${src}`)
    return cappedBody(r)
  }
  throw new Error(`Unreadable picture: ${src} redirects too many times.`)
}

/** A picture's bytes where the conversation showed it: a file on the Mac, a data address, Jarvis's own address, the web. */
export async function pictureAt(src: string, reach: PictureReach): Promise<Uint8Array> {
  if (src.startsWith('/') || src.startsWith('file://')) return localPicture(src, reach.folders)
  if (src.startsWith('data:')) return dataPicture(src)
  if (src.startsWith('atelier:')) {
    const r = await reach.internal(src)
    if (!r.ok) throw new Error(`Unreadable picture (${r.status}): ${src}`)
    return cappedBody(r)
  }
  if (/^https?:/.test(src)) return webPicture(src, reach)
  throw new Error(`Unreadable picture: ${src}`)
}

/** A picture's kind by its first bytes, as its file's extension: what a data address or Jarvis's own address doesn't say. */
function sniffed(b: Uint8Array): string {
  const starts = (...xs: number[]): boolean => xs.every((x, i) => b[i] === x)
  if (starts(0x89, 0x50, 0x4e, 0x47)) return 'png'
  if (starts(0xff, 0xd8, 0xff)) return 'jpg'
  if (starts(0x47, 0x49, 0x46)) return 'gif'
  if (starts(0x52, 0x49, 0x46, 0x46) && b[8] === 0x57 && b[9] === 0x45) return 'webp'
  if (/^\s*(<\?xml[^>]*>\s*)?<svg\b/i.test(Buffer.from(b.subarray(0, 256)).toString('utf8'))) return 'svg'
  return 'png'
}

/**
 * The name a picture is proposed under when the person downloads it: its own file's name when its address has one, else
 * what it shows (its title) with its kind's extension.
 */
export function pictureName(src: string, title: string, bytes: Uint8Array): string {
  const ext = sniffed(bytes)
  let own = ''
  try {
    const path = src.startsWith('/') ? src : /^(file|https?):/.test(src) ? new URL(src).pathname : src.startsWith('atelier:') ? (new URL(src).searchParams.get('path') ?? '') : ''
    own = decodeURIComponent(path.split('/').pop() ?? '')
  } catch {
    own = ''
  }
  if (/\.(png|jpe?g|gif|webp|svg|avif|heic)$/i.test(own)) return own
  const base = (own.replace(/\.[^.]*$/, '') || title).replace(/[/\\:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'image'
  return `${base}.${ext}`
}
