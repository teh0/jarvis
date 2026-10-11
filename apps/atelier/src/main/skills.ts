import { existsSync, readdirSync } from 'node:fs'
import { join, basename } from 'node:path'
import { homedir } from 'node:os'

/**
 * Un skill est installé s'il est posé dans ~/.claude/skills, ou fourni par un
 * plugin. On regarde là où Claude Code regarde — on ne suppose pas.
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

export type InstalledSkill = { name: string; origin: string }

/** Tous les skills posés sur la machine, avec d'où ils viennent. */
export function installedSkills(): InstalledSkill[] {
  const found = new Map<string, string>()

  const personalDir = join(homedir(), '.claude', 'skills')
  if (existsSync(personalDir))
    for (const e of readdirSync(personalDir, { withFileTypes: true }))
      if (e.isDirectory() && existsSync(join(personalDir, e.name, 'SKILL.md')))
        found.set(e.name, 'personnel')

  const plugins = join(homedir(), '.claude', 'plugins', 'cache')
  if (existsSync(plugins))
    for (const marketplace of listDirs(plugins))
      for (const plugin of listDirs(join(plugins, marketplace)))
        for (const version of listDirs(join(plugins, marketplace, plugin))) {
          const root = join(plugins, marketplace, plugin, version, 'skills')
          if (!existsSync(root)) continue
          for (const d of walkDirs(root, 2))
            if (existsSync(join(d, 'SKILL.md'))) found.set(basename(d), plugin)
        }

  return [...found].map(([name, origin]) => ({ name, origin: origin })).sort((a, b) => a.name.localeCompare(b.name))
}

function listDirs(d: string): string[] {
  try {
    return readdirSync(d, { withFileTypes: true })
      .filter((e) => e.isDirectory() && !e.name.startsWith('.'))
      .map((e) => e.name)
  } catch {
    return []
  }
}

function walkDirs(root: string, depth: number, onData: string[] = []): string[] {
  if (depth < 0) return onData
  for (const d of listDirs(root)) {
    const path = join(root, d)
    onData.push(path)
    walkDirs(path, depth - 1, onData)
  }
  return onData
}
