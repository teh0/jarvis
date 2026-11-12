import type { GhState } from './types.js'

/**
 * Signing in to GitHub through the browser, as `gh` does it (its device flow): `gh auth login --web` asks GitHub for a
 * one-time code and prints it, the person types it at github.com/login/device, `gh` waits and stores the token. Here,
 * what its output says (`readGhLine`) and where the sign-in stands (`stepGhLogin`); main/githubLogin.ts runs `gh` and
 * feeds them, the screens draw the state.
 */

/** Where GitHub takes the code; `gh` prints it too, kept if it ever says another. */
export const DEVICE_URL = 'https://github.com/login/device'

/** What a line of `gh` says, for the sign-in. */
export type GhLine =
  | { kind: 'code'; code: string }
  | { kind: 'url'; url: string }
  /** a terminal-style 'Press Enter to open…': `gh` waits on its input */
  | { kind: 'enter' }
  | { kind: 'account'; login: string }
  | { kind: 'error'; message: string }

const ANSI = /\x1b\[[0-9;]*[A-Za-z]/g

/** One line of `gh auth login --web` / `gh auth refresh` (stderr, mostly), colours stripped; null when it says nothing we use. */
export function readGhLine(raw: string): GhLine | null {
  const line = raw.replace(ANSI, '').trim()
  if (!line) return null
  const code = line.match(/one-time code:\s*([A-Z0-9]{4}-[A-Z0-9]{4})\b/)
  if (code) return { kind: 'code', code: code[1] }
  if (/press enter/i.test(line)) return { kind: 'enter' }
  const url = line.match(/(https:\/\/\S*github\S*\/login\/device\S*)/)
  if (url) return { kind: 'url', url: url[1] }
  const account = line.match(/Logged in as (\S+)/)
  if (account) return { kind: 'account', login: account[1] }
  if (/^(error|failed|✗|X\s)/i.test(line) || /\b(expired|access_denied|could not|unable to)\b/i.test(line)) return { kind: 'error', message: line }
  return null
}

/** Why a sign-in didn't end connected, as the screen says it. */
export type GhLoginFailure = 'expired' | 'denied' | 'timeout' | 'other'

export type GhLoginPhase =
  /** nothing under way */
  | 'idle'
  /** `gh` is asking GitHub for a code */
  | 'waiting'
  /** the code is here: it waits on the person, in the browser */
  | 'code'
  | 'connected'
  | 'failed'
  | 'cancelled'

export type GhLogin = {
  phase: GhLoginPhase
  /** the one-time code, once `gh` printed it */
  code: string | null
  url: string
  /** the login `gh` said it signed in, if it said so */
  account: string | null
  failure: GhLoginFailure | null
  /** `gh`'s own words for a failure, for 'other' */
  detail: string
}

/** What the screens get: where the sign-in stands, and `gh`'s state once it connected. */
export type GhLoginView = GhLogin & { gh: GhState | null }

export const GH_LOGIN_IDLE: GhLogin = { phase: 'idle', code: null, url: DEVICE_URL, account: null, failure: null, detail: '' }

export type GhLoginEvent =
  | { kind: 'start' }
  | { kind: 'line'; line: string }
  /** `gh` ended: its exit code (null when killed) */
  | { kind: 'exit'; code: number | null }
  | { kind: 'cancel' }
  | { kind: 'timeout' }

/** An ended sign-in stays as it ended until another starts. */
export const ghLoginOver = (s: GhLogin): boolean => s.phase === 'connected' || s.phase === 'failed' || s.phase === 'cancelled'

const failureOf = (detail: string): GhLoginFailure =>
  /expired/i.test(detail) ? 'expired' : /access_denied|denied/i.test(detail) ? 'denied' : 'other'

/** Where the sign-in stands after `e`. Pure: the runner (main/githubLogin.ts) does the rest. */
export function stepGhLogin(s: GhLogin, e: GhLoginEvent): GhLogin {
  if (e.kind === 'start') return { ...GH_LOGIN_IDLE, phase: 'waiting' }
  if (ghLoginOver(s) || s.phase === 'idle') return s
  switch (e.kind) {
    case 'cancel':
      return { ...s, phase: 'cancelled' }
    case 'timeout':
      return { ...s, phase: 'failed', failure: 'timeout' }
    case 'exit':
      if (e.code === 0) return { ...s, phase: 'connected' }
      return { ...s, phase: 'failed', failure: failureOf(s.detail), detail: s.detail }
    case 'line': {
      const l = readGhLine(e.line)
      if (!l) return s
      if (l.kind === 'code') return { ...s, phase: 'code', code: l.code }
      if (l.kind === 'url') return { ...s, url: l.url }
      if (l.kind === 'account') return { ...s, account: l.login }
      if (l.kind === 'error') return { ...s, detail: l.message }
      return s
    }
  }
}

/**
 * The `gh` command that signs in with `scopes`: a login when no account is there, a refresh of its rights when one is
 * but lacks some — both through the browser, with the same one-time code.
 */
export function ghWebLoginArgs(connected: boolean, scopes: string[]): string[] {
  const s = scopes.join(',')
  return connected
    ? ['auth', 'refresh', '--hostname', 'github.com', '--scopes', s]
    : ['auth', 'login', '--hostname', 'github.com', '--git-protocol', 'https', '--web', '--scopes', s]
}
