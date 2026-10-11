import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import type { McpFile, McpServer } from '../shared/mcp.js'

/**
 * A repo's `.mcp.json`. The atelier reads and writes it, but doesn't invent it:
 * it's the same file as "claude mcp add --scope project", readable and editable
 * by hand. The app is a view, never a proprietary format.
 */
const pathOf = (repo: string): string => join(repo, '.mcp.json')

export function read(repo: string): { servers: Record<string, McpServer>; raw: string } {
  const p = pathOf(repo)
  if (!existsSync(p)) return { servers: {}, raw: '' }
  const raw = readFileSync(p, 'utf8')
  try {
    const d = JSON.parse(raw) as McpFile
    return { servers: d.mcpServers ?? {}, raw }
  } catch {
    // A damaged file is shown as is rather than silently overwritten.
    return { servers: {}, raw }
  }
}

/** What we would write, without writing it. The UI shows the diff before acting. */
export const preview = (servers: Record<string, McpServer>): string =>
  JSON.stringify({ mcpServers: servers }, null, 2) + '\n'

export function write(repo: string, servers: Record<string, McpServer>): string {
  const text = preview(servers)
  writeFileSync(pathOf(repo), text, 'utf8')
  return text
}
