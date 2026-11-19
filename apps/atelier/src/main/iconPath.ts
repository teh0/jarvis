import { closeSync, openSync, readSync, realpathSync, statSync } from 'node:fs'
import { extname, isAbsolute, relative, resolve, sep } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { parse, parseDocument, stringify } from 'yaml'
import { t } from '../shared/i18n/index.js'

/**
 * A project's icon named by a path (`icon:` of its `.jarvis/jarvis.yaml`, shared with the team): checked here, never
 * trusted — a file of the repo only (no `..`, no link that leads out of it), an image only, by its name and by its
 * first bytes.
 */

export const ICON_TYPES: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
}

/** Beyond this, it is no icon: it is shown at 16 to 48 px. */
export const MAX_ICON_BYTES = 5 * 1024 * 1024

/** The first bytes say what a file is, whatever its name. */
function looksLikeImage(type: string, head: Buffer): boolean {
  const at = (i: number, s: string): boolean => head.subarray(i, i + s.length).toString('latin1') === s
  if (type === 'image/png') return at(0, '\x89PNG')
  if (type === 'image/jpeg') return head[0] === 0xff && head[1] === 0xd8
  if (type === 'image/webp') return at(0, 'RIFF') && at(8, 'WEBP')
  if (type === 'image/x-icon') return head[0] === 0 && head[1] === 0 && head[2] === 1 && head[3] === 0
  return /<svg[\s>]/i.test(head.toString('utf8'))
}

const inside = (root: string, path: string): boolean => {
  const r = relative(root, path)
  return r !== '' && !r.startsWith(`..${sep}`) && r !== '..' && !isAbsolute(r)
}

export type CheckedIcon = { ok: true; path: string; abs: string; type: string } | { ok: false; reason: string }

/** A path given for a repo's icon (from its root, or absolute under it): the file, or why not. */
export function checkIconPath(repo: string, given: string): CheckedIcon {
  const raw = given.trim()
  if (!raw) return { ok: false, reason: t('projectIcon.path.empty') }
  const abs = resolve(repo, raw)
  if (!inside(resolve(repo), abs)) return { ok: false, reason: t('projectIcon.path.outside') }
  const path = relative(resolve(repo), abs).split(sep).join('/')
  const type = ICON_TYPES[extname(abs).toLowerCase()]
  if (!type) return { ok: false, reason: t('projectIcon.path.notAnImage') }
  let real: string
  try {
    real = realpathSync(abs)
  } catch {
    return { ok: false, reason: t('projectIcon.path.missing', { path }) }
  }
  if (!inside(realpathSync(repo), real)) return { ok: false, reason: t('projectIcon.path.outside') }
  const s = statSync(real)
  if (!s.isFile()) return { ok: false, reason: t('projectIcon.path.notAnImage') }
  if (s.size > MAX_ICON_BYTES) return { ok: false, reason: t('projectIcon.path.tooLarge') }
  const head = Buffer.alloc(512)
  const fd = openSync(real, 'r')
  try {
    head.fill(0)
    readSync(fd, head, 0, 512, 0)
  } finally {
    closeSync(fd)
  }
  if (!looksLikeImage(type, head)) return { ok: false, reason: t('projectIcon.path.notAnImage') }
  return { ok: true, path, abs: real, type }
}

/** `icon:` as a foundation's text holds it, '' without one. */
export function iconEntryOf(text: string): string {
  const v = ((parse(text) ?? {}) as Record<string, unknown>)['icon']
  return typeof v === 'string' ? v.trim() : ''
}

const ICON_LINE = /^icon:.*(\r?\n|$)/m

/**
 * Write `icon:` in a foundation's text, or take it out (`null`): its line only, the rest of the file — comments, order,
 * quoting — byte for byte; refused unless every other key reads the same after.
 */
export function withIconEntry(text: string, path: string | null): string {
  const doc = parseDocument(text)
  if (doc.errors.length > 0) throw new Error(t('main.figmaLinks.unreadable', { error: doc.errors[0].message }))
  const line = path === null ? '' : `icon: ${stringify(path, { lineWidth: 0 }).trimEnd()}\n`
  let after: string
  if (ICON_LINE.test(text)) after = text.replace(ICON_LINE, line)
  else if (path === null) return text
  else after = `${text === '' || text.endsWith('\n') ? text : `${text}\n`}${line}`
  const a = (parse(text) ?? {}) as Record<string, unknown>
  const b = (parse(after) ?? {}) as Record<string, unknown>
  const others = [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => k !== 'icon')
  const same = others.every((k) => isDeepStrictEqual(a[k], b[k])) && (path === null ? !('icon' in b) : b['icon'] === path)
  if (!same) throw new Error(t('projectIcon.wouldTouch'))
  return after
}
