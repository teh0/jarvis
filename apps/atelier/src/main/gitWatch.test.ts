import { afterEach, describe, expect, it } from 'vitest'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { gitDirsOf, gitWatch, meaningful, type GitWatch } from './gitWatch'

const git = (cwd: string, ...args: string[]): string => execFileSync('git', ['-C', cwd, ...args], { env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' } }).toString().trim()

function repo(): string {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'gitwatch-')))
  git(dir, 'init', '-q', '-b', 'main')
  git(dir, 'config', 'user.email', 'a@b.c')
  git(dir, 'config', 'user.name', 'A')
  writeFileSync(join(dir, 'a.txt'), 'a\n')
  git(dir, 'add', '.')
  git(dir, 'commit', '-qm', 'first')
  return dir
}

/** How many times it was told, once the writes have had time to settle. */
async function told(w: GitWatch, root: string, act: () => void): Promise<number> {
  let n = 0
  const off = w.subscribe(root, () => n++)
  // The system may still be telling of the repo's own making, just before: counted from the act on.
  await new Promise((r) => setTimeout(r, 500))
  n = 0
  act()
  await new Promise((r) => setTimeout(r, 700))
  off()
  return n
}

const dirs: string[] = []
let w: GitWatch
afterEach(() => {
  w?.close()
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true })
})

describe('gitWatch', () => {
  it("keeps to what can move the repo's state", () => {
    expect(meaningful('src/a.ts')).toBe(true)
    expect(meaningful('.git/HEAD')).toBe(true)
    expect(meaningful('.git/refs/heads/main')).toBe(true)
    expect(meaningful('.git/objects/ab/cdef')).toBe(false)
    expect(meaningful('node_modules/x/index.js')).toBe(false)
    expect(meaningful('apps/web/.next/cache/x')).toBe(false)
  })

  it('tells a file written in the folder once, when the writes settle', async () => {
    const dir = repo()
    dirs.push(dir)
    w = gitWatch({ settle: 100 })
    const n = await told(w, dir, () => {
      writeFileSync(join(dir, 'b.txt'), 'b\n')
      writeFileSync(join(dir, 'c.txt'), 'c\n')
    })
    expect(n).toBe(1)
  })

  it('stays quiet for a dependency or a build written, and for git read without its locks', async () => {
    const dir = repo()
    dirs.push(dir)
    w = gitWatch({ settle: 100 })
    const n = await told(w, dir, () => {
      mkdirSync(join(dir, 'node_modules', 'x'), { recursive: true })
      writeFileSync(join(dir, 'node_modules', 'x', 'i.js'), '1')
      git(dir, 'status', '--porcelain')
    })
    expect(n).toBe(0)
  })

  it("tells a worktree's commit, though its git lives in the main repo", async () => {
    const dir = repo()
    const tree = join(realpathSync(mkdtempSync(join(tmpdir(), 'gitwatch-wt-'))), 'feat')
    dirs.push(dir, tree)
    git(dir, 'worktree', 'add', '-q', '-b', 'feat', tree)
    expect(gitDirsOf(tree)?.common).toBe(join(dir, '.git'))
    writeFileSync(join(tree, 'd.txt'), 'd\n')
    git(tree, 'add', '.')
    w = gitWatch({ settle: 100 })
    const n = await told(w, tree, () => git(tree, 'commit', '-qm', 'in the worktree'))
    expect(n).toBeGreaterThanOrEqual(1)
  })

  it('lets the folder go once nobody listens', async () => {
    const dir = repo()
    dirs.push(dir)
    w = gitWatch({ settle: 50 })
    let n = 0
    w.subscribe(dir, () => n++)()
    writeFileSync(join(dir, 'e.txt'), 'e\n')
    await new Promise((r) => setTimeout(r, 300))
    expect(n).toBe(0)
  })
})
