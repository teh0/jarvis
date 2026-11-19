import { existsSync, readdirSync, readFileSync, statSync, type Dirent } from 'node:fs'
import { basename, join, relative } from 'node:path'

/**
 * The icon Jarvis finds in a repo by itself, no AI: a few known places, in a fixed order, the first found wins.
 *
 * 1. a native app's icon — iOS (any `*.xcassets/*.appiconset`, its 1024 px image, the default appearance), Android
 *    (`src/main/ic_launcher-playstore.png`, else the densest `mipmap-*` `ic_launcher`, png or webp, else its adaptive
 *    foreground), an Expo app's `expo.icon`, then a macOS app's: the icon the app really ships;
 * 2. the logo validated in the design (`.jarvis/design/logo/logo.svg`, skill design-logo): it exists before the app has
 *    its icon, and stands in for a framework's default favicon;
 * 3. a website's icon: its manifest's largest, else a favicon in a web folder.
 *
 * The walk is bounded (six levels, no dependency or build folder, no hidden one but `.jarvis`, 4 000 folders at most)
 * and its answer kept 30 s per repo, or until the file found is gone.
 */

/** What is not the app: dependencies, builds, generated folders. */
const IGNORES = new Set(['node_modules', 'build', 'dist', 'out', 'Pods', 'vendor', 'coverage', 'target', 'DerivedData', 'Carthage', 'intermediates', 'generated', 'tmp'])
const MAX_DEPTH = 6
const MAX_DIRS = 4000

type Found = { appiconsets: string[]; androidRes: string[]; expo: string[]; web: string[] }

/** One walk of the repo, breadth first: the places worth a look, nearest first. */
function walk(repo: string): Found {
  const found: Found = { appiconsets: [], androidRes: [], expo: [], web: [] }
  let queue: string[] = [repo]
  let seen = 0
  for (let depth = 0; depth <= MAX_DEPTH && queue.length > 0 && seen < MAX_DIRS; depth++) {
    const next: string[] = []
    for (const dir of queue) {
      if (++seen > MAX_DIRS) break
      let entries: Dirent[]
      try {
        entries = readdirSync(dir, { withFileTypes: true })
      } catch {
        continue
      }
      if (depth <= 2 && entries.some((e) => e.isFile() && e.name === 'app.json')) found.expo.push(dir)
      for (const e of entries.filter((x) => x.isDirectory()).sort((a, b) => a.name.localeCompare(b.name))) {
        const path = join(dir, e.name)
        if (e.name.endsWith('.appiconset')) found.appiconsets.push(path)
        else if (e.name === 'res' && dir.endsWith(join('src', 'main'))) found.androidRes.push(path)
        else if (depth <= 3 && WEB_DIRS.includes(relativeTail(dir, e.name))) found.web.push(path)
        if (e.name.startsWith('.') || IGNORES.has(e.name) || e.name.endsWith('.appiconset') || e.name === 'res') continue
        next.push(path)
      }
    }
    queue = next
  }
  return found
}

/** A web folder's own name, or `src/app` for an app router's. */
const relativeTail = (dir: string, name: string): string => (basename(dir) === 'src' && name === 'app' ? 'src/app' : name)
const WEB_DIRS = ['public', 'static', 'web', 'app', 'src/app']

const IMAGE = /\.(png|webp|jpe?g)$/i
const isFile = (p: string): boolean => {
  try {
    return statSync(p).isFile()
  } catch {
    return false
  }
}
const readJson = (p: string): Record<string, unknown> | null => {
  try {
    return JSON.parse(readFileSync(p, 'utf8')) as Record<string, unknown>
  } catch {
    return null
  }
}

type XcodeImage = { filename?: string; idiom?: string; platform?: string; size?: string; scale?: string; appearances?: unknown[] }

/**
 * An icon set's best image: the default appearance (no `appearances`: not the dark nor the tinted one), the most
 * pixels (1024 for iOS, 512@2x for macOS); without a readable Contents.json, its heaviest PNG.
 */
export function appIconOf(set: string): { path: string; mac: boolean } | null {
  const images = ((readJson(join(set, 'Contents.json'))?.['images'] as XcodeImage[] | undefined) ?? []).filter(
    (i) => i.filename && IMAGE.test(i.filename) && isFile(join(set, i.filename)),
  )
  const pixels = (i: XcodeImage): number => parseFloat(i.size ?? '0') * (parseFloat(i.scale ?? '1') || 1)
  if (images.length > 0) {
    const best = [...images].sort((a, b) => Number(!!a.appearances?.length) - Number(!!b.appearances?.length) || pixels(b) - pixels(a))[0]
    return { path: join(set, best.filename!), mac: images.every((i) => i.idiom === 'mac') }
  }
  let files: string[] = []
  try {
    files = readdirSync(set).filter((f) => IMAGE.test(f)).map((f) => join(set, f))
  } catch {
    return null
  }
  if (files.length === 0) return null
  return { path: files.reduce((a, b) => (statSync(b).size > statSync(a).size ? b : a)), mac: /macos/i.test(set) }
}

/** The name an icon set is known by: `AppIcon` first, a flavour's (`AppIcon-Dev`) after. */
const setRank = (set: string): number => (basename(set) === 'AppIcon.appiconset' ? 0 : 1)

const DENSITIES = ['xxxhdpi', 'xxhdpi', 'xhdpi', 'hdpi', 'mdpi']

/** An Android app's icon: the Play Store's 512 px, else the densest launcher, else its adaptive foreground (no XML). */
export function androidIconOf(res: string): string | null {
  const store = join(res, '..', 'ic_launcher-playstore.png')
  if (isFile(store)) return store
  for (const name of ['ic_launcher', 'ic_launcher_round', 'ic_launcher_foreground'])
    for (const d of DENSITIES)
      for (const ext of ['png', 'webp']) {
        const p = join(res, `mipmap-${d}`, `${name}.${ext}`)
        if (isFile(p)) return p
      }
  for (const d of DENSITIES)
    for (const ext of ['png', 'webp']) {
      const p = join(res, `drawable-${d}`, `ic_launcher_foreground.${ext}`)
      if (isFile(p)) return p
    }
  return null
}

/** An Expo app's icon: `expo.icon` of its app.json, a file of the repo. */
function expoIconOf(dir: string): string | null {
  const icon = (readJson(join(dir, 'app.json'))?.['expo'] as { icon?: unknown } | undefined)?.icon
  if (typeof icon !== 'string') return null
  const p = join(dir, icon)
  return IMAGE.test(p) && isFile(p) ? p : null
}

const MANIFESTS = ['manifest.json', 'site.webmanifest', 'manifest.webmanifest']
const FAVICONS = ['icon.png', 'apple-touch-icon.png', 'favicon.png', 'favicon.svg', 'icon.svg', 'favicon.ico']

/** A website's icon: its manifest's largest image, else its favicon. */
function webIconOf(dir: string): string | null {
  for (const m of MANIFESTS) {
    const icons = readJson(join(dir, m))?.['icons']
    if (!Array.isArray(icons)) continue
    const side = (s: unknown): number => Math.max(0, ...String(s ?? '').split(/\s+/).map((x) => parseInt(x, 10) || 0))
    for (const i of [...(icons as { src?: unknown; sizes?: unknown }[])].sort((a, b) => side(b.sizes) - side(a.sizes))) {
      if (typeof i.src !== 'string' || /^[a-z]+:/i.test(i.src)) continue
      const p = join(dir, i.src)
      if (isFile(p)) return p
    }
  }
  for (const f of FAVICONS) if (isFile(join(dir, f))) return join(dir, f)
  return null
}

/** The logo validated in the design deliverable (skill design-logo). */
export const DESIGN_LOGO = join('.jarvis', 'design', 'logo', 'logo.svg')

export type RepoIcon = { path: string; kind: 'app' | 'design' | 'web' }

/** The repo's icon, found anew. */
export function findRepoIcon(repo: string): RepoIcon | null {
  const f = walk(repo)
  const sets = f.appiconsets.map((s, i) => ({ s, i })).sort((a, b) => setRank(a.s) - setRank(b.s) || a.i - b.i)
  const xcode = sets.map(({ s }) => appIconOf(s)).filter((x): x is { path: string; mac: boolean } => x !== null)
  const app =
    xcode.find((x) => !x.mac)?.path ??
    f.androidRes.map(androidIconOf).find(Boolean) ??
    f.expo.map(expoIconOf).find(Boolean) ??
    xcode.find((x) => x.mac)?.path
  if (app) return { path: app, kind: 'app' }
  if (isFile(join(repo, DESIGN_LOGO))) return { path: join(repo, DESIGN_LOGO), kind: 'design' }
  const web = f.web.map(webIconOf).find(Boolean)
  return web ? { path: web, kind: 'web' } : null
}

const TTL = 30_000
const cache = new Map<string, { at: number; icon: RepoIcon | null }>()

/** The repo's icon, kept 30 s; a file found that has gone since is looked for again. */
export function repoIcon(repo: string, now = Date.now()): RepoIcon | null {
  const c = cache.get(repo)
  if (c && now - c.at < TTL && (c.icon === null || existsSync(c.icon.path))) return c.icon
  const icon = findRepoIcon(repo)
  cache.set(repo, { at: now, icon })
  return icon
}

/** Forget what was found: the next read walks the repo again. */
export function forgetRepoIcon(repo?: string): void {
  if (repo) cache.delete(repo)
  else cache.clear()
}

/** A path as the screen says it: from the repo's root. */
export const fromRoot = (repo: string, path: string): string => relative(repo, path).split('\\').join('/')
