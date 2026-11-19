import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync, openSync, readSync, closeSync } from 'node:fs'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { createHash } from 'node:crypto'
import { basename, dirname, extname, join, relative, resolve, sep } from 'node:path'
import { buildCanvas, galleryKindOf, kindOf, readManifest, type AssetFile, type DesignCanvas } from '../shared/canvas.js'
import { screensOf, sitemapScreens } from '../shared/designGallery.js'
import { readGalleryList } from './designGallery.js'
import { designIndex, dirtyPaths, parseRegistry, scopeOf, type DesignIndex, type Phase, type ScreenCount } from '../shared/designDeliverables.js'
import { declaredProjects } from './db.js'
import { pluginDir } from './plugin.js'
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

/** What the folder holds, read once for the index or a canvas: every file, the drawable ones with their size, the notes' text. */
function gather(project: string): { files: AssetFile[]; assets: AssetFile[]; notes: Record<string, string>; deps: number; manifest: string | null } {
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
  return { files, assets, notes, deps, manifest: text }
}

/** The design deliverables Jarvis's skills declare (skills/design/deliverables.yaml); none without the plugin. */
export function registry(): Phase[] {
  const dir = pluginDir()
  const file = dir ? join(dir, 'skills', 'design', 'deliverables.yaml') : ''
  try {
    return file && existsSync(file) ? parseRegistry(readFileSync(file, 'utf8')) : []
  } catch {
    return []
  }
}

/**
 * One deliverable of `.jarvis/design/` drawn to fill a view of `aspect`: the manifest's sections that are its own, or
 * its files by folder; the design system and the screens from the list the app's gallery wrote at its last build, the
 * screens titled from the sitemap.
 */
export function readCanvas(project: string, deliverable: string, aspect?: number): DesignCanvas {
  const { assets, notes, deps, manifest } = gather(project)
  const scope = scopeOf(registry(), deliverable)
  const kind = galleryKindOf(scope)
  const sitemaps = (): string[] =>
    assets.filter((a) => /^sitemap\/.*\.mmd$/.test(a.path)).flatMap((a) => {
      try {
        return [readFileSync(join(dirOf(project), a.path), 'utf8')]
      } catch {
        return []
      }
    })
  const draw = kind ? { kind, list: readGalleryList(project), screens: kind === 'screens' ? sitemapScreens(sitemaps()) : new Map<string, string>() } : undefined
  return { ...buildCanvas(manifest, assets, deps, aspect, scope, draw), notes }
}

const run = promisify(execFile)
/** Reading git never writes in passing (repo.ts): the watcher would wake on Jarvis's own reads. */
const git = async (cwd: string, args: string[]): Promise<string> =>
  (await run('git', args, { cwd, maxBuffer: 8 * 1024 * 1024, env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' } })).stdout

/** What `.jarvis/design/` holds, per deliverable: the index the Design page opens on. Outside a git repo, nothing reads as changed. */
export async function readDesignIndex(project: string): Promise<DesignIndex> {
  const { files, assets, deps, manifest } = gather(project)
  const byPath = new Map(assets.map((a) => [a.path, a]))
  let dirty = new Set<string>()
  try {
    const dir = dirOf(project)
    const prefix = (await git(dir, ['rev-parse', '--show-prefix'])).trim()
    dirty = dirtyPaths(await git(dir, ['status', '--porcelain', '-z', '-uall', '--', '.']), prefix)
  } catch {
    // not a repo, or no folder yet
  }
  const read = manifest === null ? { skipped: {} } : readManifest(manifest)
  const phases = registry()
  // The design system and the screens are there once the app's gallery lists them, whatever the folder holds.
  const list = readGalleryList(project)
  const listed: Record<string, number> = {}
  const screens: Record<string, ScreenCount> = {}
  for (const d of phases.flatMap((p) => p.deliverables)) {
    const kind = galleryKindOf(scopeOf(phases, d.id))
    if (kind && list) listed[d.id] = list.entries.filter((e) => e.kind === kind).length
    if (kind === 'screens' && list) {
      const all = screensOf(list)
      screens[d.id] = { coded: all.length, wired: all.filter((s) => s.wired).length }
    }
  }
  const index = designIndex(phases, files.map((f) => byPath.get(f.path) ?? f), dirty, 'skipped' in read ? read.skipped : {}, deps, listed, screens)
  return 'error' in read ? { ...index, error: read.error } : index
}

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.mmd': 'text/plain; charset=utf-8',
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
export const knownProject = (slug: string): string | null =>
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

/** A diagram of a project Jarvis knows: its full path, an existing `.mmd` inside its `.jarvis/design/`; null otherwise. */
function diagramPath(project: string, file: string): string | null {
  if (!declaredProjects().some((p) => p.path === project)) return null
  const dir = dirOf(project)
  const full = resolve(dir, String(file))
  return full.startsWith(`${dir}${sep}`) && kindOf(full) === 'diagram' && existsSync(full) ? full : null
}

/** A diagram's source, the project named by its slug as in `atelier://design/` (the pictures know only it); null when it isn't one. */
export function readDiagram(slug: string, file: string): string | null {
  const project = knownProject(String(slug))
  const full = project && diagramPath(project, file)
  try {
    return full ? readFileSync(full, 'utf8') : null
  } catch {
    return null
  }
}

/** A diagram's source written back from the flow view's editor, nowhere but over that `.mmd`. False when refused. */
export function writeDiagram(project: string, file: string, text: string): boolean {
  const full = diagramPath(project, file)
  if (!full || typeof text !== 'string' || text.length > 512 * 1024) return false
  writeFileSync(full, text)
  return true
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
