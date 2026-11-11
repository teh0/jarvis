import { existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { catalogueOf } from '../shared/mcp.js'
import { sessionServers } from '../shared/mcpScopes.js'
import { accountEnv } from './claudeAccounts.js'
import { mcpLoginOf } from './claudeOauth.js'
import * as chat from './chat.js'
import * as mcp from './mcp.js'
import type { LoginAsk, LoginResult } from '../shared/mcpLogin.js'
import { driverOf, runLogin, type LoginWindow } from './mcpLogin.js'

/**
 * Where a sign-in to an MCP server runs (main/mcpLogin.ts for the flow): in the conversation's own Claude Code when it
 * runs — its tools arrive in it at once —, else in one started for it alone with the project's servers, closed after.
 * Either way the token lands in the active Claude account's Keychain: every running conversation with that server is
 * plugged in again. And the sessions' requests (`mcp_login`), a card each in their conversation until the person acts.
 */

/** What it needs from Jarvis (main/index.ts). */
export type SignInContext = {
  dataDir: string
  /** a project's secrets, for the servers' `${VAR}`s */
  secretsOf: (project: string) => Record<string, string>
  /** where the sign-in page opens: the person's browser */
  open: LoginWindow
  /** a server signed into: the screens read their lists and states again */
  changed: (name: string) => void
}

/** A request left unanswered this long leaves the screen: the session stopped waiting on it. */
const ASK_TTL_MS = 20 * 60_000

export function signIns(ctx: SignInContext) {
  const running = new Map<string, Promise<LoginResult>>()
  let waiting: LoginAsk[] = []
  const label = (name: string): string => catalogueOf(name)?.name ?? name

  /** The server as a session of the project gets it: Jarvis's list for every project, then the repo's. */
  const serverOf = (project: string, name: string): unknown => {
    const all = sessionServers(mcp.readGlobal(ctx.dataDir).servers, project ? mcp.offIn(project) : [], project ? mcp.read(project).servers : {}, {})
    return all[name]
  }

  async function run(project: string, name: string, chatKey: string): Promise<LoginResult> {
    const own = chatKey ? chat.queryOf(chatKey) : null
    const page = ctx.open
    const mine = own && name in chat.mcpServersNow(chatKey)
    const server = mine ? chat.mcpServersNow(chatKey)[name] : serverOf(project, name)
    if (!server) return { status: 'failed', tools: [], message: `No server ${name} for this project.` }
    // Signed in in the person's browser, Claude Code's listener takes the token: a new one in the Keychain says it.
    const dir = accountEnv().CLAUDE_CONFIG_DIR
    const url = String((server as { url?: string }).url ?? '')
    const before = (await mcpLoginOf(dir, name, url).catch(() => null))?.accessToken ?? ''
    const signedIn = async (): Promise<boolean> => {
      const now = (await mcpLoginOf(dir, name, url).catch(() => null))?.accessToken ?? ''
      return !!now && now !== before
    }
    let result: LoginResult
    if (mine && own) result = await runLogin(name, driverOf(own), page, { signedIn })
    else {
      const env = { ...(process.env as Record<string, string>), ...ctx.secretsOf(project), ...accountEnv() }
      const q = chat.bareQuery(project && existsSync(project) ? project : homedir(), { [name]: server }, env)
      try {
        result = await runLogin(name, driverOf(q), page, { signedIn })
      } finally {
        q.close()
      }
    }
    if (result.status !== 'connected') return result
    // The token is the account's: every conversation running with that server takes it now.
    for (const key of chat.keys()) {
      if (!(name in chat.mcpServersNow(key))) continue
      chat.clearMcpAlert(key, name)
      if (key !== chatKey || !own) await chat.queryOf(key)?.reconnectMcpServer(name).catch(() => undefined)
    }
    ctx.changed(name)
    return result
  }

  /** One sign-in; a second asked for the same server while one runs joins it. */
  function signIn(project: string, name: string, chatKey = ''): Promise<LoginResult> {
    const had = running.get(name)
    if (had) return had
    const p = run(project, name, chatKey).finally(() => running.delete(name))
    running.set(name, p)
    return p
  }

  const fresh = (now = Date.now()): LoginAsk[] => (waiting = waiting.filter((a) => now - Date.parse(a.created_at) < ASK_TTL_MS))

  return {
    signIn,
    /** Whether the server is one this session or project has: a request for another one is answered at once. */
    knows: (project: string, name: string, chatKey = ''): boolean => (!!chatKey && name in chat.mcpServersNow(chatKey)) || !!serverOf(project, name),
    /** A session's request, kept for its card. */
    ask(a: Omit<LoginAsk, 'label'>): void {
      waiting = [...fresh(), { ...a, label: label(a.name) }]
    },
    asks: (): LoginAsk[] => fresh(),
    /**
     * The person's answer to a card: signed in from the session's own conversation, or not now. The session gets the
     * result; the card leaves.
     */
    async answer(id: number, go: boolean): Promise<LoginResult | null> {
      const a = waiting.find((x) => x.id === id)
      if (!a) return null
      const out: LoginResult = go ? await signIn(a.project, a.name, chat.keyOfSession(a.session)) : { status: 'cancelled', tools: [], message: 'The person chose not to sign in now.' }
      waiting = waiting.filter((x) => x.id !== id)
      return out
    },
  }
}
