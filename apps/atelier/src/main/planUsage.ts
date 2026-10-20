import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { userInfo } from 'node:os'
import { accountEnv, activeAccount } from './claudeAccounts.js'

/** One window of the Claude plan, as the usage endpoint gives it (`/usage`): its share used, when it resets. */
export type PlanWindow = { kind: string; label: string; percent: number; resetsAt: string | null; severity: string }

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

type Reading = { list: PlanWindow[]; next: number; failures: number }
const readings = new Map<string, Reading>()
const asked = new Map<string, Promise<PlanWindow[]>>()

export function planUsage(account = activeAccount()): Promise<PlanWindow[]> {
  const last = readings.get(account)
  if (last && Date.now() < last.next) return Promise.resolve(last.list)
  const pending = asked.get(account)
  if (pending) return pending
  const reading = read(account)
    .then((list) => {
      readings.set(account, { list, next: Date.now() + EVERY, failures: 0 })
      return list
    })
    .catch((e: unknown) => {
      const failures = (last?.failures ?? 0) + 1
      const wait = e instanceof Refused && e.retryAfter ? e.retryAfter : Math.min(EVERY, FIRST_RETRY * 2 ** (failures - 1))
      readings.set(account, { list: last?.list ?? [], next: Date.now() + wait, failures })
      return last?.list ?? []
    })
    .finally(() => asked.delete(account))
  asked.set(account, reading)
  return reading
}

class Refused extends Error {
  constructor(
    readonly status: number,
    readonly retryAfter: number | null,
  ) {
    super(`usage endpoint: ${status}`)
  }
}

async function read(account: string): Promise<PlanWindow[]> {
  const token = await loginToken(accountEnv(account).CLAUDE_CONFIG_DIR)
  if (!token) throw new Error('no Claude login')
  const res = await fetch(URL, {
    headers: { Authorization: `Bearer ${token}`, 'anthropic-beta': 'oauth-2025-04-20', 'User-Agent': 'claude-code/2.1.0' },
    signal: AbortSignal.timeout(10_000),
  })
  if (!res.ok) throw new Refused(res.status, retryAfter(res.headers.get('retry-after')))
  return windowsOf(await res.json())
}

/** Retry-After in seconds or as a date; never more than a day. */
function retryAfter(value: string | null): number | null {
  if (!value) return null
  const ms = /^\d+$/.test(value.trim()) ? Number(value) * 1000 : new Date(value).getTime() - Date.now()
  return Number.isFinite(ms) && ms > 0 ? Math.min(ms, 86_400_000) : null
}

/**
 * The access token of the login Claude Code keeps in the Keychain. An account of its own
 * (`CLAUDE_CONFIG_DIR`) has its item suffixed by the first 8 hex of the folder's sha256.
 * Only the token leaves this function; a stale one is the endpoint's to refuse (Claude refreshes
 * its own login when it next runs: Jarvis never does).
 */
function loginToken(configDir: string | undefined): Promise<string | null> {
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
        const token = (JSON.parse(String(out)) as { claudeAiOauth?: { accessToken?: string } }).claudeAiOauth?.accessToken
        done(token || null)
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
