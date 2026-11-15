import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync, openSync, readSync, closeSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { basename, dirname, extname, join, relative, resolve, sep } from 'node:path'
import { buildCanvas, kindOf, type AssetFile, type DesignCanvas } from '../shared/canvas.js'
import { declaredProjects } from './db.js'
import { githubSlug } from './projects.js'
import { imageSize, pageSize } from './assetSize.js'
import { tokensToCss } from './designTokens.js'
import { SHEET_WIDTH, tokenSheet } from './tokenSheet.js'

/**
 * The design canvas's side in main (docs/design/canvas.md): what `.jarvis/design/` holds, read into the canvas
 * (shared/canvas.ts), and its files served to the screen at `atelier://design/<slug>/<path>` — a page served
 * from there finds what it links beside it (`tokens.css`, its images) as it would on disk.
 */

const dirOf = (project: string): string => join(project, '.jarvis', 'design')
/** Folders that hold no design: hidden ones, dependencies. */
const SKIP = new Set(['node_modules'])
const MAX_FILES = 400

/** The first bytes of a file: enough for a header or a page's `<head>`. */
function head(path: string, bytes: number): Buffer {
  const fd = openSync(path, 'r')
  try {
    const b = Buffer.alloc(bytes)
    return b.subarray(0, readSync(fd, b, 0, bytes, 0))
  } finally {
    closeSync(fd)
  }
}

/** Every file of the folder, its path from it and when it changed; four levels down at most. */
function walk(dir: string): { path: string; mtime: number }[] {
  const out: { path: string; mtime: number }[] = []
  const go = (d: string, depth: number): void => {
    let entries
    try {
      entries = readdirSync(d, { withFileTypes: true })
    } catch {
      return
    }
    for (const e of entries) {
      if (e.name.startsWith('.') || SKIP.has(e.name) || out.length >= MAX_FILES) continue
      const full = join(d, e.name)
      if (e.isDirectory()) {
        if (depth < 4) go(full, depth + 1)
      } else if (e.isFile()) out.push({ path: relative(dir, full).split(sep).join('/'), mtime: Math.round(statSync(full).mtimeMs) })
    }
  }
  go(dir, 0)
  return out
}

/** What `.jarvis/design/` holds, drawn to fill a view of `aspect`: the manifest's sections, or every asset in one. */
export function readCanvas(project: string, aspect?: number): DesignCanvas {
  const dir = dirOf(project)
  const files = walk(dir)
  const assets: AssetFile[] = []
  const notes: Record<string, string> = {}
  // What pages read beside them (a stylesheet, an image, a font): a change there changes every page.
  let deps = 0
  for (const f of files) {
    const kind = kindOf(f.path)
    const full = join(dir, f.path)
    if (kind !== 'html' && kind !== 'markdown' && f.path !== 'canvas.json') deps = Math.max(deps, f.mtime)
    if (!kind) continue
    let natural: AssetFile['natural']
    try {
      if (kind === 'image') natural = imageSize(head(full, 64 * 1024)) ?? undefined
      else if (kind === 'html') natural = pageSize(head(full, 4096).toString('utf8')) ?? undefined
      else if (kind === 'tokens') natural = { width: SHEET_WIDTH, height: tokenSheet(readFileSync(full, 'utf8')).height }
      else if (kind === 'markdown') notes[f.path] = readFileSync(full, 'utf8').slice(0, 20_000)
    } catch {
      // unreadable now (being written): its default size
    }
    assets.push({ ...f, natural })
  }
  const manifest = join(dir, 'canvas.json')
  let text: string | null = null
  try {
    text = existsSync(manifest) ? readFileSync(manifest, 'utf8') : null
  } catch {
    text = null
  }
  return { ...buildCanvas(text, assets, deps, aspect), notes }
}

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.svg': 'image/svg+xml',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.m4v': 'video/mp4',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
}

/** Each project's GitHub repo, read once: the screen names a project by it (projects.ts `read`), the base may not. */
const repoOf = new Map<string, string | null>()
const repoSlug = (path: string): string | null => {
  if (!repoOf.has(path)) repoOf.set(path, githubSlug(path))
  return repoOf.get(path)!
}

/** The project a URL names by its slug, if Jarvis knows it: nothing else on the disk is served. */
const knownProject = (slug: string): string | null =>
  declaredProjects().find((p) => p.slug === slug || repoSlug(p.path) === slug)?.path ?? null

/**
 * `atelier://design/<slug>/<path>`: a file of the project's design; a `tokens.css` not written yet is derived from the
 * `tokens.json` beside it, so pages draw meanwhile. `atelier://design-sheet/<slug>/<path>`: the token sheet of that
 * `tokens.json` (a direction's own, or the root one).
 */
export function designResponse(u: URL): Response {
  const [slug, ...rest] = u.pathname.split('/').filter(Boolean)
  const project = slug ? knownProject(decodeURIComponent(slug)) : null
  if (!project) return new Response('', { status: 404 })
  const dir = dirOf(project)
  const file = resolve(dir, rest.map(decodeURIComponent).join('/') || 'tokens.json')
  if (!file.startsWith(`${dir}${sep}`)) return new Response('', { status: 403 })
  if (u.hostname === 'design-sheet') {
    if (basename(file) !== 'tokens.json' || !existsSync(file)) return new Response('', { status: 404 })
    return new Response(tokenSheet(readFileSync(file, 'utf8')).html, { headers: { 'content-type': TYPES['.html'] } })
  }
  const headers = { 'content-type': TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream', 'cache-control': 'no-store' }
  const beside = join(dirname(file), 'tokens.json')
  try {
    if (!existsSync(file) && basename(file) === 'tokens.css' && existsSync(beside)) return new Response(tokensToCss(JSON.parse(readFileSync(beside, 'utf8'))), { headers })
    return new Response(readFileSync(file) as unknown as BodyInit, { headers })
  } catch {
    return new Response('', { status: 404 })
  }
}

/** A `tokens.json`'s sheet as a file, for the browser panel (its webview doesn't reach `atelier://`). */
export function sheetFile(project: string, file: string, data: string): string | null {
  const dir = dirOf(project)
  const tokens = resolve(dir, file)
  if (!tokens.startsWith(`${dir}${sep}`) || basename(tokens) !== 'tokens.json' || !existsSync(tokens)) return null
  const html = tokenSheet(readFileSync(tokens, 'utf8')).html
  const folder = join(data, 'design-sheets')
  mkdirSync(folder, { recursive: true })
  const path = join(folder, `${createHash('sha1').update(tokens).digest('hex').slice(0, 16)}.html`)
  writeFileSync(path, html)
  return path
}

/**
 * A page's stamp: the latest change of its file and of the files beside it and one folder up — what a design page
 * links (`../tokens.css`, `img/`). Empty when the file is gone.
 */
export function fileStamp(path: string): string {
  try {
    let latest = statSync(path).mtimeMs
    for (const dir of [dirname(path), dirname(dirname(path))])
      for (const e of readdirSync(dir, { withFileTypes: true })) if (e.isFile()) latest = Math.max(latest, statSync(join(dir, e.name)).mtimeMs)
    return String(Math.round(latest))
  } catch {
    return ''
  }
}
