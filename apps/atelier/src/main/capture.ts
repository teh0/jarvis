import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { matches, keepVersion, segment, type DocumentKind } from './documents.js'

/**
 * Capture: the atelier catches the documents a workflow writes in the
 * worktree, and stores each version in the database (`documents.ts`).
 *
 * The workflow knows nothing of it. It writes its files as usual; a
 * `PostToolUse` hook on the write tools notifies the atelier, and a catch-up
 * on every poll and at session end takes what gets written otherwise —
 * superpowers keeps its journal through shell scripts, which the hook does not
 * see. Changing workflow means writing a sheet: the patterns come from it.
 */
export type CaptureSpec = { tabs: { plan: string; journal: string }; keep: string[] }

/**
 * The files matching a relative pattern (`docs/plans/*.md`), newest first. A
 * `*` spans a single segment; no `**`: sheets do not need it, and walking a
 * whole repo recursively on every poll would be costly.
 */
export function findFiles(root: string, pattern: string): string[] {
  let candidates = [root]
  for (const s of pattern.split('/').filter(Boolean)) {
    if (!s.includes('*')) {
      candidates = candidates.map((d) => join(d, s))
      continue
    }
    const re = segment(s)
    candidates = candidates.flatMap((d) => {
      try {
        return readdirSync(d)
          .filter((n) => re.test(n))
          .map((n) => join(d, n))
      } catch {
        return []
      }
    })
  }
  return candidates
    .flatMap((p) => {
      try {
        const st = statSync(p)
        return st.isFile() ? [{ p, t: st.mtimeMs }] : []
      } catch {
        return []
      }
    })
    .sort((a, b) => b.t - a.t)
    .map((x) => x.p)
}

/** A document's type, from the tab it fills. */
export const documentKindOf = (path: string, tabs: CaptureSpec['tabs']): DocumentKind =>
  matches(tabs.plan, path) ? 'plan' : matches(tabs.journal, path) ? 'journal' : 'autre'

/**
 * What was already read, per file: date and size. The board catches up every
 * second and a half, for every ticket; rereading and hashing each file every
 * time would be wasted work. The hash in the database stays the judge: this
 * only saves the reads.
 */
const seen = new Map<string, string>()

/**
 * Store in the database a version of each document the sheet names (tabs and
 * `keep`), if it changed. Returns the number of versions added.
 */
export function captureDocuments(ticket: string, worktree: string, f: CaptureSpec): number {
  if (!worktree) return 0
  let added = 0
  for (const pattern of new Set([f.tabs.plan, f.tabs.journal, ...f.keep]))
    for (const p of findFiles(worktree, pattern)) {
      try {
        const st = statSync(p)
        const key = `${ticket}\0${p}`
        const stamp = `${st.mtimeMs}:${st.size}`
        if (seen.get(key) === stamp) continue
        const path = relative(worktree, p).split(sep).join('/')
        if (keepVersion(ticket, path, documentKindOf(path, f.tabs), readFileSync(p, 'utf8')))
          added += 1
        seen.set(key, stamp)
      } catch {
        /* deleted in the meantime: the previous version stays */
      }
    }
  return added
}
