/**
 * A project's Figma files on its Design page (skills/design/figma.md, docs/design/canvas.md « A design in Figma »).
 * Their links live in one place, the foundation's `jarvis.yaml` (`figma:` entries: name, url, note — the note, in the
 * person's words, says what the file is to the project: the validated design, or the current app a redesign starts
 * from; free text, never a kind). The Design page shows each from Figma, live, and opens it there. No copy in the repo
 * but the tokens, imported again only when the person asks. Pure: main reads the files and asks Figma, this reads the
 * facts.
 */

/** A `jarvis.yaml` entry of `figma:`. */
export type FigmaEntry = { name: string; url: string; note: string }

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
}

