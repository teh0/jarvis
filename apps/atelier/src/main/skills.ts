import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { homedir } from 'node:os'

/**
 * A skill is installed if it sits in ~/.claude/skills, or is provided by a
 * plugin. We look where Claude Code looks — we don't assume.
 */
const cache = new Map<string, boolean>()

function findSkill(name: string): boolean {
  if (name === '—') return false
  const personalDir = join(homedir(), '.claude', 'skills', name)
  if (existsSync(join(personalDir, 'SKILL.md'))) return true

  const plugins = join(homedir(), '.claude', 'plugins', 'cache')
  if (!existsSync(plugins)) return false
  const stack = [plugins]
  let visited = 0
  while (stack.length && visited < 4000) {
    const d = stack.pop()!
    visited++
    let entries: string[]
    try {
      entries = readdirSync(d, { withFileTypes: true })
        .filter((e) => e.isDirectory() && e.name !== 'node_modules')
        .map((e) => e.name)
    } catch {
      continue
    }
    for (const e of entries) {
      if (e === name && existsSync(join(d, e, 'SKILL.md'))) return true
      stack.push(join(d, e))
    }
  }
  return false
}

export function skillInstalled(name: string): boolean {
  const seen = cache.get(name)
  if (seen !== undefined) return seen
  const r = findSkill(name)
  cache.set(name, r)
  return r
}
