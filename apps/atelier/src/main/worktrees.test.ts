import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { insideRoot, listWorktrees, removeWorktree } from './worktrees'
import { byProject, deletable, leftovers } from '../shared/worktrees'

const git = (cwd: string, ...args: string[]): string => execFileSync('git', ['-C', cwd, ...args], { encoding: 'utf8' })
let tmp = ''
afterEach(() => tmp && rmSync(tmp, { recursive: true, force: true }))

/** A repository with three worktrees under a root of its own: one clean, one with work never committed, one git lost. */
function setUp(): { root: string; repo: string } {
  tmp = mkdtempSync(join(tmpdir(), 'worktrees-'))
  const repo = join(tmp, 'repo')
  const root = join(tmp, 'root')
  mkdirSync(repo)
  git(repo, 'init', '-q', '-b', 'main')
  git(repo, '-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-q', '--allow-empty', '-m', 'start')
  for (const name of ['clean', 'dirty', 'lost']) git(repo, 'worktree', 'add', '-q', '-b', name, join(root, 'repo', name))
  writeFileSync(join(root, 'repo', 'dirty', 'draft.md'), 'never committed')
  // Its repository's entry gone, as a prune leaves a folder Jarvis had renamed.
  rmSync(join(repo, '.git', 'worktrees', 'lost'), { recursive: true })
  return { root, repo }
}

describe("Jarvis's worktrees", () => {
  it('lists each with its branch, what was never committed, and whether git still follows it', async () => {
    const { root } = setUp()
    const list = await listWorktrees(root, () => ({ kind: 'none' }))
    const of = (folder: string) => list.find((w) => w.folder === folder)!
    expect(of('clean')).toMatchObject({ project: 'repo', branch: 'clean', changed: 0, linked: true, unpushed: null })
    expect(of('dirty')).toMatchObject({ changed: 1, linked: true })
    expect(of('lost').linked).toBe(false)
    // The leftovers taken at once: never one with work never committed, nor one git can't count.
    expect(leftovers(list).map((w) => w.folder)).toEqual(['clean'])
  })

  it("lets one delete only what nothing live holds", () => {
    const base = { path: '', project: '', folder: '', branch: '', size: 0, changed: 0, unpushed: null, linked: true, modifiedAt: '' }
    expect(deletable({ ...base, use: { kind: 'none' } })).toBe(true)
    expect(deletable({ ...base, use: { kind: 'mission', number: 1, title: '', status: 'done', project: '' } })).toBe(true)
    expect(deletable({ ...base, use: { kind: 'mission', number: 1, title: '', status: 'paused', project: '' } })).toBe(false)
    expect(deletable({ ...base, use: { kind: 'setup', project: '' } })).toBe(false)
  })

  it('removes one, its repository forgetting it, its branch kept; never a folder outside the root', async () => {
    const { root, repo } = setUp()
    expect(await removeWorktree(root, join(root, 'repo', 'clean'))).toBe(true)
    expect(existsSync(join(root, 'repo', 'clean'))).toBe(false)
    expect(git(repo, 'worktree', 'list')).not.toContain('clean')
    expect(git(repo, 'branch', '--list', 'clean')).toContain('clean')
    expect(insideRoot(root, repo)).toBe(false)
    expect(await removeWorktree(root, repo)).toBe(false)
    expect(existsSync(repo)).toBe(true)
  })
})

describe('the worktrees by project', () => {
  const w = (path: string, project: string, size: number, owner?: { path: string; name: string }) =>
    ({ path, project, folder: path, branch: '', size, changed: 0, unpushed: null, linked: true, modifiedAt: '', use: { kind: 'none' as const }, owner })
  it('groups by the declared project, the heaviest first, and keeps a worktree Jarvis no longer knows on its own', () => {
    const shop = { path: '/code/shop', name: 'Shop' }
    const g = byProject([w('a', 'shop', 1, shop), w('b', 'gone', 5), w('c', 'shop', 3, shop)])
    expect(g.map((x) => [x.name, x.size, x.worktrees.map((y) => y.path)])).toEqual([['gone', 5, ['b']], ['Shop', 4, ['c', 'a']]])
    expect(g[1].owner).toEqual(shop)
  })
})
