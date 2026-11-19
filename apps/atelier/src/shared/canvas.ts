/**
 * The design canvas (docs/design/canvas.md): what a session put in `.jarvis/design/`, drawn as frames on one surface.
 * The session declares, the screen draws: `canvas.json` names free sections, each with its frames in order; without
 * them, the folder's assets show one section per folder. Drawn for one deliverable at a time (`CanvasScope`). Pure:
 * main reads the folder, this reads the facts.
 */

import { layout, type Draft, type DraftSection } from './canvasLayout.js'
import { CAPTURES, GALLERY_KINDS, captureFile, galleryConfig, screensOf, screenTitle, type GalleryConfig, type GalleryKind, type GalleryList, type GalleryMode } from './designGallery.js'
import { t } from './i18n/index.js'

export type FrameKind = 'html' | 'image' | 'video' | 'markdown' | 'tokens' | 'diagram'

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
  /** an entry of the app's gallery (docs/design/canvas.md): its file is the entry's capture, maybe not taken yet */
  entry?: string
  /** the appearance the entry is shown in */
  mode?: GalleryMode
}

/** `wired`: a screen of the app's gallery, in the app (true) or in the gallery only, on mock data (false); absent for anything else. */
export type CanvasSection = { title: string; note?: string; wired?: boolean; x: number; y: number; width: number; height: number; frames: CanvasFrame[] }

export type Canvas = {
  sections: CanvasSection[]
  /** drawn from the manifest; false: every asset in one section, no title */
  declared: boolean
  /** the manifest could not be read: why, the folder shown instead */
  error?: string
  /** entries skipped, each with why */
  problems: string[]
  /** how the app's gallery is built and opened, when `canvas.json` says it */
  gallery?: GalleryConfig
  /** a deliverable drawn from the app's gallery, with a gallery to build: false until a build listed its entries */
  listed?: boolean
}

/** A project's canvas as main sends it, with the text of its notes (drawn as they read, not snapshotted). */
export type DesignCanvas = Canvas & { notes: Record<string, string> }

const KINDS: [RegExp, FrameKind][] = [
  [/\.html?$/i, 'html'],
  [/\.(png|jpe?g|webp|gif|svg|avif)$/i, 'image'],
  [/\.(mp4|webm|mov|m4v)$/i, 'video'],
  [/\.(md|markdown)$/i, 'markdown'],
  [/\.mmd$/i, 'diagram'],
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
  // A flow drawn from its Mermaid source: wide, as a flow reads left to right; the drawing fits inside.
  if (kind === 'diagram') return { width: 1600, height: 1000 }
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

/**
 * What a canvas draws of the folder: a deliverable's files (shared/designDeliverables.ts), and the title of the section
 * a file falls in when no manifest section is its own — its folder, said from the deliverable's.
 */
export type CanvasScope = { id: string; owns: (file: string) => boolean; folder: (file: string) => string }

/** The kind of gallery entries a deliverable is drawn from: the one whose captures are in its folder; null for the others. */
export const galleryKindOf = (scope: CanvasScope): GalleryKind | null => GALLERY_KINDS.find((k) => scope.owns(`${CAPTURES[k]}/x.png`)) ?? null

/**
 * What draws a deliverable of the app's gallery: its kind, the list the app wrote at its last build (null before any),
 * and the sitemap's screens by number, for the screens' titles.
 */
export type GalleryDraw = { kind: GalleryKind; list: GalleryList | null; screens: Map<string, string> }

/** An entry's frame: a phone, as the capture shows it. */
const PHONE = { width: 390, height: 844 }

/** The whole folder, each file under its own folder. */
const EVERYTHING: CanvasScope = { id: '', owns: () => true, folder: (file) => file.split('/').slice(0, -1).join('/') }

/** What a frame's address changes with: a page or a token sheet with what it reads beside it (tokens.css, images), the rest with itself. */
export const stampOf = (kind: FrameKind, mtime: number, deps: number): string => (kind === 'html' || kind === 'tokens' ? `${mtime}-${deps}` : String(mtime))

/**
 * The facts main gathered, drawn for `scope`: the manifest's sections that are the deliverable's — named by their
 * `deliverable`, else by their first frame's folder —, then its files no section names, one section per folder, files
 * sorted. A manifest that doesn't read is said, the folder shown meanwhile. A deliverable of the app's gallery
 * (`draw`) is drawn from the app's list instead: its other files first, then one section per component or screen, one
 * frame per entry; the manifest's sections are not its.
 */
export function buildCanvas(manifest: string | null, files: AssetFile[], deps = 0, aspect?: number, scope: CanvasScope = EVERYTHING, draw?: GalleryDraw): Canvas {
  const byPath = new Map(files.map((f) => [f.path, f]))
  const frame = (file: string, id: string, extra: { title?: string; note?: string; width?: number; height?: number; at?: { x: number; y: number }; entry?: string; mode?: GalleryMode }): Draft | null => {
    const kind = kindOf(file)
    if (!kind) return null
    const found = byPath.get(file)
    const own = defaultSize(kind, found?.natural)
    // A page reads what lies beside it (tokens.css, images): it changes with them too.
    const stamp = found ? stampOf(kind, found.mtime, deps) : 'missing'
    const entry = extra.entry ? { entry: extra.entry, mode: extra.mode ?? 'light' } : {}
    return { id, file, kind, title: extra.title ?? file.split('/').pop()!, note: extra.note, width: extra.width ?? own.width, height: extra.height ?? own.height, missing: !found, stamp, at: extra.at, ...entry }
  }
  /** The scope's files no manifest section names, one section per folder. */
  const fromFolder = (named = new Set<string>()): DraftSection[] => {
    const folders = new Map<string, Draft[]>()
    files
      .filter((f) => scope.owns(f.path) && !named.has(f.path))
      .sort((a, b) => a.path.localeCompare(b.path))
      .forEach((f, i) => {
        const made = frame(f.path, `f:${i}:${f.path}`, {})
        if (made) folders.set(scope.folder(f.path), [...(folders.get(scope.folder(f.path)) ?? []), made])
      })
    // The deliverable's own folder first, untitled; its sub-folders after, each under its name.
    return [...folders].sort(([a], [b]) => (a === '' ? -1 : b === '' ? 1 : a.localeCompare(b))).map(([title, frames]) => ({ title, frames }))
  }

  if (manifest === null) return { sections: layout(fromFolder(), aspect), declared: false, problems: [] }
  const read = readManifest(manifest)
  if ('error' in read) return { sections: layout(fromFolder(), aspect), declared: false, error: read.error, problems: [] }
  if (draw && read.gallery) return fromGallery(draw, read.gallery, frame, fromFolder, aspect)
  const firstFile = (s: ManifestSection): string | undefined => {
    const f = s.frames[0]
    return typeof f === 'string' ? f : isObject(f) ? str(f.file) : undefined
  }
  const mine = read.sections.filter((s) => (s.deliverable ? s.deliverable === scope.id || scope === EVERYTHING : scope.owns(firstFile(s)?.replace(/^\.\//, '') ?? '')))
  const gallery = read.gallery ? { gallery: read.gallery } : {}
  if (mine.length === 0) return { sections: layout(fromFolder(), aspect), declared: false, problems: [], ...gallery }
  const problems: string[] = []
  const sections = mine.map((s, si): DraftSection => {
    const frames = s.frames.flatMap((f, fi): Draft[] => {
      const entry = typeof f === 'string' ? { file: f } : f
      // A frame naming a gallery entry, from before the app listed its own: not read (canvas.mjs says so).
      if (isObject(entry) && 'entry' in entry) return []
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
  // What the manifest doesn't name stays in view after its sections: a folder another skill filled, a page added since.
  const rest = fromFolder(new Set(sections.flatMap((s) => s.frames.map((f) => f.file))))
  return { sections: layout([...sections, ...rest], aspect), declared: true, problems, ...gallery }
}

type Frame = (file: string, id: string, extra: { title?: string; note?: string; width?: number; height?: number; entry?: string; mode?: GalleryMode }) => Draft | null

/**
 * A deliverable of the app's gallery, from the list its last build wrote: what else its folder holds first
 * (`components.md`; the captures aside, each drawn on its entry), then each component or screen in the list's order, a
 * screen under its sitemap number and name, each entry a phone-sized frame showing its capture. Before any build, its
 * files alone, `listed` false.
 */
function fromGallery(g: GalleryDraw, config: GalleryConfig, frame: Frame, fromFolder: (named: Set<string>) => DraftSection[], aspect?: number): Canvas {
  const isCapture = (f: string): boolean => f.startsWith(`${CAPTURES[g.kind]}/`)
  if (!g.list) {
    const sections = fromFolder(new Set()).map((s) => ({ ...s, frames: s.frames.filter((f) => !isCapture(f.file)) })).filter((s) => s.frames.length)
    return { sections: layout(sections, aspect), declared: false, problems: [], gallery: config, listed: false }
  }
  const groups = new Map<string, Draft[]>()
  for (const e of g.list.entries.filter((x) => x.kind === g.kind)) {
    if (!groups.has(e.name)) groups.set(e.name, [])
    const file = captureFile(e)
    const title = e.mode === 'dark' ? t('canvas.gallery.darkTwin', { title: e.title }) : e.title
    const made = frame(file, `g:${e.id}:${e.mode}`, { title, ...PHONE, entry: e.id, mode: e.mode })
    if (made) groups.get(e.name)!.push(made)
  }
  const rest = fromFolder(new Set()).map((s) => ({ ...s, frames: s.frames.filter((f) => !isCapture(f.file)) })).filter((s) => s.frames.length)
  const wired = new Map(screensOf(g.list).map((s) => [s.name, s.wired]))
  const sections = [...groups].map(([name, frames]): DraftSection =>
    g.kind === 'screens' ? { title: screenTitle(name, g.screens), wired: wired.get(name) ?? false, frames } : { title: name, frames },
  )
  return { sections: layout([...rest, ...sections], aspect), declared: true, problems: g.list.problems, gallery: config, listed: true }
}

type ManifestSection = { title: string; note?: string; deliverable?: string; width?: number; height?: number; at?: { x: number; y: number }; frames: unknown[] }

/** A deliverable the session declared it leaves out, and why. */
export type Skip = { why?: string }

/**
 * `canvas.json` read: its sections, the deliverables declared skipped, or why it can't be. Without `sections`, the
 * folder is laid out alone; unknown fields are left alone.
 */
export function readManifest(text: string): { sections: ManifestSection[]; skipped: Record<string, Skip>; gallery: GalleryConfig | null } | { error: string } {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch (e) {
    return { error: `not valid JSON (${(e as Error).message})` }
  }
  if (!isObject(data) || (data.sections !== undefined && !Array.isArray(data.sections))) return { error: 'no "sections" array' }
  const skipped: Record<string, Skip> = {}
  if (isObject(data.deliverables))
    for (const [id, d] of Object.entries(data.deliverables)) if (isObject(d) && d.status === 'skipped') skipped[id] = { why: str(d.why) }
  return {
    skipped,
    gallery: galleryConfig(data),
    sections: ((data.sections ?? []) as unknown[]).flatMap((s, i): ManifestSection[] => {
      if (!isObject(s)) return []
      const x = num(s.x)
      const y = num(s.y)
      return [{ title: str(s.title) ?? `Section ${i + 1}`, note: str(s.note), deliverable: str(s.deliverable), width: size(s.width), height: size(s.height), at: x !== undefined && y !== undefined ? { x, y } : undefined, frames: Array.isArray(s.frames) ? s.frames : [] }]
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

/** Where the screen loads a frame: its file, or the token sheet drawn from that `tokens.json`; the stamp makes a change a new address. */
export const frameUrl = (slug: string, f: Pick<CanvasFrame, 'file' | 'kind' | 'stamp'>): string =>
  `atelier://${f.kind === 'tokens' ? 'design-sheet' : 'design'}/${encodeURIComponent(slug)}/${f.file.split('/').map(encodeURIComponent).join('/')}?v=${f.stamp}`
