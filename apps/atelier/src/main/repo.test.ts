import { execFileSync } from 'node:child_process'
import { mkdtempSync, writeFileSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { existsSync } from 'node:fs'
import { mkdirSync } from 'node:fs'
import { applyBranch, applyPreview, defaultBranch, folderChildren, folderFiles, freeWorktree, setupWorktree, branchDiff, fileContent, fileDiff, mergeNumstat, projectOverview, treeSnapshot, turnChanges, worktree } from './repo.js'

describe('mergeNumstat', () => {
  it('joins each file\'s numbers and kind; a binary counts zero', () => {
    const f = mergeNumstat('3\t1\tsrc/a.ts\n-\t-\tlogo.png\n0\t9\tvieux.ts\n', 'M\tsrc/a.ts\nA\tlogo.png\nD\tvieux.ts\n')
    expect(f).toEqual([
      { path: 'src/a.ts', status: 'M', additions: 3, deletions: 1 },
      { path: 'logo.png', status: 'A', additions: 0, deletions: 0 },
      { path: 'vieux.ts', status: 'D', additions: 0, deletions: 9 },
    ])
  })
})

describe('branchDiff', () => {
  it('returns the commits since the base, their files, and the uncommitted work separately', async () => {
    const d = mkdtempSync(join(tmpdir(), 'depot-'))
    const g = (...a: string[]): string =>
      execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd: d, encoding: 'utf8' })
    g('init', '-q', '-b', 'main')
    writeFileSync(join(d, 'a.txt'), 'un\ndeux\n')
    g('add', '.')
    g('commit', '-q', '-m', 'base')
    g('checkout', '-q', '-b', 'feat/x')
    writeFileSync(join(d, 'a.txt'), 'un\ntrois\n')
    g('commit', '-q', '-am', 'change a')
    writeFileSync(join(d, 'a.txt'), 'un\ntrois\nquatre\n')
    writeFileSync(join(d, 'neuf.txt'), 'x\ny\n')
    // The default branch is read from origin/HEAD, missing here: we name it.
    g('symbolic-ref', 'refs/remotes/origin/HEAD', 'refs/remotes/origin/main')
    g('update-ref', 'refs/remotes/origin/main', 'main')
    const r = await branchDiff(d)
    expect(r?.base).toBe('main')
    expect(r?.commits.map((c) => c.subject)).toEqual(['change a'])
    expect(r?.files).toEqual([{ path: 'a.txt', status: 'M', additions: 1, deletions: 1 }])
    expect(r?.uncommitted).toEqual([
      { path: 'a.txt', status: 'M', additions: 1, deletions: 0 },
      { path: 'neuf.txt', status: '?', additions: 2, deletions: 0 },
    ])
    const p = await fileDiff(d, 'a.txt', 'branch')
    expect(p.text.split('\n')).toEqual(['@@ -1,2 +1,2 @@', ' un', '-deux', '+trois'])
    const n = await fileDiff(d, 'neuf.txt', 'worktree')
    expect(n.text).toContain('+x')
    // What a turn changed: since the commit it began on, what it committed and what lies on the disk together.
    const base = g('rev-parse', 'main').trim()
    const s = await fileDiff(d, 'a.txt', { since: base })
    expect(s.text.split('\n')).toEqual(['@@ -1,2 +1,3 @@', ' un', '-deux', '+trois', '+quatre'])
    expect((await fileDiff(d, 'neuf.txt', { since: base })).text).toContain('+y')
  })
})

describe('fileContent', () => {
  const repoWith = (): { d: string; g: (...a: string[]) => string } => {
    const d = mkdtempSync(join(tmpdir(), 'contenu-'))
    const g = (...a: string[]): string => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd: d, encoding: 'utf8' })
    g('init', '-q', '-b', 'main')
    return { d, g }
  }

  it('reads a file as it is on the disk, with the lines it changed since HEAD: added apart from modified', async () => {
    const { d, g } = repoWith()
    writeFileSync(join(d, 'a.ts'), 'un\ndeux\ntrois\n')
    g('add', '.')
    g('commit', '-q', '-m', 'base')
    writeFileSync(join(d, 'a.ts'), 'un\nDEUX\ntrois\nquatre\ncinq\n')
    const c = await fileContent(d, 'a.ts')
    expect(c).toEqual({ kind: 'text', text: 'un\nDEUX\ntrois\nquatre\ncinq\n', truncated: false, added: [4, 5], modified: [2] })
    writeFileSync(join(d, 'neuf.ts'), 'x\n')
    expect(await fileContent(d, 'neuf.ts')).toEqual({ kind: 'text', text: 'x\n', truncated: false, added: [], modified: [] })
  })

  it('refuses a path that leaves the folder, by .. , as absolute, or through a link', async () => {
    const { d } = repoWith()
    const outside = mkdtempSync(join(tmpdir(), 'dehors-'))
    writeFileSync(join(outside, 'secret'), 'clé')
    execFileSync('ln', ['-s', join(outside, 'secret'), join(d, 'lien')])
    expect(await fileContent(d, `../${outside.split('/').pop()}/secret`)).toEqual({ kind: 'refused' })
    expect(await fileContent(d, join(outside, 'secret'))).toEqual({ kind: 'refused' })
    expect(await fileContent(d, 'lien')).toEqual({ kind: 'refused' })
    expect(await fileContent(d, 'absent.ts')).toEqual({ kind: 'missing' })
  })

  it('cuts a long file and says so, tells a binary, and gives an image as itself', async () => {
    const { d } = repoWith()
    writeFileSync(join(d, 'long.txt'), Array.from({ length: 9000 }, (_, i) => `ligne ${i + 1}`).join('\n'))
    const long = await fileContent(d, 'long.txt')
    expect(long.kind === 'text' && long.truncated).toBe(true)
    expect(long.kind === 'text' && long.text.split('\n')).toHaveLength(5000)
    writeFileSync(join(d, 'blob.bin'), Buffer.from([0x50, 0x4b, 0x00, 0x01, 0x02]))
    expect(await fileContent(d, 'blob.bin')).toEqual({ kind: 'binary' })
    const png = Buffer.from('89504e470d0a1a0a', 'hex')
    writeFileSync(join(d, 'logo.png'), png)
    expect(await fileContent(d, 'logo.png')).toEqual({ kind: 'image', src: `data:image/png;base64,${png.toString('base64')}` })
  })
})

describe('linkEnvs', () => {
  it('links every .env of the repo, at any depth; an identical copy becomes a link, an edited one stays', async () => {
    const { execFileSync } = await import('node:child_process')
    const { mkdtempSync, writeFileSync, mkdirSync, lstatSync, readFileSync } = await import('node:fs')
    const { tmpdir } = await import('node:os')
    const { join } = await import('node:path')
    const { linkEnvs } = await import('./repo')
    const d = mkdtempSync(join(tmpdir(), 'repo-env-'))
    const g = (...a: string[]): string => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd: d }).toString()
    g('init', '-q', '-b', 'main')
    writeFileSync(join(d, '.gitignore'), '.env*\n')
    g('add', '.'); g('commit', '-qm', 'init')
    mkdirSync(join(d, 'apps', 'api'), { recursive: true })
    mkdirSync(join(d, 'apps', 'web'), { recursive: true })
    writeFileSync(join(d, 'apps', 'api', '.env'), 'A=1')
    writeFileSync(join(d, 'apps', 'web', '.env.local'), 'B=1')
    writeFileSync(join(d, '.env'), 'C=1')
    const wt = mkdtempSync(join(tmpdir(), 'repo-env-wt-'))
    mkdirSync(join(wt, 'apps', 'web'), { recursive: true })
    writeFileSync(join(wt, 'apps', 'web', '.env.local'), 'B=1') // an older ticket's copy, unchanged
    writeFileSync(join(wt, '.env'), 'C=2') // edited in the worktree
    const r = await linkEnvs(d, wt)
    expect(r).toEqual({ linked: 2, kept: ['.env'], errors: [] })
    expect(lstatSync(join(wt, 'apps', 'api', '.env')).isSymbolicLink()).toBe(true)
    expect(lstatSync(join(wt, 'apps', 'web', '.env.local')).isSymbolicLink()).toBe(true)
    // One changed in the repo is changed in the worktree.
    writeFileSync(join(d, 'apps', 'api', '.env'), 'A=2')
    expect(readFileSync(join(wt, 'apps', 'api', '.env'), 'utf8')).toBe('A=2')
    expect(await linkEnvs(d, wt)).toEqual({ linked: 0, kept: ['.env'], errors: [] })
  })
})

describe('applyPreview', () => {
  it('says what a branch would send to main: its commits, the top folders it touches, and work left uncommitted', () => {
    const dir = mkdtempSync(join(tmpdir(), 'apply-'))
    const git = (...a: string[]): string => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd: dir, encoding: 'utf8' })
    git('init', '-q', '-b', 'main')
    writeFileSync(join(dir, 'README.md'), 'x\n')
    git('add', '-A')
    git('commit', '-qm', 'base')
    git('checkout', '-qb', 'jarvis/setup')
    execFileSync('mkdir', ['-p', join(dir, 'bo'), join(dir, 'backend')])
    writeFileSync(join(dir, 'bo', 'a.sql'), 'a\n')
    writeFileSync(join(dir, 'backend', 'b.sql'), 'b\n')
    git('add', '-A')
    git('commit', '-qm', 'move')
    return applyPreview(dir).then(async (p) => {
      expect(p).toEqual({ commits: 1, folders: ['backend/', 'bo/'], dirty: false, base: 'main', remote: false })
      writeFileSync(join(dir, 'README.md'), 'y\n')
      expect((await applyPreview(dir)).dirty).toBe(true)
    })
  })

  it("measures against the branch the session declared, the project's working branch", async () => {
    const dir = mkdtempSync(join(tmpdir(), 'apply-'))
    const git = (...a: string[]): string => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd: dir, encoding: 'utf8' })
    git('init', '-q', '-b', 'main')
    git('commit', '-q', '--allow-empty', '-m', 'base')
    git('checkout', '-qb', 'dev')
    git('commit', '-q', '--allow-empty', '-m', 'work on dev')
    git('checkout', '-qb', 'jarvis/setup')
    writeFileSync(join(dir, 'AGENTS.md'), 'x\n')
    git('add', '-A')
    git('commit', '-qm', 'foundation')
    expect(await applyPreview(dir, 'dev')).toEqual({ commits: 1, folders: ['AGENTS.md'], dirty: false, base: 'dev', remote: false })
  })
})

describe('applyBranch', () => {
  it('applies a project with no remote by merging its branch into the person\'s main', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'local-'))
    const git = (cwd: string, ...a: string[]): string => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd, encoding: 'utf8' })
    git(dir, 'init', '-q', '-b', 'main')
    git(dir, 'commit', '-q', '--allow-empty', '-m', 'Départ')
    const wt = join(mkdtempSync(join(tmpdir(), 'wt-')), 'jarvis-setup')
    git(dir, 'worktree', 'add', '-q', '-b', 'jarvis/setup', wt)
    writeFileSync(join(wt, 'app.ts'), 'x\n')
    git(wt, 'add', '-A')
    git(wt, 'commit', '-qm', 'socle')
    expect(await applyBranch(wt, dir, 'jarvis/setup', 'Mise en place')).toEqual({ ok: true, reason: '', url: '' })
    expect(existsSync(join(dir, 'app.ts'))).toBe(true)
  })
})

describe('setupWorktree', () => {
  it("sets aside a folder left by another repository, and makes a fresh one for this one", async () => {
    const git = (cwd: string, ...a: string[]): string => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd, encoding: 'utf8' })
    const home = mkdtempSync(join(tmpdir(), 'setup-'))
    const old = join(home, 'old')
    execFileSync('mkdir', ['-p', old])
    git(old, 'init', '-q', '-b', 'main')
    git(old, 'commit', '-q', '--allow-empty', '-m', 'old')
    const wt = join(home, 'wt', 'jarvis-setup')
    git(old, 'worktree', 'add', '-q', '-b', 'jarvis/setup', wt)
    writeFileSync(join(wt, 'leftover.txt'), 'last night\n')
    // The project made again under the same name: a new repository.
    const fresh = join(home, 'fresh')
    execFileSync('mkdir', ['-p', fresh])
    git(fresh, 'init', '-q', '-b', 'main')
    git(fresh, 'commit', '-q', '--allow-empty', '-m', 'Départ')
    await setupWorktree(fresh, wt, 'jarvis/setup')
    expect(existsSync(join(wt, 'leftover.txt'))).toBe(false)
    expect(git(wt, 'log', '--format=%s', '-1').trim()).toBe('Départ')
    const aside = readdirSync(join(home, 'wt')).filter((n) => n.startsWith('jarvis-setup.ancien-'))
    expect(aside.length).toBe(1)
    expect(existsSync(join(home, 'wt', aside[0], 'leftover.txt'))).toBe(true)
  })
  it('keeps the folder that is this repository\'s own', async () => {
    const git = (cwd: string, ...a: string[]): string => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd, encoding: 'utf8' })
    const home = mkdtempSync(join(tmpdir(), 'own-'))
    const repo = join(home, 'repo')
    execFileSync('mkdir', ['-p', repo])
    git(repo, 'init', '-q', '-b', 'main')
    git(repo, 'commit', '-q', '--allow-empty', '-m', 'Départ')
    const wt = join(home, 'wt', 'jarvis-setup')
    await setupWorktree(repo, wt, 'jarvis/setup')
    writeFileSync(join(wt, 'work.txt'), 'in progress\n')
    await setupWorktree(repo, wt, 'jarvis/setup')
    expect(existsSync(join(wt, 'work.txt'))).toBe(true)
    expect(readdirSync(join(home, 'wt')).filter((n) => n.includes('ancien')).length).toBe(0)
  })
})

describe('branchDiff without a remote', () => {
  it("measures a project's setup branch against its local main, not against itself", async () => {
    const git = (cwd: string, ...a: string[]): string => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd, encoding: 'utf8' })
    const home = mkdtempSync(join(tmpdir(), 'local-diff-'))
    const repo = join(home, 'repo')
    execFileSync('mkdir', ['-p', repo])
    git(repo, 'init', '-q', '-b', 'main')
    git(repo, 'commit', '-q', '--allow-empty', '-m', 'Départ')
    const wt = join(home, 'wt')
    await setupWorktree(repo, wt, 'jarvis/setup')
    writeFileSync(join(wt, 'a.txt'), 'a\n')
    git(wt, 'add', '-A')
    git(wt, 'commit', '-qm', 'one')
    const d = await branchDiff(wt)
    expect(d?.base).toBe('main')
    expect(d?.commits.length).toBe(1)
  })
})

describe('folderFiles', () => {
  it('lists a folder as an IDE: tracked files bare, new ones U, changed ones M, tool folders hidden', async () => {
    const git = (cwd: string, ...a: string[]): string => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd, encoding: 'utf8' })
    const dir = mkdtempSync(join(tmpdir(), 'files-'))
    git(dir, 'init', '-q', '-b', 'main')
    writeFileSync(join(dir, 'kept.txt'), 'a\n')
    writeFileSync(join(dir, 'changed.txt'), 'a\n')
    git(dir, 'add', '-A')
    git(dir, 'commit', '-qm', 'one')
    writeFileSync(join(dir, 'changed.txt'), 'b\n')
    writeFileSync(join(dir, 'new.txt'), 'c\n')
    execFileSync('mkdir', ['-p', join(dir, 'node_modules', 'x')])
    writeFileSync(join(dir, 'node_modules', 'x', 'i.js'), '')
    const files = await folderFiles(dir)
    // A tool's folder nobody ignores: one folded entry, still new.
    expect(files.map((f) => [f.path, f.mark, f.dir ?? false])).toEqual([
      ['changed.txt', 'M', false],
      ['kept.txt', '', false],
      ['new.txt', 'U', false],
      ['node_modules', 'U', true],
    ])
  })

  it('shows what git ignores too, marked I, an ignored folder folded and read when opened, never .git', async () => {
    const git = (cwd: string, ...a: string[]): string => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd, encoding: 'utf8' })
    const dir = mkdtempSync(join(tmpdir(), 'files-'))
    git(dir, 'init', '-q', '-b', 'main')
    writeFileSync(join(dir, '.gitignore'), '.env\nnode_modules/\n*.log\n')
    writeFileSync(join(dir, 'app.ts'), 'a\n')
    git(dir, 'add', '-A')
    git(dir, 'commit', '-qm', 'one')
    writeFileSync(join(dir, '.env'), 'KEY=1\n')
    mkdirSync(join(dir, 'logs'))
    writeFileSync(join(dir, 'logs', 'run.log'), 'x\n')
    mkdirSync(join(dir, 'node_modules', 'react', 'lib'), { recursive: true })
    writeFileSync(join(dir, 'node_modules', 'react', 'index.js'), '')
    for (let i = 0; i < 3; i++) writeFileSync(join(dir, 'node_modules', `p${i}.js`), '')
    const files = await folderFiles(dir)
    expect(files.map((f) => [f.path, f.mark, f.dir ?? false])).toEqual([
      ['.env', 'I', false],
      ['.gitignore', '', false],
      ['app.ts', '', false],
      // Only its file is ignored: the folder is an ordinary one.
      ['logs/run.log', 'I', false],
      ['node_modules', 'I', true],
    ])
    expect(files.some((f) => f.path.startsWith('.git/'))).toBe(false)
    // Opened: one level, each marked as its folder, its folders to open in turn; a cap, and how many more.
    const inside = await folderChildren(dir, 'node_modules', 2)
    expect(inside.files.map((f) => [f.path, f.mark, f.dir ?? false])).toEqual([
      ['node_modules/p0.js', 'I', false],
      ['node_modules/p1.js', 'I', false],
    ])
    expect(inside.more).toBe(2)
    expect((await folderChildren(dir, 'node_modules/react')).files.map((f) => [f.path, f.dir ?? false])).toEqual([
      ['node_modules/react/index.js', false],
      ['node_modules/react/lib', true],
    ])
    // Nothing outside the folder, nor git's own.
    expect(await folderChildren(dir, '..')).toEqual({ files: [], more: 0 })
    expect(await folderChildren(dir, '.git')).toEqual({ files: [], more: 0 })
  })
})

describe('the base the foundation names (Theo, 2026-10-19: appwin works on dev, its default branch is main)', () => {
  it('starts a ticket from `base` in .jarvis/jarvis.yaml, and falls back to the default branch without it', async () => {
    const d = mkdtempSync(join(tmpdir(), 'depot-'))
    const g = (...a: string[]): string =>
      execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd: d, encoding: 'utf8' }).trim()
    g('init', '-q', '-b', 'main')
    g('commit', '-q', '--allow-empty', '-m', 'main')
    g('checkout', '-q', '-b', 'dev')
    g('commit', '-q', '--allow-empty', '-m', 'dev only')
    g('checkout', '-q', 'main')
    expect(await defaultBranch(d)).toBe('main')
    mkdirSync(join(d, '.jarvis'))
    writeFileSync(join(d, '.jarvis', 'jarvis.yaml'), 'jarvis: 3\nbase: dev\n')
    expect(await defaultBranch(d)).toBe('dev')
    const wt = join(d, '..', `${d.split('/').pop()}-ticket`)
    await worktree(d, wt, 'jarvis/ticket')
    expect(execFileSync('git', ['log', '-1', '--format=%s'], { cwd: wt, encoding: 'utf8' }).trim()).toBe('dev only')
    // A base that doesn't exist: the default branch, rather than a ticket that can't start.
    writeFileSync(join(d, '.jarvis', 'jarvis.yaml'), 'jarvis: 3\nbase: nowhere\n')
    expect(await defaultBranch(d)).toBe('main')
  })
})

describe('turnChanges', () => {
  it("counts what a turn added to each file over what the file already had, and drops what didn't move", () => {
    const before = [
      { path: 'src/a.ts', additions: 3, deletions: 1 },
      { path: 'src/same.ts', additions: 2, deletions: 2 },
      { path: 'notes.md', additions: 5, deletions: 0 },
    ]
    const after = [
      { path: 'src/a.ts', additions: 10, deletions: 4 },
      { path: 'src/same.ts', additions: 2, deletions: 2 },
      { path: 'src/new.ts', additions: 40, deletions: 0 },
      { path: 'notes.md', additions: 1, deletions: 0 },
    ]
    expect(turnChanges(before, after)).toEqual([
      { path: 'src/a.ts', additions: 7, deletions: 3 },
      { path: 'src/new.ts', additions: 40, deletions: 0 },
    ])
  })
  it('finds nothing between two equal snapshots, and everything after a clean start', () => {
    expect(turnChanges([{ path: 'a', additions: 1, deletions: 1 }], [{ path: 'a', additions: 1, deletions: 1 }])).toEqual([])
    expect(turnChanges([], [{ path: 'a', additions: 1, deletions: 1 }])).toEqual([{ path: 'a', additions: 1, deletions: 1 }])
  })
})

describe('treeSnapshot', () => {
  it('reads HEAD, the files changed against it and the untracked ones; null outside a repo', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'snapshot-'))
    const run = (...args: string[]): string => execFileSync('git', args, { cwd: dir, encoding: 'utf8' })
    run('init', '-q', '-b', 'main')
    run('config', 'user.email', 't@t')
    run('config', 'user.name', 't')
    writeFileSync(join(dir, 'a.txt'), 'un\ndeux\n')
    run('add', '.')
    run('commit', '-q', '-m', 'un')
    const start = (await treeSnapshot(dir))!
    expect(start.files).toEqual([])
    expect(start.head).toMatch(/^[0-9a-f]{40}$/)
    writeFileSync(join(dir, 'a.txt'), 'un\ntrois\nquatre\n')
    writeFileSync(join(dir, 'b.txt'), 'x\ny\n')
    run('add', 'a.txt')
    run('commit', '-q', '-m', 'deux')
    // Against the HEAD the turn began on: what was committed since still counts.
    const end = (await treeSnapshot(dir, start.head))!
    expect(end.files).toEqual([
      { path: 'a.txt', additions: 2, deletions: 1 },
      { path: 'b.txt', additions: 2, deletions: 0 },
    ])
    expect(end.head).not.toBe(start.head)
    expect(await treeSnapshot(mkdtempSync(join(tmpdir(), 'norepo-')))).toBeNull()
  })
})

describe('freeWorktree', () => {
  const setup = (): { dir: string; wt: string; bin: string; git: (...a: string[]) => string } => {
    const dir = mkdtempSync(join(tmpdir(), 'free-'))
    const git = (...a: string[]): string => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd: dir, encoding: 'utf8' })
    git('init', '-q', '-b', 'main')
    writeFileSync(join(dir, 'a.txt'), 'a')
    git('add', '.')
    git('commit', '-qm', 'a')
    const wt = join(mkdtempSync(join(tmpdir(), 'free-wt-')), 'ticket')
    git('worktree', 'add', '-q', '-b', 'ticket', wt)
    return { dir, wt, bin: join(dirname(wt), '.removing'), git }
  }

  it('moves a clean worktree out at once and git forgets it, its branch kept', async () => {
    const { dir, wt, bin, git } = setup()
    expect(await freeWorktree(dir, wt, bin)).toEqual({ ok: true, reason: '' })
    expect(existsSync(wt)).toBe(false)
    expect(git('worktree', 'list')).not.toContain(wt)
    expect(git('branch', '--list', 'ticket')).toContain('ticket')
  })

  it('keeps a worktree holding uncommitted work', async () => {
    const { dir, wt, bin } = setup()
    writeFileSync(join(wt, 'b.txt'), 'b')
    expect((await freeWorktree(dir, wt, bin)).ok).toBe(false)
    expect(existsSync(join(wt, 'b.txt'))).toBe(true)
  })
})

describe('projectOverview', () => {
  it('reads the README sentence, the fortnight and the one before, the last commit, the branch and the branches', async () => {
    const d = mkdtempSync(join(tmpdir(), 'apercu-'))
    const g = (env: Record<string, string>, ...a: string[]): string =>
      execFileSync('git', ['-c', 'user.name=Ada', '-c', 'user.email=a@a', ...a], { cwd: d, encoding: 'utf8', env: { ...process.env, ...env } })
    g({}, 'init', '-q', '-b', 'main')
    writeFileSync(join(d, 'README.md'), '# Carnet\n\nUn carnet de notes.\n')
    g({}, 'add', '.')
    const old = new Date(Date.now() - 20 * 86_400_000).toISOString()
    g({ GIT_COMMITTER_DATE: old, GIT_AUTHOR_DATE: old }, 'commit', '-q', '-m', 'ancien')
    writeFileSync(join(d, 'a.txt'), 'x')
    g({}, 'add', '.')
    g({}, 'commit', '-q', '-m', 'récent', '-m', 'Le corps du message.')
    g({}, 'branch', 'feat/y')
    const o = await projectOverview(d)
    expect(o.about).toBe('Un carnet de notes.')
    expect(o.commits.map((c) => c.subject)).toEqual(['récent'])
    expect(o.before).toBe(1)
    expect(o.head?.subject).toBe('récent')
    expect(o.head?.message).toBe('récent\n\nLe corps du message.')
    expect(o.head?.author).toBe('Ada')
    expect(o.branch).toBe('main')
    expect(o.branches).toBe(2)
  })
  it('names the branch of a repo with no commit yet, and no last commit', async () => {
    const d = mkdtempSync(join(tmpdir(), 'apercu-'))
    execFileSync('git', ['init', '-q', '-b', 'main'], { cwd: d })
    const o = await projectOverview(d)
    expect(o.branch).toBe('main')
    expect(o.head).toBeNull()
  })
})
