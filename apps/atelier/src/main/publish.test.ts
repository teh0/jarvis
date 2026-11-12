import { execFileSync } from 'node:child_process'
import { chmodSync, existsSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { ApplyEvent } from '../shared/applySteps.js'
import { applyBranch, publishProject } from './repo.js'

/**
 * Applying a setup step by step, against real git and a fake `gh` at the front of the PATH: its `repo create` makes a
 * bare repository on disk under $FAKE_GH_ROOT/<owner>/<name>.git and sets it as `origin`; FAKE_GH=refuse makes it fail.
 * Nothing goes to GitHub.
 */
const FAKE_GH = `#!/bin/sh
case "$1 $2" in
  "repo create")
    [ "$FAKE_GH" = refuse ] && { echo "GraphQL: Name already exists on this account" >&2; exit 1; }
    repo="$3"; shift 3
    while [ $# -gt 0 ]; do case "$1" in --source) src="$2"; shift ;; esac; shift; done
    bare="$FAKE_GH_ROOT/$repo.git"
    mkdir -p "$bare" && git init -q --bare "$bare" && git -C "$src" remote add origin "$bare" ;;
  "pr list") echo '[]' ;;
  "pr create") echo "https://github.com/o/r/pull/7" ;;
esac
`

let root: string
let person: string
let wt: string
const PATH = process.env.PATH
const g = (cwd: string, ...a: string[]): string => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd, encoding: 'utf8' })

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'publish-'))
  const bin = join(root, 'bin')
  execFileSync('mkdir', ['-p', bin])
  writeFileSync(join(bin, 'gh'), FAKE_GH)
  chmodSync(join(bin, 'gh'), 0o755)
  process.env.PATH = `${bin}:${PATH}`
  process.env.FAKE_GH_ROOT = join(root, 'github')
  process.env.FAKE_GH = 'ok'
  person = join(root, 'app')
  execFileSync('mkdir', ['-p', person])
  g(person, 'init', '-q', '-b', 'main')
  g(person, 'commit', '-q', '--allow-empty', '-m', 'start')
  wt = join(root, 'wt', 'jarvis-setup')
  g(person, 'worktree', 'add', '-q', '-b', 'jarvis/setup', wt)
  writeFileSync(join(wt, 'AGENTS.md'), 'x\n')
  g(wt, 'add', '-A')
  g(wt, 'commit', '-qm', 'foundation')
})

afterEach(() => {
  process.env.PATH = PATH
})

const said = (): { events: ApplyEvent[]; onStep: (e: ApplyEvent) => void } => {
  const events: ApplyEvent[] = []
  return { events, onStep: (e) => events.push(e) }
}

describe('publishing a project, step by step', () => {
  it('merges, makes the repository, pushes — each step said as it starts and ends', async () => {
    const { events, onStep } = said()
    const r = await publishProject(wt, person, 'jarvis/setup', 'teh0', 'app', 'private', onStep)
    expect(r).toEqual({ ok: true, reason: '', url: 'https://github.com/teh0/app' })
    expect(events.map((e) => `${e.step}:${e.state}`)).toEqual(['merge:running', 'merge:done', 'repo:running', 'repo:done', 'push:running', 'push:done'])
    expect(g(join(root, 'github', 'teh0', 'app.git'), 'log', '--format=%s', '-1', 'main').trim()).toBe('foundation')
  })

  it('stops on the step that failed, with what GitHub said', async () => {
    process.env.FAKE_GH = 'refuse'
    const { events, onStep } = said()
    const r = await publishProject(wt, person, 'jarvis/setup', 'teh0', 'app', 'private', onStep)
    expect(r.ok).toBe(false)
    expect(events.at(-1)).toEqual({ step: 'repo', state: 'failed', reason: 'GraphQL: Name already exists on this account' })
    expect(events.some((e) => e.step === 'push')).toBe(false)
  })

  it('tried again, keeps the repository it already made', async () => {
    await publishProject(wt, person, 'jarvis/setup', 'teh0', 'app', 'private')
    process.env.FAKE_GH = 'refuse'
    const { events, onStep } = said()
    expect((await publishProject(wt, person, 'jarvis/setup', 'teh0', 'app', 'private', onStep)).ok).toBe(true)
    expect(events.filter((e) => e.state === 'done').map((e) => e.step)).toEqual(['merge', 'repo', 'push'])
  })

  it('refuses a project whose remote is another one, on the first step', async () => {
    g(person, 'remote', 'add', 'origin', 'https://github.com/someone/else.git')
    const { events, onStep } = said()
    expect((await publishProject(wt, person, 'jarvis/setup', 'teh0', 'app', 'private', onStep)).ok).toBe(false)
    expect(events.at(-1)?.step).toBe('merge')
    expect(events.at(-1)?.state).toBe('failed')
  })
})

describe('applying on a remote, step by step', () => {
  it('checks the branch, pushes it, opens its pull request', async () => {
    const origin = join(root, 'origin.git')
    execFileSync('git', ['init', '-q', '--bare', '-b', 'main', origin])
    g(person, 'remote', 'add', 'origin', origin)
    g(person, 'push', '-q', 'origin', 'main')
    g(wt, 'fetch', '-q', 'origin')
    const { events, onStep } = said()
    const r = await applyBranch(wt, person, 'jarvis/setup', 'Setup', 'main', onStep)
    expect(r).toEqual({ ok: true, reason: '', url: 'https://github.com/o/r/pull/7' })
    expect(events.filter((e) => e.state === 'done').map((e) => e.step)).toEqual(['branch', 'push', 'pr'])
  })

  it('without a remote, merges on the Mac as its one step', async () => {
    const { events, onStep } = said()
    expect((await applyBranch(wt, person, 'jarvis/setup', 'Setup', '', onStep)).ok).toBe(true)
    expect(events.map((e) => `${e.step}:${e.state}`)).toEqual(['merge:running', 'merge:done'])
    expect(existsSync(join(person, 'AGENTS.md'))).toBe(true)
  })
})
