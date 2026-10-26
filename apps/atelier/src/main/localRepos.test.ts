import { mkdirSync, mkdtempSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { describe, expect, it } from 'vitest'
import { ensureRepo, localRepos, reposIn } from './localRepos'

const root = mkdtempSync(join(tmpdir(), 'local-repos-'))
const repo = (rel: string, at: number): string => {
  const p = join(root, rel)
  mkdirSync(join(p, '.git'), { recursive: true })
  writeFileSync(join(p, '.git', 'index'), '')
  utimesSync(join(p, '.git', 'index'), at, at)
  return p
}

describe('the repositories on this Mac', () => {
  const old = repo('clients/basta/basta-app', 1_000)
  const recent = repo('internal/appwin-v2', 9_000)
  const skipped = repo('worktrees/appwin-v2/t1', 9_500)
  // A worktree: its .git is a file.
  mkdirSync(join(root, 'internal/copy'), { recursive: true })
  writeFileSync(join(root, 'internal/copy/.git'), 'gitdir: elsewhere')

  it('lists them once, the last touched first, without worktrees nor skipped trees', () => {
    const l = localRepos([root, join(root, 'internal')], [join(root, 'worktrees')])
    expect(l.map((r) => r.path)).toEqual([recent, old])
    expect(l[0].name).toBe('appwin-v2')
    expect(l.some((r) => r.path === skipped)).toBe(false)
  })

  it('finds the repos inside a folder that is not one', () => {
    expect(reposIn(join(root, 'clients/basta'))).toEqual([old])
  })

  it('makes an empty folder picked for a new project a repo on main with a first commit', () => {
    const p = join(root, 'nouveau')
    mkdirSync(p)
    ensureRepo(p)
    expect(execFileSync('git', ['-C', p, 'rev-parse', '--abbrev-ref', 'HEAD']).toString().trim()).toBe('main')
    expect(execFileSync('git', ['-C', p, 'rev-list', '--count', 'HEAD']).toString().trim()).toBe('1')
  })
})
