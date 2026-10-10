import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs'
import { join, basename } from 'node:path'
import { homedir } from 'node:os'
import { execFileSync } from 'node:child_process'

import type { Server, ProjectServers, Inventory } from '../shared/types.js'
export type { Server, ProjectServers, Inventory }

/** Un secret en clair : jetons connus, ou JWT. */
const SECRET = /(sbp_|figd_|sk-[A-Za-z0-9]|ghp_|github_pat_|pat_[A-Za-z0-9]|eyJ[A-Za-z0-9_-]{10})/
/** Un secret passé en argument : visible par `ps` pour tout process de la machine. */
const SECRET_ARGV = /--[\w-]*(key|token|secret|password)=\S/i

function classeSecret(conf: unknown): Server['secret'] {
  const raw = JSON.stringify(conf ?? {})
  if (SECRET_ARGV.test(raw)) return 'argv'
  if (SECRET.test(raw)) return 'en-dur'
  if (raw.includes('${')) return 'variable'
  return 'aucun'
}

function suiviParGit(dossier: string, file: string): boolean | null {
  try {
    execFileSync('git', ['-C', dossier, 'ls-files', '--error-unmatch', file], {
      stdio: 'ignore',
    })
    return true
  } catch {
    return existsSync(join(dossier, '.git')) ? false : null
  }
}

/** Parcourt une root à la recherche des dépôts, sans descendre dans node_modules. */
function cherche(root: string, depth: number, trouves: string[] = []): string[] {
  if (depth < 0 || !existsSync(root)) return trouves
  let entrees: string[]
  try {
    entrees = readdirSync(root)
  } catch {
    return trouves
  }
  if (entrees.includes('.mcp.json')) trouves.push(root)
  for (const e of entrees) {
    if (e.startsWith('.') || e === 'node_modules' || e === 'build' || e === 'out') continue
    const path = join(root, e)
    try {
      if (statSync(path).isDirectory()) cherche(path, depth - 1, trouves)
    } catch {
      /* repoLink dead, droits : on passe */
    }
  }
  return trouves
}

export function survey(roots: string[]): Inventory {
  const projects = new Map<string, ProjectServers>()
  const onAdd = (path: string, name: string, s: Server): void => {
    const p = projects.get(path) ?? { name, path, servers: [] }
    p.servers.push(s)
    projects.set(path, p)
  }

  // 1. ~/.claude.json : portée user et portée locale
  const config = join(homedir(), '.claude.json')
  if (existsSync(config)) {
    try {
      const d = JSON.parse(readFileSync(config, 'utf8'))
      for (const [name, conf] of Object.entries(d.mcpServers ?? {}))
        onAdd('(tous les projets)', '(tous les projets)', {
          name,
          scope: 'user',
          committed: null,
          secret: classeSecret(conf),
        })
      for (const [path, v] of Object.entries<any>(d.projects ?? {}))
        for (const [name, conf] of Object.entries(v?.mcpServers ?? {}))
          onAdd(path, basename(path), {
            name,
            scope: 'locale',
            committed: null,
            secret: classeSecret(conf),
          })
    } catch {
      /* config illisible : l'inventaire buffer partiel plutôt que Empty */
    }
  }

  // 2. les .mcp.json des dépôts : portée project
  for (const root of roots)
    for (const repo of cherche(root, 4)) {
      let d: any
      try {
        d = JSON.parse(readFileSync(join(repo, '.mcp.json'), 'utf8'))
      } catch {
        continue
      }
      const committed = suiviParGit(repo, '.mcp.json')
      for (const [name, conf] of Object.entries(d.mcpServers ?? {}))
        onAdd(repo, basename(repo), { name, scope: 'project', committed, secret: classeSecret(conf) })
    }

  const list = [...projects.values()].sort((a, b) => {
    const pb = b.servers.filter((s) => s.secret === 'en-dur' || s.secret === 'argv').length
    const pa = a.servers.filter((s) => s.secret === 'en-dur' || s.secret === 'argv').length
    return pb - pa || a.name.localeCompare(b.name)
  })
  return { projects: list, surveyedAt: new Date().toISOString() }
}

export const racinesParDefaut = (): string[] => [join(homedir(), 'Sites', 'les-ignobles')]
