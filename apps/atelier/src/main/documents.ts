import { createHash } from 'node:crypto'
import { open, dbPath } from './db.js'

/**
 * What the atelier keeps of a workflow's documents: one row per VERSION, in
 * the database (decision 011, final section).
 *
 * The workflow writes its files as it pleases, in the worktree; it knows
 * nothing of this table. The atelier catches them (see `capture.ts`) and
 * stores them here, because the worktree will disappear and superpowers
 * erases its own journal. Every version stays: we want to see the plan
 * evolve.
 */
export type DocumentKind = 'plan' | 'journal' | 'autre'

export type Version = {
  id: number
  ticket: string
  /** relative to the ticket's worktree */
  path: string
  type: DocumentKind
  content: string
  hash: string
  written_at: string
}

export const contentHash = (content: string): string =>
  createHash('sha256').update(content).digest('hex')

/** A pattern segment as a regular expression: only `*` is special. */
export const segment = (s: string): RegExp =>
  new RegExp(`^${s.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^/]*')}$`)

/** Does a relative path match a pattern (`docs/plans/*.md`)? `*` spans one segment. */
export function matches(pattern: string, path: string): boolean {
  const m = pattern.split('/').filter(Boolean)
  const c = path.split('/').filter(Boolean)
  return m.length === c.length && m.every((s, i) => segment(s).test(c[i]))
}

/**
 * Store a version of a document, IF it differs from the latest: the board
 * rereads every second and a half, and an unchanged file is not a version.
 * Returns true when a row was added.
 *
 * `writtenAt` serves the import of earlier copies, which carry their own date.
 */
export function keepVersion(
  ticket: string,
  path: string,
  type: DocumentKind,
  content: string,
  writtenAt: string = new Date().toISOString(),
): boolean {
  const d = open(dbPath())
  const hash = contentHash(content)
  const latest = d
    .prepare(
      'select hash from document where ticket = ? and path = ? order by written_at desc, id desc limit 1',
    )
    .get(ticket, path) as { hash: string } | undefined
  if (latest?.hash === hash) return false
  d.prepare(
    'insert into document (ticket, path, type, content, hash, written_at) values (?, ?, ?, ?, ?, ?)',
  ).run(ticket, path, type, content, hash, writtenAt)
  return true
}

/**
 * A document's latest version. `target` is an exact path or a pattern: with a
 * pattern, the most recently written document wins, just as `findFiles`
 * returns the newest file first.
 */
export function latestVersion(ticket: string, target: string): Version | null {
  const d = open(dbPath())
  const paths = (
    d.prepare('select distinct path from document where ticket = ?').all(ticket) as {
      path: string
    }[]
  )
    .map((r) => r.path)
    .filter((c) => c === target || matches(target, c))
  if (paths.length === 0) return null
  return (d
    .prepare(
      `select * from document where ticket = ? and path in (${paths.map(() => '?').join(', ')})
       order by written_at desc, id desc limit 1`,
    )
    .get(ticket, ...paths) ?? null) as Version | null
}

/** All versions of a document, oldest first. */
export function versions(ticket: string, path: string): Version[] {
  return open(dbPath())
    .prepare('select * from document where ticket = ? and path = ? order by written_at, id')
    .all(ticket, path) as Version[]
}
