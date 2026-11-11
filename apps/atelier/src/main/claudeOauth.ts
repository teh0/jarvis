import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { userInfo } from 'node:os'

/**
 * What the readings of a Claude login share (main/planUsage.ts, main/claudeIdentity.ts): the login Claude Code keeps in
 * the Keychain, the headers its OAuth endpoints want, and how a refusal says when to ask again.
 */

/** The login Claude Code keeps in the Keychain: its token, when it expires (ms), what plan it says. */
export type Login = { accessToken: string; expiresAt: number | null; subscriptionType: string }

/** The headers of an OAuth endpoint, for this token. */
export const oauthHeaders = (token: string): Record<string, string> => ({
  Authorization: `Bearer ${token}`,
  'anthropic-beta': 'oauth-2025-04-20',
  'User-Agent': 'claude-code/2.1.0',
})

/** An endpoint that said no: its status, and how long it asks to wait (ms), if it says. */
export class Refused extends Error {
  constructor(
    readonly status: number,
    readonly retryAfter: number | null,
    what = 'endpoint',
  ) {
    super(`${what}: ${status}`)
  }
}

/** Retry-After in seconds or as a date; never more than a day. */
export function retryAfter(value: string | null): number | null {
  if (!value) return null
  const ms = /^\d+$/.test(value.trim()) ? Number(value) * 1000 : new Date(value).getTime() - Date.now()
  return Number.isFinite(ms) && ms > 0 ? Math.min(ms, 86_400_000) : null
}

/**
 * Claude Code's Keychain item, read whole (JSON): an account of its own (`CLAUDE_CONFIG_DIR`) has its item suffixed by
 * the first 8 hex of the folder's sha256. Nothing of it leaves this file but what each reading below takes.
 */
function keychainItem(configDir: string | undefined): Promise<Record<string, unknown> | null> {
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
        const o = JSON.parse(String(out)) as unknown
        done(o && typeof o === 'object' ? (o as Record<string, unknown>) : null)
      } catch {
        done(null)
      }
    }),
  )
}

/**
 * The login Claude Code keeps in the Keychain. Only the token, its expiry and the plan's name leave this function; the
 * refresh token never does — Claude refreshes its own login when it next runs: Jarvis never does, it only says so.
 */
export async function loginOf(configDir: string | undefined): Promise<Login | null> {
  const o = (await keychainItem(configDir))?.claudeAiOauth as { accessToken?: string; expiresAt?: number; subscriptionType?: string } | undefined
  if (!o?.accessToken) return null
  const expiresAt = typeof o.expiresAt === 'number' && Number.isFinite(o.expiresAt) ? o.expiresAt : null
  return { accessToken: o.accessToken, expiresAt, subscriptionType: String(o.subscriptionType ?? '') }
}

/** A server signed into by the browser, as Claude Code keeps it: its token, and whether Claude can renew it. */
export type McpLogin = { accessToken: string; renewable: boolean }

/**
 * The sign-in Claude Code keeps for an MCP server (main/mcpLogin.ts: `mcpOAuth`, one entry per server, carrying its
 * name and address), on the given account; null when it was never signed into, or only half (a client registered, no
 * token). The refresh token never leaves: only whether there is one.
 */
export async function mcpLoginOf(configDir: string | undefined, name: string, url: string): Promise<McpLogin | null> {
  const all = (await keychainItem(configDir))?.mcpOAuth
  if (!all || typeof all !== 'object') return null
  for (const e of Object.values(all as Record<string, { serverName?: string; serverUrl?: string; accessToken?: string; refreshToken?: string }>))
    if (e?.serverName === name && e.serverUrl === url && (e.accessToken || e.refreshToken)) return { accessToken: e.accessToken ?? '', renewable: !!e.refreshToken }
  return null
}
