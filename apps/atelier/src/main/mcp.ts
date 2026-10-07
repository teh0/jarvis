import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import type { McpFile, McpServer } from '../shared/mcp.js'

/**
 * Le `.mcp.json` d'un dépôt. L'atelier le lit et l'écrit, mais ne l'invente
 * pas : c'est le même fichier que « claude mcp add --scope project », lisible
 * et modifiable à la main. L'app est une vue, jamais un format propriétaire.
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
    // Un fichier abîmé se montre tel quel plutôt que d'être écrasé en silence.
    return { servers: {}, raw }
  }
}

/** Ce qu'on écrirait, sans l'écrire. L'interface montre le diff avant d'agir. */
export const preview = (servers: Record<string, McpServer>): string =>
  JSON.stringify({ mcpServers: servers }, null, 2) + '\n'

export function write(repo: string, servers: Record<string, McpServer>): string {
  const texte = preview(servers)
  writeFileSync(pathOf(repo), texte, 'utf8')
  return texte
}
