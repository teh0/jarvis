/**
 * A session's MCP servers in trouble, as Claude tells it while it runs (Theo, 2026-11-02: no session should work on
 * without a server nobody sees missing): at its start, the servers it could not plug in — `system/init`'s
 * `mcp_servers`, `failed` or `needs-auth` —; under way, a server's tool refused for its token (a 401). One alert per
 * server, the last cause kept; a later start that plugs it in clears it.
 */
export type McpAlert = { server: string; cause: 'failed' | 'needs_login' | 'refused' }

/** The alerts once a session started: its servers as `init` says them, those it plugged in no longer alerting. */
export function alertsAtStart(before: McpAlert[], servers: { name: string; status: string }[]): McpAlert[] {
  const now = servers.flatMap((s): McpAlert[] => (s.status === 'failed' ? [{ server: s.name, cause: 'failed' }] : s.status === 'needs-auth' ? [{ server: s.name, cause: 'needs_login' }] : []))
  const plugged = new Set(servers.filter((s) => s.status === 'connected').map((s) => s.name))
  return [...before.filter((a) => !plugged.has(a.server) && !now.some((n) => n.server === a.server)), ...now]
}

/** A tool's server, from its name as Claude calls it (`mcp__supabase__list_tables`); '' for any other tool. */
export const serverOfTool = (tool: string): string => /^mcp__([^_].*?)__/.exec(tool)?.[1] ?? ''

/** Whether a tool's failure says its token was refused, as servers word it. */
export const refusedToken = (text: string): boolean => /\b401\b|unauthori[sz]ed|invalid (?:access |api )?(?:token|key)|token (?:has )?expired|expired token/i.test(text)

/** The alerts once a server's tool was refused: that server's alert, now for its token. */
export const alertsAfterRefusal = (before: McpAlert[], server: string): McpAlert[] => [...before.filter((a) => a.server !== server), { server, cause: 'refused' }]
