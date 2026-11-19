import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { extname, join } from 'node:path'
import { declaredProjects, open, dbPath } from './db.js'
import { checkIconPath, ICON_TYPES, iconEntryOf, MAX_ICON_BYTES, withIconEntry } from './iconPath.js'
import { forgetRepoIcon, fromRoot, repoIcon } from './repoIcon.js'
import { t } from '../shared/i18n/index.js'
import type { IconSettings, ProjectIcon } from '../shared/projectIcon.js'

/**
 * A project's icon, the first of:
 *
 * 1. the image chosen in Jarvis (in its base: the person's own);
 * 2. the path named in the repo (`icon:` of `.jarvis/jarvis.yaml`: the team's, versioned);
 * 3. what Jarvis finds in the repo (main/repoIcon.ts: the app's icon, the design's logo, the website's);
 * 4. nothing: the screen shows the initial.
 *
 * No AI. A path that doesn't hold (gone, out of the repo, not an image) is skipped, and said in the settings.
 */

const foundationFile = (project: string): string => join(project, '.jarvis', 'jarvis.yaml')

/** The path the repo names, '' without one, or a foundation that doesn't read. */
function namedPath(project: string): string {
  try {
    return existsSync(foundationFile(project)) ? iconEntryOf(readFileSync(foundationFile(project), 'utf8')) : ''
  } catch {
    return ''
  }
}

const dataUrl = (type: string, bytes: Uint8Array): string => `data:${type};base64,${Buffer.from(bytes).toString('base64')}`

/** A file of the repo as an icon; an SVG drawn in `currentColor` (a mark) is `mono`: the screen gives it its ink. */
function fileIcon(abs: string, path: string, source: ProjectIcon['source'], type?: string): ProjectIcon | null {
  try {
    const bytes = readFileSync(abs)
    if (bytes.byteLength > MAX_ICON_BYTES) return null
    const kind = type ?? ICON_TYPES[extname(abs).toLowerCase()] ?? 'image/png'
    const mono = kind === 'image/svg+xml' && /currentColor/.test(bytes.toString('utf8'))
    return { source, url: dataUrl(kind, bytes), path, ...(mono ? { mono } : {}) }
  } catch {
    return null
  }
}

function chosenImage(project: string): ProjectIcon | null {
  const r = open(dbPath()).prepare('select image, type from project_icon where project = ?').get(project) as
    | { image: Uint8Array; type: string }
    | undefined
  return r ? { source: 'image', url: dataUrl(r.type, r.image), path: '' } : null
}

/** What Jarvis finds by itself, past the image and the path. */
function foundIcon(project: string): ProjectIcon | null {
  const found = repoIcon(project)
  return found ? fileIcon(found.path, fromRoot(project, found.path), found.kind) : null
}

function namedIcon(project: string, named: string): ProjectIcon | null {
  const c = named ? checkIconPath(project, named) : null
  return c?.ok ? fileIcon(c.abs, c.path, 'path', c.type) : null
}

export function projectIcon(project: string): ProjectIcon | null {
  return chosenImage(project) ?? namedIcon(project, namedPath(project)) ?? foundIcon(project)
}

const isDeclared = (project: string): boolean => declaredProjects().some((p) => p.path === project)

/** All the settings say: the icon shown and where it comes from, the path named and whether it holds, what is found. */
export function iconSettings(project: string): IconSettings {
  const named = namedPath(project)
  const checked = named ? checkIconPath(project, named) : null
  return {
    icon: projectIcon(project),
    image: chosenImage(project) !== null,
    named,
    namedError: checked && !checked.ok ? checked.reason : '',
    found: foundIcon(project),
    writable: isDeclared(project) && existsSync(foundationFile(project)),
  }
}

/** What a path would show, before it is written: the live preview of the settings. */
export function previewIconPath(project: string, given: string): { ok: true; icon: ProjectIcon } | { ok: false; reason: string } {
  const c = checkIconPath(project, given)
  if (!c.ok) return c
  const icon = fileIcon(c.abs, c.path, 'path', c.type)
  return icon ? { ok: true, icon } : { ok: false, reason: t('projectIcon.path.notAnImage') }
}

/** Write the foundation whole or not at all; Jarvis leaves it uncommitted, as any change of the project's files. */
function writeIconEntry(project: string, path: string | null): void {
  if (!isDeclared(project) || !existsSync(foundationFile(project))) throw new Error(t('projectIcon.noFoundation'))
  const file = foundationFile(project)
  const before = readFileSync(file, 'utf8')
  const after = withIconEntry(before, path)
  if (after === before) return
  const tmp = `${file}.jarvis-${process.pid}.tmp`
  writeFileSync(tmp, after)
  renameSync(tmp, file)
}

/** Name the repo's icon by its path: checked, then written in `icon:`. */
export function setIconPath(project: string, given: string): IconSettings {
  const c = checkIconPath(project, given)
  if (!c.ok) throw new Error(c.reason)
  writeIconEntry(project, c.path)
  return iconSettings(project)
}

/** Back to the automatic search: `icon:` leaves the foundation, and what was found is looked for again. */
export function removeIconPath(project: string): IconSettings {
  writeIconEntry(project, null)
  forgetRepoIcon(project)
  return iconSettings(project)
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
