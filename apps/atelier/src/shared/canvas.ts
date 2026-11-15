/**
 * The design canvas (docs/design/canvas.md): what a session put in `.jarvis/design/`, drawn as frames on one surface.
 * The session declares, the screen draws: `canvas.json` names free sections, each with its frames in order; without
 * it, every asset of the folder shows in one section. Pure: main reads the folder, this reads the facts.
 */

import { layout, type Draft, type DraftSection } from './canvasLayout.js'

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

const num = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? v : undefined)
const size = (v: unknown): number | undefined => {
  const n = num(v)
  return n !== undefined && n > 0 ? Math.min(n, 20000) : undefined
}
const str = (v: unknown): string | undefined => (typeof v === 'string' && v.trim() ? v.trim() : undefined)
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
/** A path that stays in the folder: no absolute path, no way up. */
const inside = (file: string): boolean => !file.startsWith('/') && !file.split(/[\\/]/).includes('..')

/** The facts main gathered, drawn: the manifest when there is one and it reads, the folder otherwise. */
export function buildCanvas(manifest: string | null, files: AssetFile[], deps = 0, aspect?: number): Canvas {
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

  if (manifest === null) return { sections: layout(fromFolder(), aspect), declared: false, problems: [] }
  const read = readManifest(manifest)
  if ('error' in read) return { sections: layout(fromFolder(), aspect), declared: false, error: read.error, problems: [] }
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
  return { sections: layout(sections, aspect), declared: true, problems }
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
