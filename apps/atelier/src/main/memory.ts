import { existsSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import type { Memory } from '../shared/types.js'

/**
 * A project's memory, as Claude Code keeps it (Theo, 2026-10-14): one Markdown file per remark,
 * with a front matter (name, description, type), and `MEMORY.md`, the index it loads first — one
 * line per file. Every Jarvis session of the project writes here (`autoMemoryDirectory`); the
 * project page reads it, corrects it, removes from it.
 */

const INDEX = 'MEMORY.md'

/** A field of the front matter, at any depth (`type` is under `metadata`). */
function field(front: string, key: string): string {
  const m = new RegExp(`^\\s*${key}:\\s*(.*)$`, 'm').exec(front)
  return m ? m[1].trim().replace(/^["']|["']$/g, '') : ''
}

/** A memory file read: its front matter's fields, and its body. */
export function parseMemory(file: string, text: string): Memory {
  const m = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(text)
  const front = m?.[1] ?? ''
  return {
    file,
    name: field(front, 'name') || file.replace(/\.md$/, ''),
    description: field(front, 'description'),
    type: field(front, 'type'),
    text,
    body: (m?.[2] ?? text).trim(),
  }
}

/** A file name the folder may hold: no path, no index. */
const safe = (file: string): boolean => file === basename(file) && file.endsWith('.md') && file !== INDEX

/** The remarks, in the index's order, then those it doesn't list. */
export function readMemories(dir: string): Memory[] {
  if (!existsSync(dir)) return []
  const files = readdirSync(dir).filter(safe)
  const index = existsSync(join(dir, INDEX)) ? readFileSync(join(dir, INDEX), 'utf8') : ''
  const rank = (f: string): number => {
    const i = index.indexOf(`(${f})`)
    return i === -1 ? Number.MAX_SAFE_INTEGER : i
  }
  return files.sort((a, b) => rank(a) - rank(b) || a.localeCompare(b)).map((f) => parseMemory(f, readFileSync(join(dir, f), 'utf8')))
}

/** A remark corrected: its whole file, as written. */
export function writeMemory(dir: string, file: string, text: string): boolean {
  if (!safe(file) || !existsSync(join(dir, file))) return false
  writeFileSync(join(dir, file), text.endsWith('\n') ? text : `${text}\n`, 'utf8')
  return true
}

/** A remark removed: its file, and its line in the index. */
export function removeMemory(dir: string, file: string): boolean {
  if (!safe(file) || !existsSync(join(dir, file))) return false
  rmSync(join(dir, file))
  const index = join(dir, INDEX)
  if (existsSync(index)) {
    const lines = readFileSync(index, 'utf8').split('\n')
    writeFileSync(index, lines.filter((l) => !l.includes(`(${file})`)).join('\n'), 'utf8')
  }
  return true
}

/** Each remark's last change, by file: to tell a new or changed remark from one already seen. */
export function memoryStamps(dir: string): Map<string, number> {
  const stamps = new Map<string, number>()
  if (!existsSync(dir)) return stamps
  for (const f of readdirSync(dir).filter(safe)) {
    try {
      stamps.set(f, statSync(join(dir, f)).mtimeMs)
    } catch {
      /* gone meanwhile */
    }
  }
  return stamps
}

/** The remarks written since `before`: new files, or files changed. */
export const changedSince = (before: Map<string, number>, now: Map<string, number>): string[] =>
  [...now].filter(([f, t]) => before.get(f) !== t).map(([f]) => f)
