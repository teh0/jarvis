/**
 * The design canvas (docs/design/canvas.md): what a session put in `.jarvis/design/`, drawn as frames on one surface.
 * The session declares, the screen draws: `canvas.json` names free sections, each with its frames in order; without
 * it, every asset of the folder shows in one section. Pure: main reads the folder, this reads the facts.
 */

export type FrameKind = 'html' | 'image' | 'video' | 'markdown' | 'tokens'

/** A file of `.jarvis/design/` as main found it: its path from there, when it last changed, its own size when it has one. */
export type AssetFile = { path: string; mtime: number; natural?: { width: number; height: number } }

export type CanvasFrame = {
  id: string
  /** its path from `.jarvis/design/` */
  file: string
  kind: FrameKind
  title: string
  note?: string
  width: number
  height: number
  x: number
  y: number
  /** named by the manifest, not in the folder */
  missing: boolean
  /** changes when what it shows changes: the file, or what its page reads (tokens.css, images) */
  stamp: string
}

export type CanvasSection = { title: string; note?: string; x: number; y: number; width: number; height: number; frames: CanvasFrame[] }

export type Canvas = {
  sections: CanvasSection[]
  /** drawn from the manifest; false: every asset in one section, no title */
  declared: boolean
  /** the manifest could not be read: why, the folder shown instead */
  error?: string
  /** entries skipped, each with why */
  problems: string[]
}

/** A project's canvas as main sends it, with the text of its notes (drawn as they read, not snapshotted). */
export type DesignCanvas = Canvas & { notes: Record<string, string> }

const KINDS: [RegExp, FrameKind][] = [
  [/\.html?$/i, 'html'],
  [/\.(png|jpe?g|webp|gif|svg|avif)$/i, 'image'],
  [/\.(mp4|webm|mov|m4v)$/i, 'video'],
  [/\.(md|markdown)$/i, 'markdown'],
  [/(^|\/)tokens\.json$/i, 'tokens'],
]

/** What a file is drawn as; null for a file the canvas doesn't draw (the manifest, a stylesheet, a script). */
export function kindOf(file: string): FrameKind | null {
  return KINDS.find(([re]) => re.test(file))?.[1] ?? null
}

/** A frame's size when nobody gave one: its own (an image's pixels, a page's viewport), else by its kind. */
export function defaultSize(kind: FrameKind, natural?: { width: number; height: number }): { width: number; height: number } {
  if (natural && natural.width > 0 && natural.height > 0) {
    // A photo straight from a camera would dwarf everything: its long side brought to 1600. A page keeps its size.
    const scale = kind === 'image' ? Math.min(1, 1600 / Math.max(natural.width, natural.height)) : 1
    return { width: Math.round(natural.width * scale), height: Math.round(natural.height * scale) }
  }
  if (kind === 'video') return { width: 960, height: 540 }
  if (kind === 'markdown') return { width: 560, height: 720 }
  if (kind === 'tokens') return { width: 1200, height: 1400 }
  if (kind === 'image') return { width: 800, height: 600 }
  return { width: 1440, height: 900 }
}

/**
 * The world's spacing, in CSS px of the canvas: between frames, rows, sections, the room a section's title takes, the
 * width a row wraps past (three desktop pages, eight phone screens). Wide, because titles keep their size on screen:
 * zoomed out, they need the room.
 */
export const GAP = { frame: 80, row: 160, section: 480, title: 480, row_width: 5200 }

const num = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? v : undefined)
const size = (v: unknown): number | undefined => {
  const n = num(v)
  return n !== undefined && n > 0 ? Math.min(n, 20000) : undefined
}
const str = (v: unknown): string | undefined => (typeof v === 'string' && v.trim() ? v.trim() : undefined)
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
/** A path that stays in the folder: no absolute path, no way up. */
const inside = (file: string): boolean => !file.startsWith('/') && !file.split(/[\\/]/).includes('..')

type Draft = Omit<CanvasFrame, 'x' | 'y'> & { at?: { x: number; y: number } }
type DraftSection = { title: string; note?: string; at?: { x: number; y: number }; frames: Draft[] }

/** The facts main gathered, drawn: the manifest when there is one and it reads, the folder otherwise. */
export function buildCanvas(manifest: string | null, files: AssetFile[], deps = 0): Canvas {
  const byPath = new Map(files.map((f) => [f.path, f]))
  const frame = (file: string, id: string, extra: { title?: string; note?: string; width?: number; height?: number; at?: { x: number; y: number } }): Draft | null => {
    const kind = kindOf(file)
    if (!kind) return null
    const found = byPath.get(file)
    const own = defaultSize(kind, found?.natural)
    // A page reads what lies beside it (tokens.css, images): it changes with them too.
    const stamp = found ? (kind === 'html' || kind === 'tokens' ? `${found.mtime}-${deps}` : String(found.mtime)) : 'missing'
    return { id, file, kind, title: extra.title ?? file.split('/').pop()!, note: extra.note, width: extra.width ?? own.width, height: extra.height ?? own.height, missing: !found, stamp, at: extra.at }
  }
  const fromFolder = (): DraftSection[] => [
    { title: '', frames: [...files].sort((a, b) => a.path.localeCompare(b.path)).flatMap((f, i) => frame(f.path, `0:${i}:${f.path}`, {}) ?? []) },
  ]

  if (manifest === null) return { sections: layout(fromFolder()), declared: false, problems: [] }
  const read = readManifest(manifest)
  if ('error' in read) return { sections: layout(fromFolder()), declared: false, error: read.error, problems: [] }
  const problems: string[] = []
  const sections = read.sections.map((s, si): DraftSection => {
    const frames = s.frames.flatMap((f, fi): Draft[] => {
      const entry = typeof f === 'string' ? { file: f } : f
      if (!isObject(entry) || !str(entry.file)) {
        problems.push(`${s.title || `section ${si + 1}`}, frame ${fi + 1}: no "file"`)
        return []
      }
      const file = str(entry.file)!.replace(/^\.\//, '')
      if (!inside(file)) {
        problems.push(`${file}: outside .jarvis/design/`)
        return []
      }
      const x = num(entry.x)
      const y = num(entry.y)
      const made = frame(file, `${si}:${fi}:${file}`, {
        title: str(entry.title),
        note: str(entry.note),
        width: size(entry.width) ?? s.width,
        height: size(entry.height) ?? s.height,
        at: x !== undefined && y !== undefined ? { x, y } : undefined,
      })
      if (!made) problems.push(`${file}: not a kind the canvas draws`)
      return made ? [made] : []
    })
    return { title: s.title, note: s.note, at: s.at, frames }
  })
  return { sections: layout(sections), declared: true, problems }
}

type ManifestSection = { title: string; note?: string; width?: number; height?: number; at?: { x: number; y: number }; frames: unknown[] }

/** `canvas.json` read: its sections, or why it can't be. Unknown fields are left alone. */
export function readManifest(text: string): { sections: ManifestSection[] } | { error: string } {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch (e) {
    return { error: `not valid JSON (${(e as Error).message})` }
  }
  if (!isObject(data) || !Array.isArray(data.sections)) return { error: 'no "sections" array' }
  return {
    sections: data.sections.flatMap((s, i): ManifestSection[] => {
      if (!isObject(s)) return []
      const x = num(s.x)
      const y = num(s.y)
      return [{ title: str(s.title) ?? `Section ${i + 1}`, note: str(s.note), width: size(s.width), height: size(s.height), at: x !== undefined && y !== undefined ? { x, y } : undefined, frames: Array.isArray(s.frames) ? s.frames : [] }]
    }),
  }
}

/**
 * Where everything stands: sections as bands, one under the other; in each, its frames in a row that wraps past
 * `GAP.row_width`, tops aligned. A frame with its own x/y stands there, from its section's corner under the title; a
 * section with its own x/y too, from the canvas's origin.
 */
export function layout(sections: DraftSection[]): CanvasSection[] {
  let top = 0
  return sections.map((s) => {
    const origin = s.at ?? { x: 0, y: top }
    const bodyTop = origin.y + (s.title ? GAP.title : 0)
    let x = 0
    let y = 0
    let rowHeight = 0
    const frames = s.frames.map(({ at, ...f }): CanvasFrame => {
      if (at) return { ...f, x: origin.x + at.x, y: bodyTop + at.y }
      if (x > 0 && x + f.width > GAP.row_width) {
        x = 0
        y += rowHeight + GAP.row
        rowHeight = 0
      }
      const placed = { ...f, x: origin.x + x, y: bodyTop + y }
      x += f.width + GAP.frame
      rowHeight = Math.max(rowHeight, f.height)
      return placed
    })
    const right = Math.max(origin.x + 600, ...frames.map((f) => f.x + f.width))
    const bottom = Math.max(bodyTop, ...frames.map((f) => f.y + f.height))
    top = Math.max(top, bottom + GAP.section)
    return { title: s.title, note: s.note, x: origin.x, y: origin.y, width: right - origin.x, height: bottom - origin.y, frames }
  })
}

/** The box around everything drawn; null when nothing is. */
export function boundsOf(sections: CanvasSection[]): { x: number; y: number; width: number; height: number } | null {
  const boxes = sections.filter((s) => s.frames.length > 0 || s.title)
  if (boxes.length === 0) return null
  const x = Math.min(...boxes.map((s) => s.x))
  const y = Math.min(...boxes.map((s) => s.y))
  return { x, y, width: Math.max(...boxes.map((s) => s.x + s.width)) - x, height: Math.max(...boxes.map((s) => s.y + s.height)) - y }
}

/** Where the screen loads a frame: its file, or the token sheet drawn from `tokens.json`; the stamp makes a change a new address. */
export const frameUrl = (slug: string, f: Pick<CanvasFrame, 'file' | 'kind' | 'stamp'>): string =>
  f.kind === 'tokens' ? `atelier://design-sheet/${slug}?v=${f.stamp}` : `atelier://design/${slug}/${f.file.split('/').map(encodeURIComponent).join('/')}?v=${f.stamp}`
