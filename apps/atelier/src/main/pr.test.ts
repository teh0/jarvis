import { execFileSync } from 'node:child_process'
import { chmodSync, mkdtempSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { readPr, openPr } from './pr.js'

/**
 * A real git repo, a bare "origin" on disk, and a fake `gh` put at the front of
 * the PATH: nothing goes to GitHub. The fake `gh` logs its arguments and
 * answers according to the FAUX_GH variable.
 */
const FAKE_GH = `#!/bin/sh
echo "$@" >> "$FAUX_GH_LOG"
case "$1 $2" in
  "pr create")
    for a in "$@"; do :; done
    case "$FAUX_GH" in
      ok) echo "https://github.com/o/r/pull/7" ;;
      existe) echo 'a pull request for branch "b" into branch "main" already exists:' >&2; echo "https://github.com/o/r/pull/3" >&2; exit 1 ;;
      deconnecte) echo "To get started with GitHub CLI, please run:  gh auth login" >&2; exit 4 ;;
    esac ;;
  "pr view")
    case "$*" in
      *number*) echo '{"number":3,"url":"https://github.com/o/r/pull/3","state":"OPEN"}' ;;
      *statusCheckRollup*) echo '{"state":"OPEN","statusCheckRollup":[{"__typename":"CheckRun","status":"COMPLETED","conclusion":"FAILURE"}]}' ;;
      *) echo '{"state":"MERGED"}' ;;
    esac ;;
esac
`

let tmpDir: string
let wt: string
let log: string
const PATH = process.env.PATH

const g = (cwd: string, ...a: string[]): string =>
  execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd, encoding: 'utf8' })

beforeEach(() => {
  tmpDir = mkdtempSync(join(tmpdir(), 'pr-'))
  const bin = join(tmpDir, 'bin')
  execFileSync('mkdir', ['-p', bin])
  writeFileSync(join(bin, 'gh'), FAKE_GH)
  chmodSync(join(bin, 'gh'), 0o755)
  log = join(tmpDir, 'gh.log')
  process.env.PATH = `${bin}:${PATH}`
  process.env.FAUX_GH_LOG = log
  process.env.FAUX_GH = 'ok'

  const origin = join(tmpDir, 'origin.git')
  execFileSync('git', ['init', '-q', '--bare', '-b', 'main', origin])
  wt = join(tmpDir, 'wt')
  execFileSync('git', ['clone', '-q', origin, wt], { stdio: 'ignore' })
  g(wt, 'checkout', '-q', '-b', 'main')
  g(wt, 'commit', '-q', '--allow-empty', '-m', 'init')
  g(wt, 'push', '-q', 'origin', 'main')
  g(wt, 'checkout', '-q', '-b', 'b')
  writeFileSync(join(wt, 'a.txt'), 'a\n')
  g(wt, 'add', 'a.txt')
  g(wt, 'commit', '-q', '-m', 'fix: a')
})

afterEach(() => {
  process.env.PATH = PATH
})

const base = { branch: 'b', base: 'main', title: 'fix: a', body: '## Signalement\n\nx\n', ident: 'BAS-1' }

describe('openPr', () => {
  it('pushes the branch, creates the PR with the body as a file, and returns its link', async () => {
    const r = await openPr({ cwd: wt, ...base, lesson: null })
    expect(r).toEqual({ ok: true, url: 'https://github.com/o/r/pull/7', number: 7, state: 'OPEN', existed: false, lesson: false })
    expect(g(wt, 'ls-remote', 'origin', 'b')).toMatch(/refs\/heads\/b/)
    expect(g(wt, 'rev-parse', '--abbrev-ref', 'b@{u}').trim()).toBe('origin/b')
    expect(readFileSync(log, 'utf8')).toMatch(/pr create --base main --head b --title fix: a --body-file \S+corps\.md/)
  })

  it('commits the lesson to CLAUDE.md BEFORE pushing', async () => {
    writeFileSync(join(wt, 'CLAUDE.md'), '# Règles\n')
    g(wt, 'add', 'CLAUDE.md')
    g(wt, 'commit', '-q', '-m', 'docs: claude')
    const r = await openPr({ cwd: wt, ...base, lesson: 'filtrer les quantités à 0' })
    expect(r.ok && r.lesson).toBe(true)
    expect(readFileSync(join(wt, 'CLAUDE.md'), 'utf8')).toBe('# Règles\n\n- filtrer les quantités à 0\n')
    // The lesson's commit is on GitHub, not just local.
    expect(g(wt, 'log', '-1', '--format=%s', 'origin/b').trim()).toBe('docs: une leçon de BAS-1 dans CLAUDE.md')
  })

  it('finds the PR that already exists', async () => {
    process.env.FAUX_GH = 'existe'
    const r = await openPr({ cwd: wt, ...base, lesson: null })
    expect(r).toMatchObject({ ok: true, number: 3, existed: true })
  })

  it('says plainly that gh is not signed in, the branch staying pushed', async () => {
    process.env.FAUX_GH = 'deconnecte'
    const r = await openPr({ cwd: wt, ...base, lesson: null })
    expect(r.ok).toBe(false)
    expect(!r.ok && r.error).toMatch(/pas connecté/)
  })

  it('refuses without origin, pushing and creating nothing', async () => {
    g(wt, 'remote', 'remove', 'origin')
    const r = await openPr({ cwd: wt, ...base, lesson: null })
    expect(!r.ok && r.error).toMatch(/origin/)
    expect(existsSync(log)).toBe(false)
  })

  it('refuses a branch that diverged on GitHub, without forcing', async () => {
    await openPr({ cwd: wt, ...base, lesson: null })
    g(wt, 'commit', '-q', '--amend', '-m', 'fix: a, réécrit')
    const r = await openPr({ cwd: wt, ...base, lesson: null })
    expect(!r.ok && r.error).toMatch(/Rien n’a été écrasé/)
  })
})

describe('readPr', () => {
  it('rereads the state of the PR and its CI on GitHub', async () => {
    expect(await readPr(wt, 'https://github.com/o/r/pull/7')).toEqual({ state: 'OPEN', ci: 'red' })
  })
})
