import { existsSync, readFileSync, realpathSync, statSync } from 'node:fs'
import { basename, dirname, join, resolve, sep } from 'node:path'
import { tokensToCss } from './designTokens.js'

/**
 * Reading a file of a project's `.jarvis/design/` to take it out (main/designExport.ts): only there. A path given by
 * the screen is resolved and must stay inside the folder, a link that leads out of it included — nothing else on the
 * disk is read or revealed through it.
 */

export const designDir = (project: string): string => join(project, '.jarvis', 'design')

/** `file` (from `.jarvis/design/`) as a full path when it is an existing file inside the folder; null otherwise. */
export function designFile(project: string, file: unknown): string | null {
  if (typeof file !== 'string' || !file || file.includes('\0')) return null
  const dir = designDir(project)
  const full = resolve(dir, file)
  if (!full.startsWith(`${dir}${sep}`)) return null
  try {
    if (!statSync(full).isFile()) return null
    // Followed to where it really is: a link pointing out of the folder is out.
    const real = realpathSync(full)
    return real.startsWith(`${realpathSync(dir)}${sep}`) ? full : null
  } catch {
    return null
  }
}

/**
 * A file's bytes for the zip: the file, or, for a `tokens.css` not written yet, the one derived from the `tokens.json`
 * beside it (as the canvas serves it); null when neither is.
 */
export function designBytes(project: string, file: string): Buffer | null {
  const full = designFile(project, file)
  if (full) return readFileSync(full)
  if (basename(file) !== 'tokens.css') return null
  const tokens = designFile(project, join(dirname(file), 'tokens.json'))
  try {
    return tokens && existsSync(tokens) ? Buffer.from(tokensToCss(JSON.parse(readFileSync(tokens, 'utf8')))) : null
  } catch {
    return null
  }
}
