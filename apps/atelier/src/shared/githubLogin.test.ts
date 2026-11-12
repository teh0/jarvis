import { describe, expect, it } from 'vitest'
import { GH_LOGIN_IDLE, ghWebLoginArgs, readGhLine, stepGhLogin, type GhLogin, type GhLoginEvent } from './githubLogin'

// What gh 2.88 prints on stderr, without a terminal (seen on 2026-11-12), and what it prints with one.
const NO_TTY = ['', '! First copy your one-time code: B7QK-4M2D', 'Open this URL to continue in your web browser: https://github.com/login/device']
const TTY = ['\x1b[0;33m!\x1b[0m First copy your one-time code: \x1b[1mB7QK-4M2D\x1b[0m', 'Press Enter to open https://github.com/login/device in your browser... ']
const DONE = ['✓ Authentication complete.', '- gh config set -h github.com git_protocol https', '✓ Configured git protocol', '✓ Logged in as \x1b[1moctocat\x1b[0m']

const run = (events: GhLoginEvent[], from: GhLogin = GH_LOGIN_IDLE): GhLogin => events.reduce(stepGhLogin, from)
const lines = (l: string[]): GhLoginEvent[] => l.map((line) => ({ kind: 'line', line }))

describe('readGhLine', () => {
  it('reads the one-time code, with or without colours', () => {
    expect(readGhLine(NO_TTY[1])).toEqual({ kind: 'code', code: 'B7QK-4M2D' })
    expect(readGhLine(TTY[0])).toEqual({ kind: 'code', code: 'B7QK-4M2D' })
  })
  it('reads the page to open', () => {
    expect(readGhLine(NO_TTY[2])).toEqual({ kind: 'url', url: 'https://github.com/login/device' })
  })
  it('hears gh wait on Enter', () => {
    expect(readGhLine(TTY[1])).toEqual({ kind: 'enter' })
  })
  it('reads the account signed in', () => {
    expect(readGhLine(DONE[3])).toEqual({ kind: 'account', login: 'octocat' })
  })
  it('keeps a failure in gh’s words', () => {
    expect(readGhLine('failed to authenticate via web browser: This \'device_code\' has expired. (expired_token)')).toMatchObject({ kind: 'error' })
    expect(readGhLine('error: access_denied')).toMatchObject({ kind: 'error', message: 'error: access_denied' })
  })
  it('passes over what says nothing', () => {
    for (const l of ['', '   ', '✓ Authentication complete.', '- gh config set -h github.com git_protocol https', '✓ Configured git protocol']) expect(readGhLine(l)).toBeNull()
  })
})

describe('stepGhLogin', () => {
  it('goes waiting → code → connected', () => {
    const started = run([{ kind: 'start' }])
    expect(started.phase).toBe('waiting')
    const coded = run(lines(NO_TTY), started)
    expect(coded).toMatchObject({ phase: 'code', code: 'B7QK-4M2D', url: 'https://github.com/login/device' })
    expect(run([...lines(DONE), { kind: 'exit', code: 0 }], coded)).toMatchObject({ phase: 'connected', account: 'octocat', code: 'B7QK-4M2D' })
  })
  it('says the code expired', () => {
    const s = run([{ kind: 'start' }, ...lines(NO_TTY), { kind: 'line', line: 'failed to authenticate via web browser: This \'device_code\' has expired. (expired_token)' }, { kind: 'exit', code: 1 }])
    expect(s).toMatchObject({ phase: 'failed', failure: 'expired' })
  })
  it('says it was refused', () => {
    expect(run([{ kind: 'start' }, ...lines(NO_TTY), { kind: 'line', line: 'error: access_denied' }, { kind: 'exit', code: 1 }])).toMatchObject({ phase: 'failed', failure: 'denied' })
  })
  it('keeps gh’s words for another failure', () => {
    expect(run([{ kind: 'start' }, { kind: 'line', line: 'error: could not reach github.com' }, { kind: 'exit', code: 1 }])).toMatchObject({ phase: 'failed', failure: 'other', detail: 'error: could not reach github.com' })
  })
  it('stays cancelled when the killed gh ends after', () => {
    expect(run([{ kind: 'start' }, ...lines(NO_TTY), { kind: 'cancel' }, { kind: 'exit', code: null }]).phase).toBe('cancelled')
  })
  it('ends on the timeout', () => {
    expect(run([{ kind: 'start' }, ...lines(NO_TTY), { kind: 'timeout' }, { kind: 'exit', code: null }])).toMatchObject({ phase: 'failed', failure: 'timeout' })
  })
  it('does nothing before it starts, and starts afresh', () => {
    expect(run([{ kind: 'exit', code: 0 }])).toBe(GH_LOGIN_IDLE)
    const ended = run([{ kind: 'start' }, { kind: 'exit', code: 1 }])
    expect(run([{ kind: 'start' }], ended)).toMatchObject({ phase: 'waiting', code: null, failure: null, detail: '' })
  })
})

describe('ghWebLoginArgs', () => {
  it('logs in through the browser when no account is there', () => {
    expect(ghWebLoginArgs(false, ['repo', 'read:org'])).toEqual(['auth', 'login', '--hostname', 'github.com', '--git-protocol', 'https', '--web', '--scopes', 'repo,read:org'])
  })
  it('refreshes the rights of the account there', () => {
    expect(ghWebLoginArgs(true, ['repo', 'read:org'])).toEqual(['auth', 'refresh', '--hostname', 'github.com', '--scopes', 'repo,read:org'])
  })
})
