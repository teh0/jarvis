import { execFileSync } from 'node:child_process'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { mainSync, updateMain, type PrState } from './mainSync.js'

const git = (cwd: string, ...a: string[]): string => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd, encoding: 'utf8' })

/** A bare « remote », a clone of it on the Mac, and a second clone that pushes `n` commits to it: the Mac's `main` `n` behind. */
function behindBy(n: number): { remote: string; clone: string; other: string } {
  const root = mkdtempSync(join(tmpdir(), 'mainsync-'))
  const remote = join(root, 'remote.git')
  execFileSync('git', ['init', '-q', '--bare', '-b', 'main', remote])
  const other = join(root, 'other')
  git(root, 'clone', '-q', remote, other)
  writeFileSync(join(other, 'a.txt'), 'a\n')
  git(other, 'add', '.')
  git(other, 'commit', '-q', '-m', 'base')
  git(other, 'push', '-q', 'origin', 'main')
  const clone = join(root, 'clone')
  git(root, 'clone', '-q', remote, clone)
  for (let k = 0; k < n; k++) {
    writeFileSync(join(other, `f${k}.txt`), `${k}\n`)
    git(other, 'add', '.')
    git(other, 'commit', '-q', '-m', `commit ${k}`)
  }
  if (n > 0) git(other, 'push', '-q', 'origin', 'main')
  return { remote, clone, other }
}

const noPr: PrState = async () => null

describe('mainSync', () => {
  it('counts the commits the Mac lacks after asking the remote', async () => {
    const { clone } = behindBy(3)
    const s = await mainSync(clone, { force: true, pr: noPr })
    expect(s).toMatchObject({ base: 'main', remote: true, current: 'main', behind: 3, ahead: 0, clean: true, setup: null })
  })

  it('says the setup merged once its head is in the remote main, and its PR otherwise', async () => {
    const { clone, other } = behindBy(0)
    git(clone, 'checkout', '-q', '-b', 'jarvis/setup')
    writeFileSync(join(clone, 'AGENTS.md'), 'x\n')
    git(clone, 'add', '.')
    git(clone, 'commit', '-q', '-m', 'setup')
    git(clone, 'push', '-q', 'origin', 'jarvis/setup')
    git(clone, 'checkout', '-q', 'main')
    const open: PrState = async () => ({ state: 'OPEN', url: 'https://github.com/o/r/pull/1' })
    expect((await mainSync(clone, { force: true, setupBranch: 'jarvis/setup', pr: open })).setup).toEqual({ merged: false, url: 'https://github.com/o/r/pull/1' })
    // Merged on the remote (a merge as GitHub's button makes): the Mac's main one behind... two, the merge and the setup.
    git(other, 'fetch', '-q', 'origin')
    git(other, 'merge', '-q', '--no-ff', '-m', 'Merge setup', 'origin/jarvis/setup')
    git(other, 'push', '-q', 'origin', 'main')
    const s = await mainSync(clone, { force: true, setupBranch: 'jarvis/setup', pr: open })
    expect(s.setup).toEqual({ merged: true, url: '' })
    expect(s.behind).toBe(2)
    // A squash leaves no common commit: GitHub's word decides.
    const squashed: PrState = async () => ({ state: 'MERGED', url: 'u' })
    git(clone, 'checkout', '-q', '-b', 'jarvis/other')
    writeFileSync(join(clone, 'other.md'), 'o\n')
    git(clone, 'add', '.')
    git(clone, 'commit', '-q', '-m', 'squashed on GitHub')
    git(clone, 'checkout', '-q', 'main')
    expect((await mainSync(clone, { force: true, setupBranch: 'jarvis/other', pr: squashed })).setup).toEqual({ merged: true, url: 'u' })
  })

  it('keeps what it read for a minute unless forced', async () => {
    const { clone, other } = behindBy(1)
    expect((await mainSync(clone, { force: true, pr: noPr })).behind).toBe(1)
    writeFileSync(join(other, 'z.txt'), 'z\n')
    git(other, 'add', '.')
    git(other, 'commit', '-q', '-m', 'z')
    git(other, 'push', '-q', 'origin', 'main')
    expect((await mainSync(clone, { pr: noPr })).behind).toBe(1)
    expect((await mainSync(clone, { force: true, pr: noPr })).behind).toBe(2)
  })
})

describe('updateMain', () => {
  it('fast-forwards a clean main that is behind', async () => {
    const { clone } = behindBy(2)
    const r = await updateMain(clone, { pr: noPr })
    expect(r).toMatchObject({ ok: true, refusal: '' })
    expect(r.sync.behind).toBe(0)
    expect(git(clone, 'log', '-1', '--format=%s').trim()).toBe('commit 1')
  })

  it('touches nothing over changes in progress', async () => {
    const { clone } = behindBy(1)
    writeFileSync(join(clone, 'a.txt'), 'changed\n')
    const head = git(clone, 'rev-parse', 'HEAD')
    expect(await updateMain(clone, { pr: noPr })).toMatchObject({ ok: false, refusal: 'dirty' })
    expect(git(clone, 'rev-parse', 'HEAD')).toBe(head)
  })

  it('touches nothing on another branch', async () => {
    const { clone } = behindBy(1)
    git(clone, 'checkout', '-q', '-b', 'feat/x')
    const main = git(clone, 'rev-parse', 'main')
    expect(await updateMain(clone, { pr: noPr })).toMatchObject({ ok: false, refusal: 'branch' })
    expect(git(clone, 'rev-parse', 'main')).toBe(main)
  })

  it('never merges a main that has commits of its own', async () => {
    const { clone } = behindBy(1)
    writeFileSync(join(clone, 'mine.txt'), 'm\n')
    git(clone, 'add', '.')
    git(clone, 'commit', '-q', '-m', 'mine')
    const head = git(clone, 'rev-parse', 'HEAD')
    expect(await updateMain(clone, { pr: noPr })).toMatchObject({ ok: false, refusal: 'diverged' })
    expect(git(clone, 'rev-parse', 'HEAD')).toBe(head)
  })
})
