/**
 * A design that lives in Figma (skills/design/figma.md, docs/design/canvas.md « A design in Figma »): `canvas.json`'s
 * `figma` block names the project's Figma file and, optionally, one page of it per deliverable — never a frame, which
 * designers move and duplicate: a session finds a screen's frame by its name when it touches it. The Design page shows
 * each page from Figma, live, and opens it there. No copy in the repo but the tokens, whose import time is kept beside so
 * the page can say when the file changed since. Pure: main reads the manifest and asks Figma, this reads the facts.
 */

/** A page of the project's Figma file, linked to a deliverable. */
export type FigmaPage = { file: string; node: string }

/** `canvas.json`'s `figma`: the file, a page per deliverable, and when the tokens were taken from it. */
export type FigmaMap = {
  file: string
  /** the file's address as the person gave it; built from its key when absent */
  url: string
  name: string
  /** by deliverable id: its page's node id */
  pages: Record<string, FigmaPage>
  /** ISO time of the tokens' import, null when none was */
  importedAt: string | null
}

/** What Figma says now of the linked pages (main/designFigma.ts), by `pageKey`, and of the file. */
export type FigmaView = {
  /** `ok`, or why nothing could be asked: no account holds a token for the file, the token refused, Figma unreachable */
  state: 'ok' | 'noToken' | 'forbidden' | 'network'
  pages: Record<string, { thumb: string | null; missing: boolean; url: string }>
  /** the web connection of the account that reads the file (signed in to figma.com), to open it there */
  partition: string | null
  /** the tokens were imported before the file's last change */
  changed: boolean
}

const KEY = /^[A-Za-z0-9]+$/
/** A page's node id as Figma writes it (`12:34`); a link's `12-34` taken as `12:34`. */
const NODE = /^\d+:\d+$/
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const text = (v: unknown): string => (typeof v === 'string' ? v.trim() : '')

/** The file key of a figma.com link (`/design/<key>/…`, `/file/<key>/…`); empty otherwise. */
const keyOfUrl = (url: string): string => {
  try {
    const u = new URL(url)
    return /(^|\.)figma\.com$/.test(u.hostname) ? (/^\/(?:design|file)\/([A-Za-z0-9]+)/.exec(u.pathname)?.[1] ?? '') : ''
  } catch {
    return ''
  }
}

/** A node in Figma's editor, as a link to it is written (`node-id=12-34`); the file alone without one. */
export const figmaUrl = (file: string, node?: string): string =>
  `https://www.figma.com/design/${file}/${node ? `?node-id=${encodeURIComponent(node.replace(/:/g, '-'))}` : ''}`

/** The `figma` block of a `canvas.json`'s text: null without one, or without a file key (given, or in its link). */
export function readFigmaMap(manifest: string | null): FigmaMap | null {
  let data: unknown
  try {
    data = manifest === null ? null : JSON.parse(manifest)
  } catch {
    return null
  }
  const f = isObject(data) && isObject(data.figma) ? data.figma : null
  if (!f) return null
  const url = keyOfUrl(text(f.url)) ? text(f.url) : ''
  const file = text(f.file) || keyOfUrl(url)
  if (!KEY.test(file)) return null
  const pages: Record<string, FigmaPage> = {}
  if (isObject(f.pages))
    for (const [id, page] of Object.entries(f.pages)) {
      const node = text(page).replace(/-/g, ':')
      if (NODE.test(node)) pages[id] = { file, node }
    }
  const at = text(isObject(f.tokens) ? f.tokens.importedAt : '')
  return { file, url: url || figmaUrl(file), name: text(f.name), pages, importedAt: at && !Number.isNaN(Date.parse(at)) ? at : null }
}

/** A page's key in a `FigmaView`. */
export const pageKey = (p: FigmaPage): string => `${p.file}/${p.node}`

/** Has the file changed since the tokens were taken from it? Never when either date is unknown. */
export function changedSinceImport(importedAt: string | null, lastModified: string | null | undefined): boolean {
  const a = importedAt ? Date.parse(importedAt) : NaN
  const b = lastModified ? Date.parse(lastModified) : NaN
  return !Number.isNaN(a) && !Number.isNaN(b) && b > a
}
