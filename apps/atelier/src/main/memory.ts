import { existsSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import type { Memory } from '../shared/types.js'

/**
 * A project's memory, in Claude Code's shape (Theo, 2026-10-14): one Markdown file per remark,
 * with a front matter (name, description, type), and `MEMORY.md`, the index it loads first — one
 * line per file. It lives in the repo, `.jarvis/memory/` (Theo, 2026-10-15: a memory common to
 * every dev, through git): each session writes in its own folder's copy (`autoMemoryDirectory`)
 * and commits it; a ticket's remarks reach the others when its PR merges. The project page reads
 * it, corrects it, removes from it.
 */

const INDEX = 'MEMORY.md'

/** Where a folder of the project (the person's, or a ticket's worktree) keeps its memory. */
export const memoryDirOf = (folder: string): string => join(folder, '.jarvis', 'memory')

/** A field of the front matter, at any depth (`type` is under `metadata`). */
function field(front: string, key: string): string {
  const m = new RegExp(`^\\s*${key}:\\s*(.*)$`, 'm').exec(front)
  return m ? m[1].trim().replace(/^["']|["']$/g, '') : ''
}

/** A memory file read: its front matter's fields, and its body. */
export function parseMemory(file: string, text: string, updated = 0): Memory {
  const m = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(text)
  const front = m?.[1] ?? ''
  return {
    file,
    name: field(front, 'name') || file.replace(/\.md$/, ''),
    description: field(front, 'description'),
    type: field(front, 'type'),
    text,
    body: (m?.[2] ?? text).trim(),
    updated,
  }
}

/** A file name the folder may hold: no path, no index. */
const safe = (file: string): boolean => file === basename(file) && file.endsWith('.md') && file !== INDEX

/** The remarks, the last learned first: a register reads by date. */
export function readMemories(dir: string): Memory[] {
  if (!existsSync(dir)) return []
  const files = readdirSync(dir).filter(safe)
  return files
    .map((f) => parseMemory(f, readFileSync(join(dir, f), 'utf8'), statSync(join(dir, f)).mtimeMs))
    .sort((a, b) => b.updated - a.updated || a.file.localeCompare(b.file))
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
