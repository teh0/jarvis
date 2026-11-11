import type { McpServer } from './mcp'

/**
 * Where a session's MCP server comes from: Jarvis's list for every project (`all`), the repo's `.mcp.json`
 * (`project`), or Jarvis itself (`jarvis`: its own server, the browser, the design editor, Framelink — not editable).
 */
export type ServerScope = 'all' | 'project' | 'jarvis'

/** One server as a project sees it. */
export type ScopedServer = {
  name: string
  scope: ServerScope
  server: McpServer | null
  /** a global server this project uses: not turned off here, and no repo server of the same name */
  on: boolean
  /** a global server the project turned off for itself */
  off: boolean
  /** a global server the repo declares under the same name: the repo's wins */
  shadowed: boolean
}

/**
 * What a session of a project gets, in order: the global servers it didn't turn off, then its repo's (a same name
 * wins over a global), then Jarvis's own on top (`extra`, and the `jarvis` server added after by draft.mcpConfig).
 */
export function sessionServers(
  globals: Record<string, McpServer>,
  off: string[],
  repo: Record<string, unknown>,
  extra: Record<string, unknown>,
): Record<string, unknown> {
  const kept = Object.fromEntries(Object.entries(globals).filter(([name]) => !off.includes(name)))
  return { ...kept, ...repo, ...extra }
}

/** Every server a project's session would get, each with its scope: the globals first, then the repo's, then Jarvis's. */
export function scopedServers(
  globals: Record<string, McpServer>,
  off: string[],
  repo: Record<string, McpServer>,
  jarvis: string[],
): ScopedServer[] {
  const isOff = (name: string): boolean => off.includes(name)
  return [
    ...Object.entries(globals).map(([name, server]) => ({ name, scope: 'all' as const, server, on: !isOff(name) && !(name in repo), off: isOff(name), shadowed: name in repo })),
    ...Object.entries(repo).map(([name, server]) => ({ name, scope: 'project' as const, server, on: true, off: false, shadowed: false })),
    ...jarvis.map((name) => ({ name, scope: 'jarvis' as const, server: null, on: true, off: false, shadowed: false })),
  ]
}
