import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { changedSinceImport, figmaFrameUrl, linkKey, type FigmaLink, type FigmaMap, type FigmaView } from '../shared/designFigma.js'

/**
 * The Design page's frames that live in Figma (shared/designFigma.ts): Figma asked, with the person's token for the
 * file, whether each frame is still there and when the file last changed (`GET /v1/files/:key/nodes?ids=…&depth=1`),
 * then a picture of each (`GET /v1/images/:key?ids=…`). The pictures are kept in Jarvis's data folder, named by the
 * file, the node and the file's last change: drawn again only when the file moved. Nothing written in the project.
 */

/** `fetch`, injected: the tests simulate Figma. */
export type FigmaFetch = (url: string, init: { headers: Record<string, string> }) => Promise<{ status: number; json(): Promise<unknown>; arrayBuffer(): Promise<ArrayBuffer> }>

/** The token to read a file with, and the web connection of its account (signed in to figma.com); null without one. */
export type TokenFor = (file: string) => { token: string; partition: string } | null

const API = 'https://api.figma.com/v1'
const FOLDER = 'figma-thumbs'
/** Figma's answer about a file is kept that long: the page re-reads its index at every change of the project. */
const FRESH = 60_000
const hash = (s: string): string => createHash('sha1').update(s).digest('hex').slice(0, 16)

/** A frame's picture: the frame, then the file's last change. */
export const thumbName = (file: string, node: string, lastModified: string): string => `${hash(`${file}|${node}`)}-${hash(lastModified)}.png`
export const THUMB = /^[0-9a-f]{16}-[0-9a-f]{16}\.png$/

type FileFacts = { lastModified: string | null; present: Set<string> }
const facts = new Map<string, { at: number; ids: string; value: FileFacts }>()

/** What Figma says of a file and these frames, kept a minute. Throws `forbidden` or `network`. */
async function factsOf(file: string, ids: string[], token: string, fetchFn: FigmaFetch, now: number): Promise<FileFacts> {
  const asked = [...ids].sort().join(',')
  const kept = facts.get(file)
  if (kept && kept.ids === asked && now - kept.at < FRESH) return kept.value
  const url = ids.length > 0 ? `${API}/files/${file}/nodes?ids=${encodeURIComponent(asked)}&depth=1` : `${API}/files/${file}?depth=1`
  const r = await fetchFn(url, { headers: { 'X-Figma-Token': token } }).catch(() => null)
  if (!r) throw new Error('network')
  if (r.status === 401 || r.status === 403) throw new Error('forbidden')
  // A file gone, or never shared with this account: every frame of it is missing.
  if (r.status === 404) return { lastModified: null, present: new Set() }
  if (r.status !== 200) throw new Error('network')
  const body = (await r.json().catch(() => null)) as { lastModified?: unknown; nodes?: Record<string, unknown> } | null
  const present = new Set(Object.entries(body?.nodes ?? {}).flatMap(([id, n]) => (n ? [id] : [])))
  const value = { lastModified: typeof body?.lastModified === 'string' ? body.lastModified : null, present }
  facts.set(file, { at: now, ids: asked, value })
  return value
}

/** The pictures of these frames not drawn yet for this state of the file: asked of Figma, kept; a refusal leaves none. */
async function drawThumbs(file: string, nodes: string[], lastModified: string, token: string, fetchFn: FigmaFetch, dir: string): Promise<void> {
  const r = await fetchFn(`${API}/images/${file}?ids=${encodeURIComponent(nodes.join(','))}&format=png&scale=0.5`, { headers: { 'X-Figma-Token': token } }).catch(() => null)
  if (!r || r.status !== 200) return
  const images = ((await r.json().catch(() => null)) as { images?: Record<string, string | null> } | null)?.images ?? {}
  mkdirSync(dir, { recursive: true })
  const names = readdirSync(dir)
  for (const node of nodes) {
    const src = images[node]
    if (!src) continue
    const got = await fetchFn(src, { headers: {} }).catch(() => null)
    if (!got || got.status !== 200) continue
    const name = thumbName(file, node, lastModified)
    writeFileSync(join(dir, name), Buffer.from(await got.arrayBuffer()))
    // The frame's earlier pictures go: one per frame.
    for (const old of names) if (old !== name && old.startsWith(name.slice(0, 17))) rmSync(join(dir, old), { force: true })
  }
}

/**
 * The linked frames as Figma has them now: each one's picture (`atelier://figma-thumb/<name>`), whether it was deleted,
 * its address in Figma and the web connection that opens it; whether the file changed since the tokens' import.
 */
export async function readFigmaView(map: FigmaMap, deps: { tokenFor: TokenFor; fetch: FigmaFetch; data: string; now?: number }): Promise<FigmaView> {
  const dir = join(deps.data, FOLDER)
  const links: FigmaLink[] = Object.values(map.frames).flat()
  const files = [...new Set([map.file, ...links.map((l) => l.file)])]
  const frames: FigmaView['frames'] = {}
  let state: FigmaView['state'] = 'ok'
  let changed = false
  for (const file of files) {
    const mine = links.filter((l) => l.file === file)
    const access = deps.tokenFor(file)
    for (const l of mine) frames[linkKey(l)] = { thumb: null, missing: false, url: figmaFrameUrl(l.file, l.node), partition: access?.partition ?? null }
    if (!access) {
      state = 'noToken'
      continue
    }
    let f: FileFacts
    try {
      f = await factsOf(file, [...new Set(mine.map((l) => l.node))], access.token, deps.fetch, deps.now ?? Date.now())
    } catch (e) {
      state = (e as Error).message === 'forbidden' ? 'forbidden' : 'network'
      continue
    }
    if (file === map.file) changed = changedSinceImport(map.importedAt, f.lastModified)
    if (!f.lastModified) {
      for (const l of mine) frames[linkKey(l)].missing = true
      continue
    }
    const stamp = f.lastModified
    const there = mine.filter((l) => f.present.has(l.node))
    for (const l of mine) frames[linkKey(l)].missing = !f.present.has(l.node)
    const toDraw = [...new Set(there.filter((l) => !existsSync(join(dir, thumbName(file, l.node, stamp)))).map((l) => l.node))]
    if (toDraw.length > 0) await drawThumbs(file, toDraw, stamp, access.token, deps.fetch, dir)
    for (const l of there) if (existsSync(join(dir, thumbName(file, l.node, stamp)))) frames[linkKey(l)].thumb = `atelier://figma-thumb/${thumbName(file, l.node, stamp)}`
  }
  return { state, frames, changed }
}

/** `atelier://figma-thumb/<name>`: a frame's picture, from Jarvis's data folder. */
export function figmaThumbResponse(data: string, name: string): Response {
  if (!THUMB.test(name)) return new Response('', { status: 404 })
  try {
    return new Response(readFileSync(join(data, FOLDER, name)) as unknown as BodyInit, { headers: { 'content-type': 'image/png' } })
  } catch {
    return new Response('', { status: 404 })
  }
}

/** Forget what Figma said, for the tests. */
export const forgetFigmaFacts = (): void => facts.clear()
