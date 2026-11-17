/**
 * A design that lives in Figma (skills/design/figma.md, docs/design/canvas.md « Figma »): the session maps the file's
 * frames to the deliverables in `canvas.json`'s `figma` block — links only, the file key and node ids —, and the
 * Design page draws them from Figma, live. No copy in the repo but the tokens, whose import time is kept beside the map
 * so the page can say when the file changed since. Pure: main reads the manifest and asks Figma, this reads the facts.
 */

/** A frame of a Figma file linked to a deliverable. */
export type FigmaLink = { file: string; node: string; title: string }

/** `canvas.json`'s `figma`: the file, each deliverable's frames, and when the tokens were taken from it. */
export type FigmaMap = {
  file: string
  name: string
  /** by deliverable id, in the order the session gave */
  frames: Record<string, FigmaLink[]>
  /** ISO time of the tokens' import, null when none was */
  importedAt: string | null
}

/** What Figma says of the linked frames now (main/designFigma.ts), by `linkKey`. */
export type FigmaView = {
  /** `ok`, or why nothing could be asked: no account holds a token for the file, the token refused, Figma unreachable */
  state: 'ok' | 'noToken' | 'forbidden' | 'network'
  frames: Record<string, { thumb: string | null; missing: boolean; url: string; partition: string | null }>
  /** the tokens were imported before the file's last change */
  changed: boolean
}

const KEY = /^[A-Za-z0-9]+$/
/** A node id as Figma writes it (`12:34`, an instance's `I5:6;7:8`); a link's `12-34` taken as `12:34`. */
const NODE = /^I?\d+:\d+(?:;\d+:\d+)*$/
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const text = (v: unknown): string => (typeof v === 'string' ? v.trim() : '')

/** The `figma` block of a `canvas.json`'s text: null without one, or without a readable file key. */
export function readFigmaMap(manifest: string | null): FigmaMap | null {
  let data: unknown
  try {
    data = manifest === null ? null : JSON.parse(manifest)
  } catch {
    return null
  }
  const f = isObject(data) && isObject(data.figma) ? data.figma : null
  const file = text(f?.file)
  if (!f || !KEY.test(file)) return null
  const frames: Record<string, FigmaLink[]> = {}
  if (isObject(f.frames))
    for (const [id, list] of Object.entries(f.frames)) {
      if (!Array.isArray(list)) continue
      const links = list.flatMap((l): FigmaLink[] => {
        const node = text(isObject(l) ? l.node : l).replace(/-/g, ':')
        const own = isObject(l) ? text(l.file) : ''
        if (!NODE.test(node) || (own && !KEY.test(own))) return []
        return [{ file: own || file, node, title: (isObject(l) && text(l.title)) || node }]
      })
      if (links.length > 0) frames[id] = links
    }
  const at = text(isObject(f.tokens) ? f.tokens.importedAt : '')
  return { file, name: text(f.name), frames, importedAt: at && !Number.isNaN(Date.parse(at)) ? at : null }
}

/** A frame's key in a `FigmaView`. */
export const linkKey = (l: Pick<FigmaLink, 'file' | 'node'>): string => `${l.file}/${l.node}`

/** The frame in Figma's editor, as a link to it is written (`node-id=12-34`). */
export const figmaFrameUrl = (file: string, node: string): string => `https://www.figma.com/design/${file}/?node-id=${encodeURIComponent(node.replace(/:/g, '-'))}`

/** Has the file changed since the tokens were taken from it? Never when either date is unknown. */
export function changedSinceImport(importedAt: string | null, lastModified: string | null | undefined): boolean {
  const a = importedAt ? Date.parse(importedAt) : NaN
  const b = lastModified ? Date.parse(lastModified) : NaN
  return !Number.isNaN(a) && !Number.isNaN(b) && b > a
}
