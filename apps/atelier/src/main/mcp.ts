import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import type { McpFile, McpServer } from '../shared/mcp.js'

/**
 * A repo's `.mcp.json`. The atelier reads and writes it, but doesn't invent it:
 * it's the same file as "claude mcp add --scope project", readable and editable
 * by hand. The app is a view, never a proprietary format. It is the only file
 * of the client's repo the atelier writes to.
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

/**
 * Write the servers. The file's other keys are kept as they are; a file that
 * doesn't parse is never overwritten — it is fixed by hand.
 */
export function write(repo: string, servers: Record<string, McpServer>): string {
  const text = textWith(repo, servers)
  writeFileSync(pathOf(repo), text, 'utf8')
  return text
}

/**
 * The file's exact text with these servers, its other keys kept: what
 * `write` would write. Throws on a file that doesn't parse.
 */
export function textWith(repo: string, servers: Record<string, McpServer>): string {
  const p = pathOf(repo)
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
