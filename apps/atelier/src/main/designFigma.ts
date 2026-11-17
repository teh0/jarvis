import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileKeyOf } from '../shared/figma.js'
import { changedSinceImport, type FigmaEntry, type FigmaImport, type FigmaView } from '../shared/designFigma.js'

/**
 * The project's Figma files on the Design page (shared/designFigma.ts): Figma asked, with the person's token for each,
 * when it last changed and its picture (`GET /v1/files/:key?depth=1`: `lastModified`, `thumbnailUrl`). The pictures are
 * kept in Jarvis's data folder, named by the file and its last change: fetched again only when the file moved. Nothing
 * written in the project; the token never leaves main.
 */

/** `fetch`, injected: the tests simulate Figma. */
export type FigmaFetch = (url: string, init: { headers: Record<string, string> }) => Promise<{ status: number; json(): Promise<unknown>; arrayBuffer(): Promise<ArrayBuffer> }>

/** The token to read a file with, and the web connection of its account (signed in to figma.com); null without one. */
export type TokenFor = (file: string) => { token: string; partition: string } | null

const API = 'https://api.figma.com/v1'
const FOLDER = 'figma-thumbs'
/** Figma's answer about a file is kept that long: the page reads its index again at every change of the project. */
const FRESH = 60_000
const hash = (s: string): string => createHash('sha1').update(s).digest('hex').slice(0, 16)

/** A file's picture: the file, then its last change. */
export const thumbName = (file: string, lastModified: string): string => `${hash(file)}-${hash(lastModified)}.png`
export const THUMB = /^[0-9a-f]{16}-[0-9a-f]{16}\.png$/

type Facts = { lastModified: string | null; thumbnailUrl: string | null }
const facts = new Map<string, { at: number; value: Facts }>()

/** What Figma says of a file, kept a minute. Throws `forbidden` or `network`; a file Figma doesn't know has no date. */
async function factsOf(file: string, token: string, fetchFn: FigmaFetch, now: number): Promise<Facts> {
  const kept = facts.get(file)
  if (kept && now - kept.at < FRESH) return kept.value
  const r = await fetchFn(`${API}/files/${file}?depth=1`, { headers: { 'X-Figma-Token': token } }).catch(() => null)
  if (!r) throw new Error('network')
  if (r.status === 401 || r.status === 403) throw new Error('forbidden')
  if (r.status !== 200 && r.status !== 404) throw new Error('network')
  const body = r.status === 200 ? ((await r.json().catch(() => null)) as { lastModified?: unknown; thumbnailUrl?: unknown } | null) : null
  const value = { lastModified: typeof body?.lastModified === 'string' ? body.lastModified : null, thumbnailUrl: typeof body?.thumbnailUrl === 'string' ? body.thumbnailUrl : null }
  facts.set(file, { at: now, value })
  return value
}

/** The file's picture for this state of it: kept, or fetched from the address Figma gave and kept, its older one gone. */
async function thumbOf(file: string, f: Facts, fetchFn: FigmaFetch, dir: string): Promise<string | null> {
  if (!f.lastModified) return null
  const name = thumbName(file, f.lastModified)
  if (!existsSync(join(dir, name))) {
    if (!f.thumbnailUrl) return null
    const got = await fetchFn(f.thumbnailUrl, { headers: {} }).catch(() => null)
    if (!got || got.status !== 200) return null
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, name), Buffer.from(await got.arrayBuffer()))
    for (const old of readdirSync(dir)) if (old !== name && old.startsWith(name.slice(0, 17))) rmSync(join(dir, old), { force: true })
  }
  return `atelier://figma-thumb/${name}`
}

/** The project's Figma files as Figma has them now, and whether the tokens' file changed since their import. */
export async function readFigmaView(entries: FigmaEntry[], imported: FigmaImport | null, deps: { tokenFor: TokenFor; fetch: FigmaFetch; data: string; now?: number }): Promise<FigmaView> {
  const dir = join(deps.data, FOLDER)
  let tokensChanged = false
  const files: FigmaView['files'] = []
  for (const e of entries) {
    const file = fileKeyOf(e.url)
    const access = file ? deps.tokenFor(file) : null
    const shown = { ...e, thumb: null, missing: false, partition: access?.partition ?? null }
    if (!access) {
      files.push({ ...shown, state: 'noToken' })
      continue
    }
    try {
      const f = await factsOf(file, access.token, deps.fetch, deps.now ?? Date.now())
      // The file as a whole, not its tokens: what Figma tells without Enterprise. Its variables
      // (`/variables/local`) are Enterprise only; its styles' `updated_at` (`/files/:key/styles`) only covers styles
      // published to a team library and needs the `library_content:read` scope Jarvis's tokens don't ask
      // (TOKEN_SCOPES) — so any change of the file counts, and the card says « a bougé — à vérifier », never « changed ».
      if (imported?.file === file && changedSinceImport(imported.importedAt, f.lastModified)) tokensChanged = true
      files.push({ ...shown, state: 'ok', missing: !f.lastModified, thumb: await thumbOf(file, f, deps.fetch, dir) })
    } catch (err) {
      files.push({ ...shown, state: (err as Error).message === 'forbidden' ? 'forbidden' : 'network' })
    }
  }
  return { files, tokensChanged }
}

/** `atelier://figma-thumb/<name>`: a file's picture, from Jarvis's data folder. */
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
