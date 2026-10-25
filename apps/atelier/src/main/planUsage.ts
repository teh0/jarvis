import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { userInfo } from 'node:os'
import { accountEnv, activeAccount, knownStatus } from './claudeAccounts.js'
import type { PlanReading, PlanWindow } from '../shared/types.js'

export type { PlanReading, PlanWindow }

/**
 * The Claude plan's windows — the session's five hours, the week, a model's own week (Fable) — for
 * the footer (Theo, 2026-10-14, after Orca).
 *
 * Read the way Orca reads them (Theo, 2026-10-20): the login Claude Code keeps in the Keychain, one
 * request to the usage endpoint, 10 s at most. Before, each reading started a whole Claude Code through
 * the SDK, every minute; a slow endpoint left them all open — 240 in four minutes, the Mac at a crawl.
 * The endpoint allows few readings: one every five minutes, a refusal waits what it asks (Retry-After),
 * a failure waits longer each time; the last reading stays on screen meanwhile.
 */
const URL = 'https://api.anthropic.com/api/oauth/usage'
const EVERY = 5 * 60_000
const FIRST_RETRY = 30_000

/** A login that can't be read, or one that expired, is looked at again after this: a refreshed one shows within the minute. */
const RECHECK = 60_000

type Reading = { reading: PlanReading; next: number; failures: number }
const readings = new Map<string, Reading>()
const asked = new Map<string, Promise<PlanReading>>()

/** The plan's windows alone: what the accounts' list draws. */
export const planUsage = (account = activeAccount()): Promise<PlanWindow[]> => planReading(account).then((r) => r.windows)

/**
 * The plan as last read, with why there may be nothing (shared/types.ts, `PlanReading`): the gauge and the composer's
 * footer read this. The same reading between two readings.
 */
export function planReading(account = activeAccount()): Promise<PlanReading> {
  const last = readings.get(account)
  if (last && Date.now() < last.next) return Promise.resolve(last.reading)
  const pending = asked.get(account)
  if (pending) return pending
  const reading = read(account)
    .then((r) => {
      // A login that can't be read yet, or an expired one, is looked at again sooner than the endpoint allows.
      readings.set(account, { reading: r, next: Date.now() + (r.reason === 'ok' ? EVERY : RECHECK), failures: 0 })
      return r
    })
    .catch((e: unknown) => {
      const failures = (last?.failures ?? 0) + 1
      const wait = e instanceof Refused && e.retryAfter ? e.retryAfter : Math.min(EVERY, FIRST_RETRY * 2 ** (failures - 1))
      const r = { ...blank(account), windows: last?.reading.windows ?? [], plan: last?.reading.plan ?? '', reason: 'error' as const, error: e instanceof Error ? e.message : String(e) }
      readings.set(account, { reading: r, next: Date.now() + wait, failures })
      return r
    })
    .finally(() => asked.delete(account))
  asked.set(account, reading)
  return reading
}

/** The account changed in Réglages (Theo, 2026-10-25): its plan read now, not at the next minute. */
export function refreshPlan(account = activeAccount()): Promise<PlanReading> {
  readings.delete(account)
  return planReading(account)
}

/** What the usage endpoint calls the plan, in Jarvis's words: max, pro, team, enterprise; '' for anything else. */
export function planNameOf(raw: unknown): string {
  const s = String(raw ?? '').trim().toLowerCase()
  if (!s) return ''
  for (const name of ['max', 'pro', 'team', 'enterprise']) if (s === name || s.startsWith(`${name}_`) || s.startsWith(`${name}-`) || s.startsWith(`${name} `)) return name
  return ''
}

/** Where a login stands, before asking the endpoint: none to read, expired, or good to use. */
export function loginState(login: { expiresAt: number | null } | null, now = Date.now()): 'noAccount' | 'expired' | 'ok' {
  if (!login) return 'noAccount'
  if (login.expiresAt !== null && login.expiresAt <= now) return 'expired'
  return 'ok'
}

/** A reading with nothing in it yet, for this account. */
function blank(account: string): PlanReading {
  const { label, plan } = knownStatus(account)
  return { windows: [], reason: 'ok', plan: planNameOf(plan), account, label, configDir: accountEnv(account).CLAUDE_CONFIG_DIR ?? '', expiredAt: null, error: '' }
}

class Refused extends Error {
  constructor(
    readonly status: number,
    readonly retryAfter: number | null,
  ) {
    super(`usage endpoint: ${status}`)
  }
}

/**
 * One reading: the login first — none, or expired, is said without asking the endpoint (an expired token is refused
 * anyway, and the refusal would be read as the endpoint's fault) —, then the windows. An endpoint that refuses keeps
 * the last windows on screen (`planReading`).
 */
async function read(account: string): Promise<PlanReading> {
  const base = blank(account)
  const login = await loginOf(base.configDir || undefined)
  const state = loginState(login)
  const plan = planNameOf(login?.subscriptionType) || base.plan
  if (state === 'noAccount') return { ...base, reason: 'noAccount' }
  if (state === 'expired') return { ...base, plan, reason: 'expired', expiredAt: login?.expiresAt ? new Date(login.expiresAt).toISOString() : null }
  const res = await fetch(URL, {
    headers: { Authorization: `Bearer ${login!.accessToken}`, 'anthropic-beta': 'oauth-2025-04-20', 'User-Agent': 'claude-code/2.1.0' },
    signal: AbortSignal.timeout(10_000),
  })
  if (!res.ok) throw new Refused(res.status, retryAfter(res.headers.get('retry-after')))
  return { ...base, plan, windows: windowsOf(await res.json()) }
}

/** Retry-After in seconds or as a date; never more than a day. */
function retryAfter(value: string | null): number | null {
  if (!value) return null
  const ms = /^\d+$/.test(value.trim()) ? Number(value) * 1000 : new Date(value).getTime() - Date.now()
  return Number.isFinite(ms) && ms > 0 ? Math.min(ms, 86_400_000) : null
}

/** The login Claude Code keeps in the Keychain: its token, when it expires (ms), what plan it says. */
type Login = { accessToken: string; expiresAt: number | null; subscriptionType: string }

/**
 * The login Claude Code keeps in the Keychain. An account of its own (`CLAUDE_CONFIG_DIR`) has its item suffixed by
 * the first 8 hex of the folder's sha256. Only the token, its expiry and the plan's name leave this function; the
 * refresh token never does — Claude refreshes its own login when it next runs: Jarvis never does, it only says so.
 */
function loginOf(configDir: string | undefined): Promise<Login | null> {
  const service = configDir
    ? `Claude Code-credentials-${createHash('sha256').update(configDir.normalize('NFC')).digest('hex').slice(0, 8)}`
    : 'Claude Code-credentials'
  let user = 'claude-code-user'
  try {
    // Claude Code 2.1+ stores the item under claude-code-user when the name has other characters.
    const name = process.env.USER || userInfo().username
    if (/^[a-zA-Z0-9._-]+$/.test(name)) user = name
  } catch {
    /* the fallback name */
  }
  return new Promise((done) =>
    execFile('security', ['find-generic-password', '-s', service, '-a', user, '-w'], { timeout: 10_000 }, (err, out) => {
      if (err) return done(null)
      try {
        const o = (JSON.parse(String(out)) as { claudeAiOauth?: { accessToken?: string; expiresAt?: number; subscriptionType?: string } }).claudeAiOauth
        if (!o?.accessToken) return done(null)
        const expiresAt = typeof o.expiresAt === 'number' && Number.isFinite(o.expiresAt) ? o.expiresAt : null
        done({ accessToken: o.accessToken, expiresAt, subscriptionType: String(o.subscriptionType ?? '') })
      } catch {
        done(null)
      }
    }),
  )
}

type Row = { kind?: string; percent?: number; utilization?: number; resets_at?: string | number | null; severity?: string; scope?: { model?: { display_name?: string } | null; surface?: { display_name?: string } | null } | null }
type Answer = { limits?: Row[] | null; five_hour?: Row | null; seven_day?: Row | null; seven_day_fable?: Row | null }

/** The endpoint's rows, as the footer draws them; the older per-window fields when it sends no rows. */
export function windowsOf(answer: unknown): PlanWindow[] {
  const a = (answer ?? {}) as Answer
  const rows: Row[] =
    Array.isArray(a.limits) && a.limits.length > 0
      ? a.limits
      : ([
          a.five_hour && { ...a.five_hour, kind: 'session' },
          a.seven_day && { ...a.seven_day, kind: 'weekly_all' },
          a.seven_day_fable && { ...a.seven_day_fable, kind: 'weekly_scoped', scope: { model: { display_name: 'Fable' } } },
        ].filter(Boolean) as Row[])
  return rows.flatMap((r) => {
    const percent = Math.round(r.percent ?? r.utilization ?? NaN)
    if (!r.kind || !Number.isFinite(percent)) return []
    return [{
      kind: r.kind,
      label: r.scope?.model?.display_name ?? r.scope?.surface?.display_name ?? r.kind,
      percent,
      resetsAt: resetOf(r.resets_at),
      severity: r.severity ?? (percent >= 90 ? 'critical' : percent >= 75 ? 'warning' : 'normal'),
    }]
  })
}

/** An ISO date, from seconds, milliseconds or a date string. */
function resetOf(v: string | number | null | undefined): string | null {
  if (v == null || v === '') return null
  const n = Number(v)
  const ms = Number.isFinite(n) ? (n > 1e10 ? n : n * 1000) : new Date(v).getTime()
  return Number.isNaN(ms) ? null : new Date(ms).toISOString()
}
