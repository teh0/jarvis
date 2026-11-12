import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { CATALOGUE, presentAs, type McpFile, type McpServer } from '../shared/mcp.js'
import { setting, setSetting } from './db.js'

/**
 * A repo's `.mcp.json`. The atelier reads and writes it, but doesn't invent it:
 * it's the same file as "claude mcp add --scope project", readable and editable
 * by hand. The app is a view, never a proprietary format. It is the only file
 * of the client's repo the atelier writes to.
 */
const pathOf = (repo: string): string => join(repo, '.mcp.json')

/**
 * Jarvis's own list, the servers every project's sessions get (`<data folder>/mcp.json`: ~/.jarvis/data in Jarvis.app,
 * ~/.jarvis-dev/data run from the repo, `ATELIER_DATA` when set). Same shape as a repo's `.mcp.json`; a repo's server
 * of the same name wins in that project, and a project can turn one off for itself (`offIn`).
 */
export const globalFile = (dataDir: string): string => join(dataDir, 'mcp.json')

function readAt(p: string): { servers: Record<string, McpServer>; raw: string } {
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

export const read = (repo: string): { servers: Record<string, McpServer>; raw: string } => readAt(pathOf(repo))
export const readGlobal = (dataDir: string): { servers: Record<string, McpServer>; raw: string } => readAt(globalFile(dataDir))

/** What we would write, without writing it. The UI shows the diff before acting. */
export const preview = (servers: Record<string, McpServer>): string =>
  JSON.stringify({ mcpServers: servers }, null, 2) + '\n'

/**
 * Write the servers. The file's other keys are kept as they are; a file that
 * doesn't parse is never overwritten — it is fixed by hand.
 */
export function write(repo: string, servers: Record<string, McpServer>): string {
  const text = textAt(pathOf(repo), servers)
  writeFileSync(pathOf(repo), text, 'utf8')
  return text
}

/** Jarvis's own list written, the same way. */
export function writeGlobal(dataDir: string, servers: Record<string, McpServer>): string {
  const text = textAt(globalFile(dataDir), servers)
  mkdirSync(dataDir, { recursive: true })
  writeFileSync(globalFile(dataDir), text, 'utf8')
  return text
}

/**
 * A catalogue's server put in Jarvis's list for every project, as the catalogue writes it (the welcome's MCP step):
 * only one that needs no value — one with a token is a session's to install, which asks for it (`secret_request`).
 * Already there under any name, the list is left as it is. Its name in the list; null for an id it can't add.
 */
export function addGlobalFromCatalogue(dataDir: string, id: string): string | null {
  const c = CATALOGUE.find((x) => x.id === id)
  if (!c || c.vars.length > 0) return null
  const { servers } = readGlobal(dataDir)
  const had = presentAs(c, servers)
  if (had) return had
  writeGlobal(dataDir, { ...servers, [c.id]: c.template })
  return c.id
}

/**
 * The file's exact text with these servers, its other keys kept: what
 * `write` would write. Throws on a file that doesn't parse.
 */
function textAt(p: string, servers: Record<string, McpServer>): string {
  let rest: Record<string, unknown> = {}
  if (existsSync(p)) {
    const raw = readFileSync(p, 'utf8')
    if (raw.trim() !== '') {
      const d = JSON.parse(raw) as Record<string, unknown>
      rest = d && typeof d === 'object' ? d : {}
    }
  }
  return JSON.stringify({ ...rest, mcpServers: servers }, null, 2) + '\n'
}

/** The global servers a project turned off for itself: a personal choice, kept in Jarvis's settings, not in its repo. */
const offKey = (project: string): string => `mcp.off:${project}`
export function offIn(project: string): string[] {
  try {
    const l = JSON.parse(setting(offKey(project), '[]')) as unknown
    return Array.isArray(l) ? l.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}
export function setOffIn(project: string, name: string, off: boolean): void {
  const l = offIn(project).filter((x) => x !== name)
  setSetting(offKey(project), JSON.stringify(off ? [...l, name] : l))
}

/**
 * A value a server needs, read in the repo when it can be: the Supabase project's ref, from the
 * `https://<ref>.supabase.co` addresses its code and config use (the most frequent one). '' if none.
 */
export function detect(repo: string, kind: 'supabase-ref'): string {
  if (kind !== 'supabase-ref') return ''
  try {
    const out = execFileSync('git', ['grep', '-h', '-o', '-E', '[a-z]{20}\\.supabase\\.co'], { cwd: repo, encoding: 'utf8' })
    const count = new Map<string, number>()
    for (const l of out.split('\n').filter(Boolean)) {
      const ref = l.split('.')[0]
      count.set(ref, (count.get(ref) ?? 0) + 1)
    }
    return [...count.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? ''
  } catch {
    return ''
  }
}

/** The packages a sub-project depends on: package.json, then pubspec.yaml. */
function dependenciesIn(dir: string): string[] {
  const out: string[] = []
  try {
    const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')) as Record<string, unknown>
    for (const k of ['dependencies', 'devDependencies'])
      out.push(...Object.keys((pkg[k] as Record<string, string> | undefined) ?? {}))
  } catch {
    /* no package.json, or a broken one */
  }
  try {
    // The two top-level sections; a package is a key indented by two spaces.
    let inDeps = false
    for (const line of readFileSync(join(dir, 'pubspec.yaml'), 'utf8').split('\n')) {
      if (/^\S/.test(line)) inDeps = /^(dev_)?dependencies:\s*$/.test(line)
      else if (inDeps) {
        const m = /^ {2}([A-Za-z0-9_]+):/.exec(line)
        if (m) out.push(m[1])
      }
    }
  } catch {
    /* no pubspec.yaml */
  }
  return out
}

/** Every package the project's sub-projects depend on: what proposes PostHog, say. */
export const dependenciesOf = (repo: string, scopes: string[]): string[] => [
  ...new Set(scopes.flatMap((s) => dependenciesIn(join(repo, s)))),
]
