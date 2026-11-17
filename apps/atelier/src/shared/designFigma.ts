/**
 * A project's Figma files on its Design page (skills/design/figma.md, docs/design/canvas.md « A design in Figma »).
 * Their links live in one place, the foundation's `jarvis.yaml` (`figma:` entries: name, url, note — the note, in the
 * person's words, says what the file is to the project: the validated design, or the current app a redesign starts
 * from; free text, never a kind). The Design page shows each from Figma, live, and opens it there. No copy in the repo
 * but the tokens, whose import is stamped in `tokens.json` so the page can say when the file changed since. Pure: main
 * reads the files and asks Figma, this reads the facts.
 */

/** A `jarvis.yaml` entry of `figma:`. */
export type FigmaEntry = { name: string; url: string; note: string }

/** Where the tokens came from: `tokens.json`'s `$extensions["jarvis.figma"]`, written by `design-tokens`. */
export type FigmaImport = { file: string; importedAt: string }

/** What Figma says now of the project's files (main/designFigma.ts), in the order of `jarvis.yaml`. */
export type FigmaView = {
  files: (FigmaEntry & {
    /** `ok`, or why nothing could be asked: no account holds a token for it, the token refused, Figma unreachable */
    state: 'ok' | 'noToken' | 'forbidden' | 'network'
    /** its picture (`atelier://figma-thumb/<name>`), null until Figma gave one */
    thumb: string | null
    /** Figma doesn't know it (deleted, or not shared with the account) */
    missing: boolean
    /** the web connection of the account that reads it (signed in to figma.com), to open it there */
    partition: string | null
  })[]
  /** the tokens were imported from one of them before its last change — of the file, any change: to check, not a sure change of the tokens */
  tokensChanged: boolean
}

const KEY = /^[A-Za-z0-9]+$/
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/** The stamp of the tokens' import from Figma, in a `tokens.json`'s text; null without one. */
export function figmaImportOf(tokens: string | null): FigmaImport | null {
  let data: unknown
  try {
    data = tokens === null ? null : JSON.parse(tokens)
  } catch {
    return null
  }
  const ext = isObject(data) && isObject(data.$extensions) ? data.$extensions['jarvis.figma'] : null
  if (!isObject(ext) || typeof ext.file !== 'string' || typeof ext.importedAt !== 'string') return null
  const file = ext.file.trim()
  return KEY.test(file) && !Number.isNaN(Date.parse(ext.importedAt)) ? { file, importedAt: ext.importedAt } : null
}

/** Has the file changed since the tokens were taken from it? Never when either date is unknown. */
export function changedSinceImport(importedAt: string | null, lastModified: string | null | undefined): boolean {
  const a = importedAt ? Date.parse(importedAt) : NaN
  const b = lastModified ? Date.parse(lastModified) : NaN
  return !Number.isNaN(a) && !Number.isNaN(b) && b > a
}
