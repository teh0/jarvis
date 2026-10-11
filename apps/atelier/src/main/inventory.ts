import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs'
import { join, basename } from 'node:path'
import { homedir } from 'node:os'
import { execFileSync } from 'node:child_process'

import type { Server, ProjectServers, Inventory } from '../shared/types.js'
import { t } from '../shared/i18n/index.js'
import { secretKind } from '../shared/mcp.js'
export type { Server, ProjectServers, Inventory }

/**
 * The same reading as a project's MCP tab and the tunnel: what « Passer en
 * variable » fixes, the survey no longer counts.
 */
const classifySecret = (conf: unknown): Server['secret'] => secretKind(conf)

export function trackedByGit(dir: string, file: string): boolean | null {
  try {
    execFileSync('git', ['-C', dir, 'ls-files', '--error-unmatch', file], {
      stdio: 'ignore',
    })
    return true
  } catch {
    return existsSync(join(dir, '.git')) ? false : null
  }
}

/** Walks a root looking for repos, without descending into node_modules. */
function findMcpRepos(root: string, depth: number, found: string[] = []): string[] {
  if (depth < 0 || !existsSync(root)) return found
  let entries: string[]
  try {
    entries = readdirSync(root)
  } catch {
    return found
  }
  if (entries.includes('.mcp.json')) found.push(root)
  for (const e of entries) {
    if (e.startsWith('.') || e === 'node_modules' || e === 'build' || e === 'out') continue
    const path = join(root, e)
    try {
      if (statSync(path).isDirectory()) findMcpRepos(path, depth - 1, found)
    } catch {
      /* broken link, permissions: skip it */
    }
  }
  return found
}

export function survey(roots: string[]): Inventory {
  const projects = new Map<string, ProjectServers>()
  const add = (path: string, name: string, s: Server): void => {
    const p = projects.get(path) ?? { name, path, servers: [] }
    p.servers.push(s)
    projects.set(path, p)
  }

  // 1. ~/.claude.json: user scope and local scope
  const config = join(homedir(), '.claude.json')
  if (existsSync(config)) {
    try {
      const d = JSON.parse(readFileSync(config, 'utf8'))
      for (const [name, conf] of Object.entries(d.mcpServers ?? {}))
        add('(tous les projets)', t('inventory.allProjects'), {
          name,
          scope: 'user',
          committed: null,
          secret: classifySecret(conf),
        })
      for (const [path, v] of Object.entries<any>(d.projects ?? {}))
        for (const [name, conf] of Object.entries(v?.mcpServers ?? {}))
          add(path, basename(path), {
            name,
            scope: 'local',
            committed: null,
            secret: classifySecret(conf),
          })
    } catch {
      /* unreadable config: the inventory stays partial rather than empty */
    }
  }

  // 2. the repos' .mcp.json files: project scope
  for (const root of roots)
    for (const repo of findMcpRepos(root, 4)) {
      let d: any
      try {
        d = JSON.parse(readFileSync(join(repo, '.mcp.json'), 'utf8'))
      } catch {
        continue
      }
      const committed = trackedByGit(repo, '.mcp.json')
      for (const [name, conf] of Object.entries(d.mcpServers ?? {}))
        add(repo, basename(repo), { name, scope: 'project', committed, secret: classifySecret(conf) })
    }

  const list = [...projects.values()].sort((a, b) => {
    const pb = b.servers.filter((s) => s.secret === 'inline' || s.secret === 'argv').length
    const pa = a.servers.filter((s) => s.secret === 'inline' || s.secret === 'argv').length
    return pb - pa || a.name.localeCompare(b.name)
  })
  return { projects: list, surveyedAt: new Date().toISOString() }
}

export const defaultRoots = (): string[] => [join(homedir(), 'Sites', 'les-ignobles')]
