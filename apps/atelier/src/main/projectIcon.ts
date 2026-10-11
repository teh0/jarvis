import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { extname, join } from 'node:path'
import { open, dbPath } from './db.js'
import { t } from '../shared/i18n/index.js'

/**
 * A project's icon: the image chosen for it, else the app icon found in the
 * repo, else nothing (the screen then shows the initial).
 *
 * No AI: we look in known places, in a fixed order, and the first file found
 * wins. Same repo, same icon.
 */

/** What is not the app: dependencies, builds, hidden folders. */
const IGNORES = new Set(['node_modules', 'build', 'dist', 'out', 'Pods', 'vendor', 'coverage', 'target'])

/** The root, then its subfolders two levels deep (app/, apps/mobile/). */
function roots(repo: string): string[] {
  const children = (d: string): string[] => {
    try {
      return readdirSync(d, { withFileTypes: true })
        .filter((e) => e.isDirectory() && !e.name.startsWith('.') && !IGNORES.has(e.name))
        .map((e) => join(d, e.name))
        .sort()
    } catch {
      return []
    }
  }
  const firstLevel = children(repo)
  return [repo, ...firstLevel, ...firstLevel.flatMap(children)]
}

/** The largest PNG of an Xcode icon set: the 1024 px one. */
function largestPng(dir: string): string | null {
  if (!existsSync(dir)) return null
  const pngs = readdirSync(dir)
    .filter((f) => f.toLowerCase().endsWith('.png'))
    .map((f) => join(dir, f))
  if (pngs.length === 0) return null
  return pngs.reduce((a, b) => (statSync(b).size > statSync(a).size ? b : a))
}

const fileIfExists = (path: string): string | null => (existsSync(path) ? path : null)

const FAVICONS = ['icon.png', 'apple-touch-icon.png', 'favicon.png', 'favicon.svg', 'icon.svg', 'favicon.ico']
const WEB_DIRS = ['public', 'app', 'web', 'src/app', 'static']

/** The sources, in order: an app icon comes before a favicon. */
const SOURCES: ((r: string) => string | null)[] = [
  (r) => largestPng(join(r, 'ios/Runner/Assets.xcassets/AppIcon.appiconset')),
  (r) => fileIfExists(join(r, 'android/app/src/main/res/mipmap-xxxhdpi/ic_launcher.png')),
  (r) => largestPng(join(r, 'macos/Runner/Assets.xcassets/AppIcon.appiconset')),
  (r) => {
    for (const d of WEB_DIRS) for (const f of FAVICONS) if (existsSync(join(r, d, f))) return join(r, d, f)
    return null
  },
]

/** The path of the app icon in the repo, or null. */
export function repoIcon(repo: string): string | null {
  const rs = roots(repo)
  for (const source of SOURCES)
    for (const r of rs) {
      const found = source(r)
      if (found) return found
    }
  return null
}

const TYPES: Record<string, string> = {
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
}

const dataUrl = (type: string, bytes: Uint8Array): string =>
  `data:${type};base64,${Buffer.from(bytes).toString('base64')}`

export type ProjectIcon = { source: 'image' | 'repo'; url: string }

export function projectIcon(project: string): ProjectIcon | null {
  const r = open(dbPath()).prepare('select image, type from project_icon where project = ?').get(project) as
    | { image: Uint8Array; type: string }
    | undefined
  if (r) return { source: 'image', url: dataUrl(r.type, r.image) }
  const path = repoIcon(project)
  if (!path) return null
  try {
    return { source: 'repo', url: dataUrl(TYPES[extname(path).toLowerCase()] ?? 'image/png', readFileSync(path)) }
  } catch {
    return null
  }
}

/** Beyond this, it is a full-size photo: the icon is shown at 16 px. */
const MAX = 2 * 1024 * 1024

/** Keep the image chosen for a project. It lives in the database, like demo screenshots. */
export function setProjectIcon(project: string, bytes: Uint8Array, type: string): void {
  if (!type.startsWith('image/')) throw new Error(t('projectIcon.notAnImage'))
  if (bytes.byteLength > MAX) throw new Error(t('projectIcon.tooLarge'))
  open(dbPath())
    .prepare(
      `insert into project_icon (project, image, type, updated_at) values (?, ?, ?, ?)
       on conflict(project) do update set image = excluded.image, type = excluded.type, updated_at = excluded.updated_at`,
    )
    .run(project, bytes, type, new Date().toISOString())
}

/** Go back to the repo's icon. */
export function removeProjectIcon(project: string): void {
  open(dbPath()).prepare('delete from project_icon where project = ?').run(project)
}
