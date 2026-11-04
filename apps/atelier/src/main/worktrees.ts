// Jarvis's worktrees as a list to look after (Réglages › Dossiers; Theo, 2026-11-04: « un endroit où voir tous les
// worktrees de nos projets pour les gérer », after 3.6 GB of leftovers found by hand): each folder under the
// worktrees' root, what uses it, its size, and what deleting it would lose.
import { execFile } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, renameSync, rmSync, statSync } from 'node:fs'
import { basename, dirname, join, relative, resolve, sep } from 'node:path'
import { promisify } from 'node:util'
import type { WorktreeFacts, WorktreeUse } from '../shared/worktrees.js'

const run = promisify(execFile)
const out = async (cwd: string, ...args: string[]): Promise<string> => {
  try {
    return (await run('git', ['-C', cwd, ...args], { timeout: 15_000 })).stdout.trim()
  } catch {
    return ''
  }
}

/** Whether `path` is a folder of the root's own, two levels down (`<root>/<project>/<folder>`): never anything else. */
export function insideRoot(root: string, path: string): boolean {
  const rel = relative(resolve(root), resolve(path))
  return rel !== '' && !rel.startsWith('..') && !rel.startsWith(sep) && rel.split(sep).length === 2
}

/** Every worktree under the root, its facts read from git and the disk; `useOf` says what of Jarvis's holds it. */
export async function listWorktrees(root: string, useOf: (path: string, project: string, folder: string) => WorktreeUse): Promise<WorktreeFacts[]> {
  if (!existsSync(root)) return []
  // A hidden folder is Jarvis's own (`.removing`, where deleted folders wait to be erased): never a worktree.
  const dirs = readdirSync(root, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith('.'))
    .flatMap((p) => readdirSync(join(root, p.name), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => ({ project: p.name, folder: d.name, path: join(root, p.name, d.name) })))
  return Promise.all(
    dirs.map(async ({ project, folder, path }) => {
      const git = existsSync(join(path, '.git'))
      const [size, gitDir, status, branch, remotes, unpushed] = await Promise.all([
        run('du', ['-sk', path], { timeout: 30_000 }).then((r) => Number(r.stdout.split('\t')[0]) * 1024).catch(() => 0),
        git ? out(path, 'rev-parse', '--git-dir') : Promise.resolve(''),
        git ? out(path, 'status', '--porcelain') : Promise.resolve(''),
        git ? out(path, 'branch', '--show-current') : Promise.resolve(''),
        git ? out(path, 'remote') : Promise.resolve(''),
        git ? out(path, 'rev-list', '--count', 'HEAD', '--not', '--remotes') : Promise.resolve(''),
      ])
      return {
        path,
        project,
        folder,
        branch,
        size,
        changed: status ? status.split('\n').length : 0,
        // Without a remote, nothing was ever pushed: the count would say every commit, which says nothing.
        unpushed: remotes ? Number(unpushed) || 0 : null,
        // A `.git` git no longer follows (its repository's entry pruned): what it holds can't be counted, so it isn't « nothing ».
        linked: !git || gitDir !== '',
        modifiedAt: statSync(path).mtime.toISOString(),
        use: useOf(path, project, folder),
      }
    }),
  )
}

/**
 * Remove one worktree: through its repository when it has one (`git worktree remove`, then `prune`), so the repo
 * forgets it; else the folder alone, set aside in `<root>/.removing` at once and erased behind, so a folder of
 * gigabytes never holds Jarvis up. Its branch and commits stay in the repository. Refused outside the root.
 */
export async function removeWorktree(root: string, path: string): Promise<boolean> {
  if (!insideRoot(root, path) || !existsSync(path)) return false
  const common = await out(path, 'rev-parse', '--path-format=absolute', '--git-common-dir')
  const repo = common.endsWith(`${sep}.git`) && existsSync(common) ? dirname(common) : ''
  const bin = join(root, '.removing')
  const moved = join(bin, `${basename(path)}-${Date.now()}`)
  try {
    mkdirSync(bin, { recursive: true })
    renameSync(path, moved)
    execFile('rm', ['-rf', moved], () => undefined)
  } catch {
    rmSync(path, { recursive: true, force: true })
  }
  if (repo) await out(repo, 'worktree', 'prune')
  // Its project's folder, left empty, goes too.
  const parent = dirname(path)
  if (existsSync(parent) && readdirSync(parent).length === 0) rmSync(parent, { recursive: true, force: true })
  return !existsSync(path)
}
