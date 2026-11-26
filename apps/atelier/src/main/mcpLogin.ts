import type { Query } from '@anthropic-ai/claude-agent-sdk'
import { toolsOf, type McpTool } from '../shared/mcpHealth.js'
import type { LoginResult } from '../shared/mcpLogin.js'

/**
 * Signing into an MCP server that logs in by the browser (OAuth: Railway, Canva, Figma…) from inside Jarvis — no
 * terminal, no `/mcp`. Claude Code does the OAuth itself; Jarvis only shows its page and hands back where it lands.
 *
 * How Claude Code 2.1.287 does it, read in its code and tried on 2026-11-11 against https://mcp.railway.com:
 * - `mcp_authenticate` (the SDK's undocumented `mcpAuthenticate(name)`) registers a client if needed and answers at
 *   once `{authUrl, requiresUserAction: true, callbackExpected: true, redirectScheme: 'localhost', callbackPort, state}`;
 *   the provider sends the browser back to `http://localhost:<callbackPort>/callback?code=…&state=…`, where the CLI
 *   listens (127.0.0.1, five minutes);
 * - that address handed to `mcp_oauth_callback_url` instead (`mcpSubmitOAuthCallbackUrl`) is checked (its `state`),
 *   exchanged for the token, and only then answered — success, or the provider's error: a clean end Jarvis can wait on.
 *   A URL with `error=access_denied` and the flow's state ends it as refused (how a closed window ends it here);
 * - submitted that way, the CLI does not plug the server in again by itself: `mcp_reconnect` does, its tools arrive in
 *   the running session without a restart;
 * - the token goes into Claude Code's Keychain item (`Claude Code-credentials`, suffixed per `CLAUDE_CONFIG_DIR`),
 *   under `mcpOAuth["<name>|<hash of type, url, headers>"]`: kept for every later session of the same Claude account,
 *   not for another account (main/claudeAccounts.ts) — there, it is signed into again.
 */

/** What `mcp_authenticate` answers. */
export type LoginStart = {
  authUrl?: string
  requiresUserAction?: boolean
  callbackExpected?: boolean
  redirectScheme?: string
  state?: string
  callbackPort?: number
}

/** The control requests a sign-in needs, on a Claude Code process that has the server. */
export type LoginDriver = {
  authenticate: (name: string) => Promise<LoginStart>
  submit: (name: string, callbackUrl: string) => Promise<void>
  reconnect: (name: string) => Promise<void>
  status: (name: string) => Promise<{ status: string; tools: McpTool[]; error?: string } | null>
}

/** The SDK's methods for it, not in its types (0.3.296). */
type AuthQuery = Query & {
  mcpAuthenticate: (name: string, redirectUri?: string) => Promise<LoginStart>
  mcpSubmitOAuthCallbackUrl: (name: string, callbackUrl: string) => Promise<unknown>
}

/** The driver of a running Query: a session's own, or one started for the sign-in alone. */
export function driverOf(q: Query): LoginDriver {
  const a = q as AuthQuery
  return {
    authenticate: async (name) => (await a.mcpAuthenticate(name)) ?? {},
    submit: async (name, url) => void (await a.mcpSubmitOAuthCallbackUrl(name, url)),
    reconnect: (name) => q.reconnectMcpServer(name),
    status: async (name) => {
      const s = (await q.mcpServerStatus()).find((x) => x.name === name)
      return s ? { status: s.status, tools: toolsOf({ tools: s.tools ?? [] }) ?? [], error: s.error } : null
    },
  }
}

/** Where the provider sends the browser back: the CLI's own listener, on the port it named. */
export function isCallback(url: string, port: number | undefined): boolean {
  try {
    const u = new URL(url)
    return u.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(u.hostname) && (!port || u.port === String(port)) && u.pathname === '/callback'
  } catch {
    return false
  }
}

/**
 * The sign-in page opened: `caught` the callback address, kept from loading; `reached` when the CLI's own listener got
 * it (`signedIn` says when the token landed); null when the person closed the page.
 */
export type LoginWindow = (authUrl: string, isCallback: (url: string) => boolean, signedIn: () => Promise<boolean>) => { done: Promise<{ caught: string } | 'reached' | null>; close: () => void }

/** Five minutes: the CLI's own limit on a sign-in. */
const TIMEOUT_MS = 5 * 60_000
/** How long Claude Code has to give the sign-in page. */
const START_MS = 30_000

const failed = (message: string): LoginResult => ({ status: 'failed', tools: [], message })
const said = (e: unknown): string => (e instanceof Error ? e.message : String(e)).slice(0, 400)

/**
 * One sign-in, start to end: the page opened, its callback handed to Claude Code, the server plugged in again, its
 * state read back. `pollMs`/`settleMs`: how often and how long its state is read until it settles.
 */
export async function runLogin(
  name: string,
  driver: LoginDriver,
  open: LoginWindow,
  { timeoutMs = TIMEOUT_MS, pollMs = 500, settleMs = 15_000, startMs = START_MS, signedIn = async () => false, signal, opened }: { timeoutMs?: number; pollMs?: number; settleMs?: number; startMs?: number; signedIn?: () => Promise<boolean>; signal?: AbortSignal; opened?: (authUrl: string) => void } = {},
): Promise<LoginResult> {
  const stopped = (): LoginResult => ({ status: 'cancelled', tools: [], message: 'The person stopped the sign-in.' })
  // Stopped by the person: whatever it waits on, it ends now.
  const aborted = new Promise<'stopped'>((resolve) => (signal?.aborted ? resolve('stopped') : signal?.addEventListener('abort', () => resolve('stopped'), { once: true })))
  let start: LoginStart
  let startTimer: NodeJS.Timeout | undefined
  try {
    // A Claude Code that never answers leaves no card waiting forever.
    const slow = new Promise<never>((_, reject) => (startTimer = setTimeout(() => reject(new Error(`Claude Code gave no sign-in page within ${Math.round(startMs / 1000)} s.`)), startMs)))
    const got = await Promise.race([driver.authenticate(name), slow, aborted])
    if (got === 'stopped') return stopped()
    start = got
  } catch (e) {
    return failed(said(e))
  } finally {
    clearTimeout(startTimer)
  }
  // Signed in already (a token Claude still holds): only plugged in again.
  if (!start.authUrl && start.requiresUserAction === false) return settle(name, driver, pollMs, settleMs)
  if (!start.authUrl) return failed('Claude Code gave no sign-in page for this server.')

  const page = open(start.authUrl, start.callbackExpected === false ? () => false : (u) => isCallback(u, start.callbackPort), signedIn)
  opened?.(start.authUrl)
  let timer: NodeJS.Timeout | undefined
  const late = new Promise<'late'>((resolve) => (timer = setTimeout(() => resolve('late'), timeoutMs)))
  const end = await Promise.race([page.done, late, aborted])
  clearTimeout(timer)
  /** The flow Claude Code keeps open, ended as refused: its listener stops now, not in five minutes. */
  const abandon = async (): Promise<void> => {
    if (!start.callbackPort || !start.state) return
    await driver.submit(name, `http://localhost:${start.callbackPort}/callback?error=access_denied&state=${encodeURIComponent(start.state)}`).catch(() => undefined)
  }
  if (end === 'stopped') {
    page.close()
    await abandon()
    return stopped()
  }
  if (end === 'late') {
    page.close()
    await abandon()
    return failed(`No sign-in within ${Math.round(timeoutMs / 60_000)} minutes.`)
  }
  if (end === null) {
    // A provider that answers no callback (a claude.ai connector): the window closed is its end; its state says.
    if (start.callbackExpected === false) return settle(name, driver, pollMs, settleMs)
    await abandon()
    return { status: 'cancelled', tools: [], message: 'The person closed the sign-in window.' }
  }
  page.close()
  if (end !== 'reached')
    try {
      await driver.submit(name, end.caught)
    } catch (e) {
      return failed(said(e))
    }
  return settle(name, driver, pollMs, settleMs)
}

/** Plugged in again, then its state read until it is no longer pending. */
async function settle(name: string, driver: LoginDriver, pollMs: number, settleMs: number): Promise<LoginResult> {
  await driver.reconnect(name).catch(() => undefined)
  const until = Date.now() + settleMs
  for (;;) {
    const s = await driver.status(name).catch(() => null)
    if (s?.status === 'connected') return { status: 'connected', tools: s.tools, message: '' }
    if (s && s.status !== 'pending' && s.status !== 'needs-auth') return failed(s.error || `the server is ${s.status}`)
    if (Date.now() >= until) return failed(s?.status === 'needs-auth' ? 'Signed in, but the server still asks for a sign-in.' : 'The server did not come back after the sign-in.')
    await new Promise((r) => setTimeout(r, pollMs))
  }
}
