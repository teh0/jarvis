import { loginOf, oauthHeaders, Refused, retryAfter } from './claudeOauth.js'

/**
 * Who a Claude login really is: asked of the token itself, at the profile endpoint (2026-11-09). The email `claude auth
 * status` gives is the one cached in the folder's `.claude.json`, not the token's: on Theo's Mac the Mac's own login
 * held the studio's token while its `.claude.json` still said « cours », so both rows showed the studio's 86 % and the
 * sessions on « cours » spent the studio's quota. What pays is the token: its identity is the one shown.
 *
 * Read as the plan is (main/planUsage.ts): kept five minutes, one request at a time per login, a refusal waits what it
 * asks, a failure longer each time. A login that can't be read, an expired one, or an endpoint that fails gives null:
 * the caller falls back to `auth status`, and says so.
 */
const URL = 'https://api.anthropic.com/api/oauth/profile'
const EVERY = 5 * 60_000
const FIRST_RETRY = 30_000
/** No login to read, or an expired one: looked at again within the minute, a refreshed one shows soon. */
const RECHECK = 60_000

export type Identity = {
  email: string
  /** The account's uuid; '' when the endpoint doesn't say it. */
  accountId: string
  /** The organization the token spends, and its name. */
  orgId: string
  orgName: string
}

type Kept = { identity: Identity | null; next: number; failures: number }
const kept = new Map<string, Kept>()
const asked = new Map<string, Promise<Identity | null>>()

/** The identity last read for this login (its config folder, '' for the Mac's own), without asking. */
export const knownIdentity = (configDir: string): Identity | null => kept.get(configDir)?.identity ?? null

/** The kept identity dropped: after a login, the next read asks the token again. */
export function forgetIdentity(configDir: string): void {
  kept.delete(configDir)
}

/** The token's identity, kept between two readings; null when it can't be known now. */
export function identityOf(configDir: string): Promise<Identity | null> {
  const last = kept.get(configDir)
  if (last && Date.now() < last.next) return Promise.resolve(last.identity)
  const pending = asked.get(configDir)
  if (pending) return pending
  const reading = read(configDir)
    .then((r) => {
      kept.set(configDir, { identity: r, next: Date.now() + (r ? EVERY : RECHECK), failures: 0 })
      return r
    })
    .catch((e: unknown) => {
      const failures = (last?.failures ?? 0) + 1
      const wait = e instanceof Refused && e.retryAfter ? e.retryAfter : Math.min(EVERY, FIRST_RETRY * 2 ** (failures - 1))
      // The last identity stays meanwhile: a slow endpoint doesn't change who the token is.
      const identity = last?.identity ?? null
      kept.set(configDir, { identity, next: Date.now() + wait, failures })
      return identity
    })
    .finally(() => asked.delete(configDir))
  asked.set(configDir, reading)
  return reading
}

async function read(configDir: string): Promise<Identity | null> {
  const login = await loginOf(configDir || undefined)
  if (!login || (login.expiresAt !== null && login.expiresAt <= Date.now())) return null
  const res = await fetch(URL, { headers: oauthHeaders(login.accessToken), signal: AbortSignal.timeout(10_000) })
  if (!res.ok) throw new Refused(res.status, retryAfter(res.headers.get('retry-after')), 'profile endpoint')
  return identityFrom(await res.json())
}

/** The profile endpoint's answer, read; null when it names no one. */
function identityFrom(answer: unknown): Identity | null {
  const a = (answer ?? {}) as { account?: { email?: unknown; email_address?: unknown; uuid?: unknown } | null; organization?: { uuid?: unknown; name?: unknown } | null }
  const email = String(a.account?.email ?? a.account?.email_address ?? '').trim()
  if (!email) return null
  return { email, accountId: String(a.account?.uuid ?? ''), orgId: String(a.organization?.uuid ?? ''), orgName: String(a.organization?.name ?? '') }
}

/**
 * Whether two identities are the same login: the same account (its uuid when both say it, else its email). Two seats
 * of one Team organization are not: they share the organization, not the quota.
 */
export function sameLogin(a: Pick<Identity, 'email' | 'accountId'>, b: Pick<Identity, 'email' | 'accountId'>): boolean {
  if (a.accountId && b.accountId) return a.accountId === b.accountId
  return !!a.email && a.email.toLowerCase() === b.email.toLowerCase()
}
