// What a question shows of what it asks about, main's side (shared/questionVisuals.ts): each picture's path checked and
// read, and the images of a project served to its card.
import { createHash } from 'node:crypto'
import { closeSync, copyFileSync, existsSync, mkdirSync, openSync, readFileSync, readSync, realpathSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { extname, join, resolve, sep } from 'node:path'
import { frameUrl, defaultSize, type CanvasFrame, type DesignCanvas } from '../shared/canvas.js'
import { ownerOf } from '../shared/designDeliverables.js'
import { designPath, projectPath, visualKind, type QuestionPlace, type QuestionVisual, type QuestionVisuals } from '../shared/questionVisuals.js'
import { imageSize } from './assetSize.js'
import { knownProject, readCanvas, registry } from './designCanvas.js'

/** The first bytes of a file, enough for an image's header. */
function head(path: string): Buffer {
  const fd = openSync(path, 'r')
  try {
    const b = Buffer.alloc(64 * 1024)
    return b.subarray(0, readSync(fd, b, 0, b.length, 0))
  } finally {
    closeSync(fd)
  }
}

/** A file git would call binary: a NUL in its first bytes. */
function binary(path: string): boolean {
  try {
    return head(path).subarray(0, 8000).includes(0)
  } catch {
    return true
  }
}

/**
 * Where a path the session gave is: an absolute one in the folder of `roots` it names (the project, a worktree); a
 * relative one in the first of them that has it, the project last — the session's own folder before it.
 */
function placed(raw: string, project: string, roots: string[]): { base: string; path: string } | null {
  if (raw.trim().startsWith('/')) {
    const base = [...roots].sort((a, b) => b.length - a.length).find((r) => projectPath(raw, [r]) !== null)
    return base ? { base, path: projectPath(raw, [base])! } : null
  }
  const path = projectPath(raw, [])
  if (!path) return null
  return { base: [...roots.filter((r) => r !== project), project].find((r) => existsSync(join(r, path))) ?? project, path }
}

/**
 * An image the session made outside the project (`/tmp/…/step1.png`, `~/essais/a.png`), kept in `kept` under a name of
 * its path and date, so the card shows it — and still does once the session clears its temporary folder (Theo,
 * 2026-12-19: « juste l'emplacement de l'image mais elle est vide »). Null when it is no image, missing or too big.
 */
function keptImage(raw: string, kept: string, maxBytes: number): QuestionVisual | null {
  const asked = raw.trim().startsWith('~/') ? join(homedir(), raw.trim().slice(2)) : raw.trim()
  const ext = extname(asked).toLowerCase()
  if (!asked.startsWith('/') || !IMAGES[ext] || asked.split('/').includes('.git')) return null
  try {
    const st = statSync(asked)
    if (!st.isFile() || st.size > maxBytes) return null
    const stamp = String(Math.round(st.mtimeMs))
    const copy = join(kept, `${createHash('sha1').update(`${asked}\n${stamp}`).digest('hex').slice(0, 20)}${ext}`)
    if (!existsSync(copy)) {
      mkdirSync(kept, { recursive: true })
      copyFileSync(asked, copy)
    }
    const natural = imageSize(head(copy)) ?? undefined
    const frame: CanvasFrame = { id: `q:${raw}`, file: asked, kind: 'image', title: asked.split('/').pop()!, ...defaultSize('image', natural), x: 0, y: 0, missing: false, stamp }
    return { path: raw, frame, url: `atelier://picture/?path=${encodeURIComponent(copy)}&v=${stamp}` }
  } catch {
    return null
  }
}

/** The address of an image of the project outside its design, served by `projectFileResponse`. */
const fileUrl = (slug: string, path: string, stamp: string): string => `atelier://project-file/${encodeURIComponent(slug)}/${path.split('/').map(encodeURIComponent).join('/')}?v=${stamp}`

/**
 * A question's pictures in `project` (a project Jarvis knows, `slug` its name in addresses): each path from the session's
 * folder or the project's, or absolute under one of `roots` (an image of a worktree read where it is); a page only from `.jarvis/design/`, an image from anywhere in it, any other text
 * file as a file to read. A file of the design the canvas draws is its own frame for it — its size, its stamp, its
 * picture —, and says where the question lives. An image elsewhere on the Mac is shown from a copy in `kept` (`keptImage`).
 * It says where the question lives:
 * `canvas` when the session named it, else the deliverable and section of the first picture of the design.
 */
export function questionVisuals(project: string, slug: string, roots: string[], paths: string[], canvas?: { deliverable?: unknown; section?: unknown }, kept?: { dir: string; maxBytes: number }): QuestionVisuals {
  const phases = registry()
  const canvases = new Map<string, DesignCanvas>()
  const canvasOf = (deliverable: string): DesignCanvas => {
    if (!canvases.has(deliverable)) canvases.set(deliverable, readCanvas(project, deliverable))
    return canvases.get(deliverable)!
  }
  const visuals: Record<string, QuestionVisual> = {}
  const frames: { file: string; owner: string; section?: string }[] = []
  for (const raw of paths) {
    const at = raw.trim().startsWith('~/') ? null : placed(raw, project, roots)
    if (!at) {
      visuals[raw] = (kept && keptImage(raw, kept.dir, kept.maxBytes)) || { path: raw, frame: null, url: '', problem: 'outside' }
      continue
    }
    const { path } = at
    const kind = visualKind(path)
    const full = join(at.base, path)
    if (!existsSync(full) || !statSync(full).isFile()) {
      visuals[raw] = { path, frame: null, url: '', problem: 'missing' }
      continue
    }
    // Out of the project — a mission's worktree —, an image is read where it is; the canvas and its pages are the project's.
    const elsewhere = at.base !== project
    if (elsewhere && kind !== 'image') {
      visuals[raw] = { path, frame: null, url: '', problem: 'outside' }
      continue
    }
    const inDesign = elsewhere ? null : designPath(path)
    if (inDesign !== null) {
      const owner = ownerOf(phases, inDesign) ?? ''
      const drawn = owner ? canvasOf(owner) : null
      const section = drawn?.sections.find((s) => s.frames.some((f) => f.file === inDesign))
      const frame = section?.frames.find((f) => f.file === inDesign)
      if (frame && !frame.missing) {
        frames.push({ file: inDesign, owner, section: section?.title || undefined })
        // Its own id: two deliverables' canvases may name frames alike, the card draws them side by side. A note is
        // read as the text it is.
        if (frame.kind !== 'markdown') {
          visuals[raw] = { path, frame: { ...frame, id: `q:${path}` }, url: frameUrl(slug, frame) }
          continue
        }
      }
    }
    // No picture: a file the card reads as text (repo.fileContent bounds it), or one it can't show.
    if (kind === null) {
      visuals[raw] = binary(full) ? { path, frame: null, url: '', problem: 'kind' } : { path, frame: null, url: '', file: true }
      continue
    }
    // A picture the canvas doesn't draw (outside the design, or deeper than it looks): its own frame, as the canvas makes one.
    let natural: { width: number; height: number } | undefined
    try {
      natural = kind === 'image' ? (imageSize(head(full)) ?? undefined) : undefined
    } catch {
      natural = undefined
    }
    const stamp = String(Math.round(statSync(full).mtimeMs))
    const frame: CanvasFrame = { id: `q:${path}`, file: inDesign ?? path, kind, title: path.split('/').pop()!, ...defaultSize(kind, natural), x: 0, y: 0, missing: false, stamp }
    const url = elsewhere ? `atelier://picture/?path=${encodeURIComponent(full)}&v=${stamp}` : inDesign !== null ? frameUrl(slug, frame) : fileUrl(slug, path, stamp)
    visuals[raw] = { path, frame, url }
  }
  return { slug, visuals, place: placeOf(phases, canvas, frames) }
}

/** Where the question lives on the Design page: as the session named it, else where its first picture of the design is. */
function placeOf(phases: ReturnType<typeof registry>, canvas: { deliverable?: unknown; section?: unknown } | undefined, frames: { file: string; owner: string; section?: string }[]): QuestionPlace | null {
  const deliverables = phases.flatMap((p) => p.deliverables)
  const named = typeof canvas?.deliverable === 'string' ? deliverables.find((d) => d.id === canvas.deliverable) : undefined
  const first = frames.find((f) => deliverables.some((d) => d.id === f.owner))
  const deliverable = named ?? deliverables.find((d) => d.id === first?.owner)
  if (!deliverable) return null
  const section = named && typeof canvas?.section === 'string' && canvas.section.trim() ? canvas.section.trim() : frames.find((f) => f.owner === deliverable.id)?.section
  return { deliverable: deliverable.id, name: deliverable.name, ...(section && { section }), frames: frames.filter((f) => f.owner === deliverable.id).map((f) => f.file) }
}

const IMAGES: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.svg': 'image/svg+xml',
}

/**
 * `atelier://project-file/<slug>/<path>`: an image of a project Jarvis knows, for a question's card — an image only,
 * inside the project, never in its `.git`. Its design's files go by `atelier://design/` (designCanvas.ts).
 */
export function projectFileResponse(u: URL): Response {
  const [slug, ...rest] = u.pathname.split('/').filter(Boolean)
  const project = slug ? knownProject(decodeURIComponent(slug)) : null
  if (!project) return new Response('', { status: 404 })
  const file = resolve(project, rest.map(decodeURIComponent).join('/'))
  const type = IMAGES[extname(file).toLowerCase()]
  if (!file.startsWith(`${project}${sep}`) || file.slice(project.length + 1).split(sep)[0] === '.git' || !type) return new Response('', { status: 403 })
  try {
    return new Response(readFileSync(file) as unknown as BodyInit, { headers: { 'content-type': type, 'cache-control': 'no-store' } })
  } catch {
    return new Response('', { status: 404 })
  }
}

/**
 * `atelier://picture/?path=<absolute path>`: a picture on the Mac that a session wrote in its message (`![…](/…/x.png)`),
 * so it shows in the thread without opening a preview (Theo, 2026-12-04). An image only, no bigger than a kept picture,
 * and only inside `folders` once its links are followed — the projects, their worktrees, Jarvis's data folder and the
 * temporary folders agents drop captures in (as main/picture.ts) —, never in a `.git`.
 */
export function pictureFileResponse(u: URL, folders: string[], maxBytes: number): Response {
  const asked = u.searchParams.get('path') ?? ''
  if (!asked.startsWith('/') || !IMAGES[extname(asked).toLowerCase()]) return new Response('', { status: 403 })
  let file = ''
  try {
    file = realpathSync(asked)
  } catch {
    return new Response('', { status: 404 })
  }
  const roots = folders.filter(Boolean).flatMap((f) => {
    try {
      return [realpathSync(f)]
    } catch {
      return []
    }
  })
  const inside = roots.some((r) => file.startsWith(r.endsWith(sep) ? r : r + sep))
  const type = IMAGES[extname(file).toLowerCase()]
  if (!inside || !type || file.split(sep).includes('.git')) return new Response('', { status: 403 })
  try {
    const st = statSync(file)
    if (!st.isFile() || st.size > maxBytes) return new Response('', { status: 403 })
    return new Response(readFileSync(file) as unknown as BodyInit, { headers: { 'content-type': type, 'cache-control': 'no-store' } })
  } catch {
    return new Response('', { status: 404 })
  }
}

/**
 * `atelier://pdf/?path=<path>`: a PDF the person joined to a message, read in a window over the conversation (Theo,
 * 2026-12-10: « au clic afficher le contenu du pdf dans une popup »): wherever it is on the Mac — they chose it —, but
 * only a PDF, a file, outside any `.git`, no bigger than `maxBytes`.
 */
export function pdfFileResponse(u: URL, maxBytes: number): Response {
  const asked = u.searchParams.get('path') ?? ''
  if (!asked.startsWith('/') || extname(asked).toLowerCase() !== '.pdf') return new Response('', { status: 403 })
  try {
    const file = realpathSync(asked)
    const st = statSync(file)
    if (extname(file).toLowerCase() !== '.pdf' || file.split(sep).includes('.git') || !st.isFile() || st.size > maxBytes) return new Response('', { status: 403 })
    return new Response(readFileSync(file) as unknown as BodyInit, { headers: { 'content-type': 'application/pdf', 'cache-control': 'no-store' } })
  } catch {
    return new Response('', { status: 404 })
  }
}
