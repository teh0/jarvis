import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { changedSinceImport, figmaUrl, pageKey, type FigmaMap, type FigmaView } from '../shared/designFigma.js'

/**
 * The Design page's pages that live in Figma (shared/designFigma.ts): Figma asked, with the person's token for the
 * file, when the file last changed and whether each linked page is still there (`GET /v1/files/:key/nodes?ids=…
 * &depth=1`, or `GET /v1/files/:key?depth=1` with no page), then a picture of each (`GET /v1/images/:key?ids=…`). The
 * pictures are kept in Jarvis's data folder, named by the file, the page and the file's last change: drawn again only
 * when the file moved. Nothing written in the project.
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

/** A page's picture: the page, then the file's last change. */
export const thumbName = (file: string, node: string, lastModified: string): string => `${hash(`${file}|${node}`)}-${hash(lastModified)}.png`
export const THUMB = /^[0-9a-f]{16}-[0-9a-f]{16}\.png$/

type FileFacts = { lastModified: string | null; present: Set<string> }
const facts = new Map<string, { at: number; ids: string; value: FileFacts }>()

/** What Figma says of a file and these pages, kept a minute. Throws `forbidden` or `network`. */
async function factsOf(file: string, ids: string[], token: string, fetchFn: FigmaFetch, now: number): Promise<FileFacts> {
  const asked = [...ids].sort().join(',')
  const kept = facts.get(file)
  if (kept && kept.ids === asked && now - kept.at < FRESH) return kept.value
  const url = ids.length > 0 ? `${API}/files/${file}/nodes?ids=${encodeURIComponent(asked)}&depth=1` : `${API}/files/${file}?depth=1`
  const r = await fetchFn(url, { headers: { 'X-Figma-Token': token } }).catch(() => null)
  if (!r) throw new Error('network')
  if (r.status === 401 || r.status === 403) throw new Error('forbidden')
  // A file gone, or never shared with this account: every page of it is missing.
  if (r.status === 404) return { lastModified: null, present: new Set() }
  if (r.status !== 200) throw new Error('network')
  const body = (await r.json().catch(() => null)) as { lastModified?: unknown; nodes?: Record<string, unknown> } | null
  const present = new Set(Object.entries(body?.nodes ?? {}).flatMap(([id, n]) => (n ? [id] : [])))
  const value = { lastModified: typeof body?.lastModified === 'string' ? body.lastModified : null, present }
  facts.set(file, { at: now, ids: asked, value })
  return value
}

/** The pictures of these pages not drawn yet for this state of the file: asked of Figma, kept; a refusal leaves none. */
async function drawThumbs(file: string, nodes: string[], lastModified: string, token: string, fetchFn: FigmaFetch, dir: string): Promise<void> {
  const r = await fetchFn(`${API}/images/${file}?ids=${encodeURIComponent(nodes.join(','))}&format=png&scale=0.25`, { headers: { 'X-Figma-Token': token } }).catch(() => null)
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
    // The page's earlier pictures go: one per page.
    for (const old of names) if (old !== name && old.startsWith(name.slice(0, 17))) rmSync(join(dir, old), { force: true })
  }
}

/**
 * The linked pages as Figma has them now: each one's picture (`atelier://figma-thumb/<name>`), whether it was deleted,
 * its address in Figma; the web connection that opens the file signed in; whether it changed since the tokens' import.
 */
export async function readFigmaView(map: FigmaMap, deps: { tokenFor: TokenFor; fetch: FigmaFetch; data: string; now?: number }): Promise<FigmaView> {
  const dir = join(deps.data, FOLDER)
  const nodes = [...new Set(Object.values(map.pages).map((p) => p.node))]
  const pages: FigmaView['pages'] = Object.fromEntries(nodes.map((node) => [pageKey({ file: map.file, node }), { thumb: null, missing: false, url: figmaUrl(map.file, node) }]))
  const access = deps.tokenFor(map.file)
  const view = (state: FigmaView['state'], changed = false): FigmaView => ({ state, pages, partition: access?.partition ?? null, changed })
  if (!access) return view('noToken')
  let f: FileFacts
  try {
    f = await factsOf(map.file, nodes, access.token, deps.fetch, deps.now ?? Date.now())
  } catch (e) {
    return view((e as Error).message === 'forbidden' ? 'forbidden' : 'network')
  }
  const stamp = f.lastModified
  for (const node of nodes) pages[pageKey({ file: map.file, node })].missing = !stamp || !f.present.has(node)
  if (stamp) {
    const there = nodes.filter((n) => f.present.has(n))
    const toDraw = there.filter((n) => !existsSync(join(dir, thumbName(map.file, n, stamp))))
    if (toDraw.length > 0) await drawThumbs(map.file, toDraw, stamp, access.token, deps.fetch, dir)
    for (const n of there) if (existsSync(join(dir, thumbName(map.file, n, stamp)))) pages[pageKey({ file: map.file, node: n })].thumb = `atelier://figma-thumb/${thumbName(map.file, n, stamp)}`
  }
  return view('ok', changedSinceImport(map.importedAt, stamp))
}

/** `atelier://figma-thumb/<name>`: a page's picture, from Jarvis's data folder. */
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
