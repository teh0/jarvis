import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { homedir } from 'node:os'

/**
 * Un skill est installé s'il est posé dans ~/.claude/skills, ou fourni par un
 * plugin. On regarde là où Claude Code regarde — on ne suppose pas.
 */
const cache = new Map<string, boolean>()

function cherche(nom: string): boolean {
  if (nom === '—') return false
  const perso = join(homedir(), '.claude', 'skills', nom)
  if (existsSync(join(perso, 'SKILL.md'))) return true

  const plugins = join(homedir(), '.claude', 'plugins', 'cache')
  if (!existsSync(plugins)) return false
  const pile = [plugins]
  let vus = 0
  while (pile.length && vus < 4000) {
    const d = pile.pop()!
    vus++
    let entrees: string[]
    try {
      entrees = readdirSync(d, { withFileTypes: true })
        .filter((e) => e.isDirectory() && e.name !== 'node_modules')
        .map((e) => e.name)
    } catch {
      continue
    }
    for (const e of entrees) {
      if (e === nom && existsSync(join(d, e, 'SKILL.md'))) return true
      pile.push(join(d, e))
    }
  }
  return false
}

export function skillInstalle(nom: string): boolean {
  const vu = cache.get(nom)
  if (vu !== undefined) return vu
  const r = cherche(nom)
  cache.set(nom, r)
  return r
}
