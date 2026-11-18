import { execFileSync } from 'node:child_process'
import { chmodSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { prCard, readPr } from './pr.js'

/**
 * A real git repo, a bare "origin" on disk, and a fake `gh` put at the front of
 * the PATH: nothing goes to GitHub. The fake `gh` logs its arguments and
 * answers according to the FAKE_GH variable.
 */
const FAKE_GH = `#!/bin/sh
echo "$@" >> "$FAKE_GH_LOG"
case "$1 $2" in
  "pr create")
    for a in "$@"; do :; done
    case "$FAKE_GH" in
      ok) echo "https://github.com/o/r/pull/7" ;;
      existe) echo 'a pull request for branch "b" into branch "main" already exists:' >&2; echo "https://github.com/o/r/pull/3" >&2; exit 1 ;;
      deconnecte) echo "To get started with GitHub CLI, please run:  gh auth login" >&2; exit 4 ;;
    esac ;;
  "pr view")
    case "$*" in
      *number*) echo '{"number":3,"url":"https://github.com/o/r/pull/3","state":"OPEN"}' ;;
      *statusCheckRollup*) echo '{"state":"OPEN","statusCheckRollup":[{"__typename":"CheckRun","name":"test","status":"COMPLETED","conclusion":"FAILURE","detailsUrl":"https://github.com/o/r/actions/runs/9"}]}' ;;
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
  process.env.FAKE_GH_LOG = log
  process.env.FAKE_GH = 'ok'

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

describe('readPr', () => {
  it('rereads the state of the PR and its CI on GitHub', async () => {
    expect(await readPr(wt, 'https://github.com/o/r/pull/7')).toEqual({ state: 'OPEN', ci: 'red', checks: [{ name: 'test', state: 'red', url: 'https://github.com/o/r/actions/runs/9' }] })
  })
})

describe('prCard', () => {
  it('reads a PR once a minute, keeps what it knew when GitHub fails, and hands gh nothing but a PR address', async () => {
    const url = 'https://github.com/o/r/pull/9'
    let calls = 0
    let answer = '{"state":"OPEN","isDraft":false,"title":"t","additions":3,"deletions":1,"changedFiles":2}'
    const read = async (): Promise<string> => {
      calls++
      if (!answer) throw new Error('gh: offline')
      return answer
    }
    expect(await prCard(url, false, read)).toMatchObject({ look: 'open', additions: 3, files: 2 })
    expect(await prCard(url, false, read)).toMatchObject({ look: 'open' })
    expect(calls).toBe(1)
    // Asked again at once, even forced: within ten seconds, what was read stands.
    await prCard(url, true, read)
    expect(calls).toBe(1)
    expect(await prCard('https://github.com/o/r/pull/9; rm -rf ~', false, read)).toBeNull()
    expect(await prCard('--json=x', false, read)).toBeNull()
    expect(calls).toBe(1)
    answer = ''
    expect(await prCard('https://github.com/o/r/pull/10', false, read)).toBeNull()
  })
})
