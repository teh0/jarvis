import { execFileSync } from 'node:child_process'
import { existsSync, statSync } from 'node:fs'
import { basename, join } from 'node:path'
import { findRepos } from './projects.js'

/**
 * The repositories on this Mac (Theo, 2026-10-15: Jarvis works local first — a project is made of
 * folders that are here, never of a remote one). Found under the roots, the last touched first.
 */
export type LocalRepo = { path: string; name: string; touchedAt: number }

/** When a repo was last worked in: its index moves at every commit, add and checkout. */
function touchedAt(repo: string): number {
  for (const f of ['index', 'HEAD']) {
    try {
      return statSync(join(repo, '.git', f)).mtimeMs
    } catch {
      /* the next one */
    }
  }
  return 0
}

/**
 * The repos under `roots`, each once, the last touched first. A folder whose `.git` is a file — a
 * worktree, a submodule — is someone else's copy, not a repo of its own; `skip` leaves out whole
 * trees (Jarvis's own worktrees).
 */
export function localRepos(roots: string[], skip: string[] = []): LocalRepo[] {
  const seen = new Set<string>()
  const out: LocalRepo[] = []
  for (const root of roots)
    for (const path of findRepos(root)) {
      if (seen.has(path) || skip.some((s) => path === s || path.startsWith(`${s}/`))) continue
      seen.add(path)
      try {
        if (!statSync(join(path, '.git')).isDirectory()) continue
      } catch {
        continue
      }
      out.push({ path, name: basename(path), touchedAt: touchedAt(path) })
    }
  return out.sort((a, b) => b.touchedAt - a.touchedAt)
}

/** The repos right inside a folder picked by hand that isn't one (`~/Sites/clients/basta/`). */
export const reposIn = (folder: string): string[] =>
  findRepos(folder, 2).filter((p) => p !== folder || existsSync(join(p, '.git')))

/** A folder picked by hand, made a repo if it wasn't, with the first commit a worktree needs. */
/** A repository with no file on its checked-out branch (a project being created): nothing but an empty first commit. */
export function repoIsEmpty(path: string): boolean {
  try {
    return execFileSync('git', ['-C', path, 'ls-files'], { encoding: 'utf8', timeout: 10_000, stdio: ['ignore', 'pipe', 'ignore'] }).trim() === ''
  } catch {
    return false
  }
}

export function ensureRepo(path: string): void {
  const git = (...args: string[]): string => execFileSync('git', ['-C', path, ...args], { encoding: 'utf8', timeout: 10_000, stdio: ['ignore', 'pipe', 'ignore'] })
  if (!existsSync(join(path, '.git'))) git('init', '-b', 'main')
  try {
    git('rev-parse', '--verify', 'HEAD')
  } catch {
    git('commit', '--allow-empty', '-m', 'Départ')
  }
}
