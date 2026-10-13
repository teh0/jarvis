import { readdirSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { basename, join } from 'node:path'
import { newLines } from './thread.js'

/**
 * Where a project's sessions leave their transcripts. Claude Code files a
 * session under its working folder, every character other than a letter or a
 * digit turned into "-": the project's own checkout, and each of its working
 * folders (tickets, setup, release) under the worktrees root.
 */
export const transcriptFolderOf = (cwd: string): string => cwd.replace(/[^a-zA-Z0-9]/g, '-')

/** Each transcript file of these working folders, from the given root. */
export function transcriptsUnder(roots: readonly string[], base = join(homedir(), '.claude', 'projects')): string[] {
  const prefixes = roots.map(transcriptFolderOf)
  let dirs: string[]
  try {
    dirs = readdirSync(base)
  } catch {
    return []
  }
  const out: string[] = []
  for (const d of dirs) {
    if (!prefixes.some((p) => d === p || d.startsWith(`${p}-`))) continue
    try {
      for (const f of readdirSync(join(base, d))) if (f.endsWith('.jsonl')) out.push(join(base, d, f))
    } catch {
      /* a folder that went away */
    }
  }
  return out
}

/**
 * Reads only what each transcript gained since last time: the first pass reads
 * them whole, the next ones only the new lines. `onText` gets the session's id
 * and the new text. A call stops once it has read `budget` bytes, so the first
 * pass over months of sessions doesn't freeze the app: the rest waits for the
 * next call.
 */
export function makeScanner(
  budget = 16 * 1024 * 1024,
): (files: readonly string[], onText: (session: string, text: string) => void) => void {
  const offsets = new Map<string, { offset: number; mtime: number }>()
  return (files, onText) => {
    let read = 0
    for (const f of files) {
      if (read >= budget) return
      let mtime: number
      try {
        mtime = statSync(f).mtimeMs
      } catch {
        continue
      }
      const seen = offsets.get(f)
      if (seen && seen.mtime === mtime) continue
      const r = newLines(f, seen?.offset ?? 0)
      read += r.offset - (r.restarted ? 0 : (seen?.offset ?? 0))
      offsets.set(f, { offset: r.offset, mtime })
      if (r.lines.length > 0) onText(basename(f, '.jsonl'), r.lines.join('\n'))
    }
  }
}
