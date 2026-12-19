import { execFile, execFileSync, spawn, type ChildProcess } from 'node:child_process'
import { existsSync, lstatSync, mkdirSync, readFileSync, rmSync, symlinkSync, unlinkSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { forgetIdentity, identityOf, knownIdentity, sameLogin, type Identity } from './claudeIdentity.js'
import { setting, setSetting } from './db.js'
import type { AccountIdentity, LoginProblem } from '../shared/claudeAccount.js'

/**
 * Several Claude subscriptions, one picked from the footer (2026-10-16: clicking Claude
 * switches the subscription). As T3Code does: each account other than the
 * Mac's own is a Claude config folder of its own (`CLAUDE_CONFIG_DIR`), where `claude auth login`
 * keeps its login; the Mac's login (`~/.claude`) is the default account and is never touched. Unlike
 * T3Code, the folders share `~/.claude/projects` through a link: the transcripts stay where Jarvis
 * reads them, and a session begun on one account resumes on another. Nothing else is shared, nor
 * needed: Jarvis's sessions read only the project's settings and the MCP servers Jarvis gives them.
 *
 * The account picked goes to every session started from then on; the ones running keep theirs.
 */

export type { LoginProblem }

export type ClaudeAccount = AccountIdentity & {
  /** '' for the Mac's own login */
  slug: string
  /** The token's email (main/claudeIdentity.ts); the folder's cached one when the token can't be asked (`identity`). */
  email: string
  /** "max", "pro"… as `claude auth status` says it */
  plan: string
  loggedIn: boolean
  active: boolean
  /** The terminal's login (`~/.claude`) is this same account: one row, not two (Theo, 2026-12-19). */
  terminal?: boolean
}

/** The accounts' folders: outside any Jarvis data, so the dev and the installed Jarvis share them. */
const ROOT = join(homedir(), '.claude-accounts')
const SHARED = join(homedir(), '.claude', 'projects')

const dirOf = (slug: string): string => join(ROOT, slug)
/** The key of a login's identity: its config folder, '' for the Mac's own. */
const keyOf = (slug: string): string => (slug ? dirOf(slug) : '')
const slugs = (): string[] => {
  try {
    const list = JSON.parse(setting('claudeAccounts', '[]')) as unknown
    return Array.isArray(list) ? list.filter((s): s is string => typeof s === 'string' && /^[a-z0-9-]+$/.test(s)) : []
  } catch {
    return []
  }
}

/**
 * The Mac's own login is the terminal's (`~/.claude`): a `/login` there changes it, and its row with it (Theo,
 * 2026-11-28: an account « transformed » into the other one he was logged in with). It can leave Jarvis's list — not
 * logged out: the terminal keeps it — as long as an account of Jarvis's own is there to start sessions.
 */
const macHidden = (): boolean => setting('claudeMacHidden', '') === '1' && slugs().length > 0

/** The account sessions start on: '' for the Mac's own. */
export function activeAccount(): string {
  const a = setting('claudeAccount', '')
  if (slugs().includes(a)) return a
  return macHidden() ? slugs()[0] : ''
}

/** What a Claude process needs to run on an account (the active one by default). */
export function accountEnv(slug = activeAccount()): Record<string, string> {
  return slug ? { CLAUDE_CONFIG_DIR: dirOf(slug) } : {}
}

let claudeBin = ''
function claude(): string {
  if (claudeBin) return claudeBin
  try {
    claudeBin = execFileSync('/usr/bin/which', ['claude'], {
      encoding: 'utf8',
      env: process.env,
    }).trim()
  } catch {
    claudeBin = 'claude'
  }
  return claudeBin
}

/** A clean environment for the CLI: no inherited config folder nor credential overriding the login. */
function cliEnv(slug: string): NodeJS.ProcessEnv {
  const env = { ...process.env }
  for (const k of Object.keys(env)) if (k.startsWith('CLAUDE_CODE') || k === 'CLAUDE_CONFIG_DIR' || k === 'ANTHROPIC_API_KEY') delete env[k]
  return { ...env, ...accountEnv(slug) }
}

type Status = { email: string; plan: string; loggedIn: boolean }
const statuses = new Map<string, { at: number; s: Status }>()

function status(slug: string): Promise<Status> {
  const kept = statuses.get(slug)
  if (kept && Date.now() - kept.at < 5 * 60_000) return Promise.resolve(kept.s)
  return new Promise((resolve) => {
    execFile(claude(), ['auth', 'status'], { env: cliEnv(slug), timeout: 15_000 }, (_err, out) => {
      let s: Status = { email: '', plan: '', loggedIn: false }
      try {
        const j = JSON.parse(out) as {
          loggedIn?: boolean
          email?: string
          subscriptionType?: string
        }
        s = {
          email: j.email ?? '',
          plan: j.subscriptionType ?? '',
          loggedIn: j.loggedIn === true,
        }
      } catch {
        /* an old CLI or a failure: unknown, logged out */
      }
      statuses.set(slug, { at: Date.now(), s })
      resolve(s)
    })
  })
}

/**
 * An account's name on screen, without waiting: its email once `claude auth status` has said it (asked in the
 * background otherwise), else its slug — '' for the Mac's own login. `plan` the same way.
 */
export function knownStatus(slug: string): { label: string; plan: string } {
  const kept = statuses.get(slug)
  if (!kept) void status(slug)
  return { label: knownIdentity(keyOf(slug))?.email || kept?.s.email || slug, plan: kept?.s.plan ?? '' }
}

/** The email the folder's `.claude.json` keeps, read now ('' when none): what the CLI last wrote for this login. */
function cachedEmail(slug: string): string {
  try {
    const file = slug ? join(dirOf(slug), '.claude.json') : join(homedir(), '.claude.json')
    const o = (JSON.parse(readFileSync(file, 'utf8')) as { oauthAccount?: { emailAddress?: unknown } }).oauthAccount
    return typeof o?.emailAddress === 'string' ? o.emailAddress : ''
  } catch {
    return ''
  }
}

/** Rows found wrong after a login Jarvis ran (`startLogin`), until a login there gives the expected account. */
const wrong = new Map<string, { expected: string; got: string }>()
/** The rows found to share a login at the last listing: a reconnect there can't trust the token to say who it should be. */
let shared = new Set<string>()

/** Each row's identity, `sameAs` the first other row with the same login. */
export function markSame<T extends { slug: string; email: string; accountId: string }>(rows: T[]): (T & { sameAs: string | null })[] {
  return rows.map((r) => ({ ...r, sameAs: rows.find((o) => o.slug !== r.slug && o.email && sameLogin(o, r))?.slug ?? null }))
}

export async function listAccounts(): Promise<ClaudeAccount[]> {
  const active = activeAccount()
  const all = macHidden() ? slugs() : ['', ...slugs()]
  const rows = await Promise.all(
    all.map(async (slug) => {
      const [s, id] = await Promise.all([status(slug), identityOf(keyOf(slug))])
      return {
        slug,
        ...s,
        email: id?.email || s.email,
        accountId: id?.accountId ?? '',
        identity: id ? ('token' as const) : ('status' as const),
        active: slug === active,
        wrongAccount: wrong.get(slug) ?? null,
      }
    }),
  )
  // A `/login` in the terminal onto an account Jarvis already has: one account, one row — Jarvis's, saying it is the
  // terminal's too, in use when either was (Theo, 2026-12-19: the same email twice, « Utilisé » on one, « Utiliser » on
  // the other). Two of Jarvis's own rows on one login stay two, and say so.
  const seen = markSame(rows)
  // A reconnect of a row sharing a login can't trust its token to say who it should be: the terminal's twin included.
  shared = new Set(seen.filter((r) => r.sameAs !== null).map((r) => r.slug))
  const twin = seen.find((r) => r.slug === '')?.sameAs
  const mac = rows.find((r) => r.slug === '')
  const kept = twin && mac ? rows.filter((r) => r.slug !== '').map((r) => (r.slug === twin ? { ...r, active: r.active || mac.active, terminal: true } : r)) : rows
  return markSame(kept).map(({ accountId: _, ...r }) => r)
}

export function useAccount(slug: string): void {
  if (slug ? !slugs().includes(slug) : macHidden()) return
  setSetting('claudeAccount', slug)
}

/** The login under way, if any: the account being added, and the CLI waiting on the browser. */
let login: { slug: string; proc: ChildProcess; output: string; cancelled: boolean } | null = null

/**
 * `claude auth login` on an account's folder, which opens the browser. The CLI also prints a link and waits for a code:
 * `loginCode` hands it one when the browser couldn't send it back by itself. `onExit` hears whether it is logged in
 * after, and who the new token is (null when it can't be asked); not when the person cancelled.
 */
function startLogin(slug: string, onExit: (loggedIn: boolean, email: string, identity: Identity | null) => void, onCancel: () => void): void {
  cancelLogin()
  const proc = spawn(claude(), ['auth', 'login'], {
    env: cliEnv(slug),
    stdio: ['pipe', 'pipe', 'pipe'],
  })
  const l = { slug, proc, output: '', cancelled: false }
  login = l
  const keep = (b: Buffer): void => void (l.output += b.toString())
  proc.stdout?.on('data', keep)
  proc.stderr?.on('data', keep)
  proc.on('exit', () => {
    if (login === l) login = null
    statuses.delete(slug)
    forgetIdentity(keyOf(slug))
    if (l.cancelled) return onCancel()
    void Promise.all([status(slug), identityOf(keyOf(slug))]).then(([s, id]) => onExit(s.loggedIn, id?.email || s.email, id))
  })
}

/**
 * The login a row should get back: the token's own before the login — unless the row shares its login with another
 * (`sameAs`), where the token is known not to be the row's, and the folder's cache says better —, else the cache.
 * '' when nothing says it: then nothing is checked.
 */
export function expectedLogin(token: string, cache: string, sharesLogin: boolean): string {
  return (sharesLogin ? cache || token : token || cache).trim()
}

/** What a login Jarvis ran gave against what was expected: nothing to say, or the wrong account. */
export function loginCheck(expected: string, got: string): LoginProblem | null {
  if (!expected || !got || expected.toLowerCase() === got.toLowerCase()) return null
  return { kind: 'wrongAccount', expected, got }
}

/** A new account: its folder, the shared transcripts linked in, then its login. */
export function addAccount(onDone: (ok: boolean, problem: LoginProblem | null) => void): { slug: string } {
  cancelLogin()
  let n = 1
  while (slugs().includes(`compte-${n}`) || existsSync(dirOf(`compte-${n}`))) n++
  const slug = `compte-${n}`
  const dir = dirOf(slug)
  mkdirSync(dir, { recursive: true })
  mkdirSync(SHARED, { recursive: true })
  symlinkSync(SHARED, join(dir, 'projects'))
  startLogin(
    slug,
    (loggedIn, email) => {
      if (!loggedIn) {
        removeFolder(slug)
        return onDone(false, null)
      }
      setSetting('claudeAccounts', JSON.stringify([...slugs().filter((x) => x !== slug), slug]))
      // A second login of the same account — its token's, not the folders' caches — adds nothing: it is dropped, and said.
      void listAccounts().then((all) => {
        const same = all.find((a) => a.slug === slug)?.sameAs ?? null
        if (same === null) return onDone(true, null)
        removeAccount(slug)
        onDone(false, { kind: 'duplicate', got: email, sameAs: same })
      })
    },
    // Cancelled by the person: nothing to report, only the folder to clear.
    () => removeFolder(slug),
  )
  return { slug }
}

/**
 * An account logged in again where it is — the Mac's own ('') too: its folder, its sessions, kept. The new token is
 * checked against the account the row was: another one is kept (the person decides), but flagged and said.
 */
export function reconnect(slug: string, onDone: (ok: boolean, problem: LoginProblem | null) => void): void {
  if (slug && !slugs().includes(slug)) return onDone(false, null)
  // Read before the browser writes the new login; a row already flagged still expects the account it was.
  const expected = wrong.get(slug)?.expected ?? expectedLogin(knownIdentity(keyOf(slug))?.email ?? '', cachedEmail(slug), shared.has(slug))
  startLogin(
    slug,
    (loggedIn, email) => {
      if (!loggedIn) return onDone(false, null)
      const problem = loginCheck(expected, email)
      if (problem?.kind === 'wrongAccount') wrong.set(slug, { expected: problem.expected, got: problem.got })
      else wrong.delete(slug)
      onDone(true, problem)
    },
    () => undefined,
  )
}

/** Whether an account is logged in, asked of the CLI now (the kept answer dropped). */
export function loggedIn(slug: string): Promise<boolean> {
  statuses.delete(slug)
  return status(slug).then((s) => s.loggedIn)
}

/** The link to open by hand, when the browser didn't open. */
export function loginLink(): string {
  return login?.output.match(/https:\/\/claude\.com\/cai\/oauth\/authorize\?[^\s\x1b\x07]+/)?.[0] ?? ''
}

export function loginCode(code: string): void {
  login?.proc.stdin?.write(`${code.trim()}\n`)
}

export function cancelLogin(): void {
  if (login) login.cancelled = true
  login?.proc.kill()
  login = null
}

function removeFolder(slug: string): void {
  const dir = dirOf(slug)
  // The shared transcripts' link goes first: nothing below may ever reach `~/.claude/projects`.
  const link = join(dir, 'projects')
  try {
    if (lstatSync(link).isSymbolicLink()) unlinkSync(link)
  } catch {
    /* already gone */
  }
  rmSync(dir, { recursive: true, force: true })
}

/**
 * An account forgotten: logged out (its keychain entry goes), its folder removed. The Mac's own ('') only leaves the
 * list, the terminal staying logged in, and only while another account is there; the last of those forgotten, it comes back.
 */
export function removeAccount(slug: string): void {
  if (!slug) {
    if (slugs().length === 0) return
    setSetting('claudeMacHidden', '1')
    if (setting('claudeAccount', '') === '') setSetting('claudeAccount', slugs()[0])
    return
  }
  if (!slugs().includes(slug)) return
  try {
    execFileSync(claude(), ['auth', 'logout'], {
      env: cliEnv(slug),
      timeout: 15_000,
      stdio: 'ignore',
    })
  } catch {
    /* logged out already */
  }
  removeFolder(slug)
  setSetting('claudeAccounts', JSON.stringify(slugs().filter((x) => x !== slug)))
  if (setting('claudeAccount', '') === slug) setSetting('claudeAccount', '')
  statuses.delete(slug)
  forgetIdentity(keyOf(slug))
  wrong.delete(slug)
}
