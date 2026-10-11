import { existsSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { documentKindOf, type CaptureSpec } from './capture.js'
import { contentHash, keepVersion, versions, type DocumentKind } from './documents.js'

/**
 * Importing the earlier copies. The atelier used to keep a ticket's documents
 * on disk, in its data folder: `garde/<relative path>`, and even earlier the
 * journal alone, in `journal/<plan folder>/`. All of it goes into the
 * database, dated by the file's last write, then the folder goes.
 *
 * It can be replayed without duplicating anything: a version already in the
 * database (same path, same hash) is not imported again. An interruption
 * midway resumes at the next launch.
 */
type OldCopy = { path: string; type: DocumentKind; content: string; modifiedAt: number }

/** All files in a folder, at any depth. */
function filesIn(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name)
    return e.isDirectory() ? filesIn(p) : e.isFile() ? [p] : []
  })
}

const readOldCopy = (p: string, path: string, type: DocumentKind): OldCopy => ({
  path,
  type,
  content: readFileSync(p, 'utf8'),
  modifiedAt: statSync(p).mtimeMs,
})

/**
 * The original path of an old journal: `journal/<plan>/progress.md` came from
 * `.superpowers/sdd/<plan>/progress.md`, i.e. the journal tab's pattern with
 * the `*` standing for the plan folder. Without a fitting pattern, the copy's
 * path is kept.
 */
function oldJournalPath(f: CaptureSpec | null, planDir: string, name: string): string {
  const pattern = f?.tabs.journal ?? ''
  const segments = pattern.split('/')
  if (segments.filter((s) => s.includes('*')).length === 1 && segments.at(-1) === name)
    return pattern.replace(/[^/]*\*[^/]*/, planDir)
  return `journal/${planDir}/${name}`
}

/** Import each ticket's copies into the database, then delete them. Returns the number of versions imported. */
export function importOldCopies(root: string, workflowSheetOf: (ticket: string) => CaptureSpec | null): number {
  let tickets: string[]
  try {
    tickets = readdirSync(root)
  } catch {
    return 0
  }
  let imported = 0
  for (const t of tickets) {
    const keptDir = join(root, t, 'garde')
    const oldJournalDir = join(root, t, 'journal')
    if (!existsSync(keptDir) && !existsSync(oldJournalDir)) continue
    try {
      const f = workflowSheetOf(t)
      const copies: OldCopy[] = []
      if (existsSync(oldJournalDir))
        for (const p of filesIn(oldJournalDir)) {
          const [planDir, ...rest] = relative(oldJournalDir, p).split(sep)
          if (rest.length !== 1) continue
          copies.push(readOldCopy(p, oldJournalPath(f, planDir, rest[0]), 'journal'))
        }
      if (existsSync(keptDir))
        for (const p of filesIn(keptDir)) {
          const path = relative(keptDir, p).split(sep).join('/')
          copies.push(readOldCopy(p, path, f ? documentKindOf(path, f.tabs) : 'autre'))
        }
      // In the order they were written: the latest version must be the most recent.
      for (const x of copies.sort((a, b) => a.modifiedAt - b.modifiedAt)) {
        const hash = contentHash(x.content)
        if (versions(t, x.path).some((v) => v.hash === hash)) continue
        if (keepVersion(t, x.path, x.type, x.content, new Date(x.modifiedAt).toISOString())) imported += 1
      }
      rmSync(keptDir, { recursive: true, force: true })
      rmSync(oldJournalDir, { recursive: true, force: true })
    } catch (e) {
      // A ticket that resists does not block the others; its copies stay on
      // disk, and the next launch will retry.
      console.log('[atelier] reprise des copies de', t, ':', e instanceof Error ? e.message : String(e))
    }
  }
  return imported
}
