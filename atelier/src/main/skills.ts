import { existsSync, readdirSync } from 'node:fs'
import { join, basename } from 'node:path'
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

export type SkillPose = { nom: string; ou: string }

/** Tous les skills posés sur la machine, avec d'où ils viennent. */
export function skillsPoses(): SkillPose[] {
  const trouves = new Map<string, string>()

  const perso = join(homedir(), '.claude', 'skills')
  if (existsSync(perso))
    for (const e of readdirSync(perso, { withFileTypes: true }))
      if (e.isDirectory() && existsSync(join(perso, e.name, 'SKILL.md')))
        trouves.set(e.name, 'personnel')

  const plugins = join(homedir(), '.claude', 'plugins', 'cache')
  if (existsSync(plugins))
    for (const marche of lisDossiers(plugins))
      for (const plugin of lisDossiers(join(plugins, marche)))
        for (const version of lisDossiers(join(plugins, marche, plugin))) {
          const racine = join(plugins, marche, plugin, version, 'skills')
          if (!existsSync(racine)) continue
          for (const d of parcours(racine, 2))
            if (existsSync(join(d, 'SKILL.md'))) trouves.set(basename(d), plugin)
        }

  return [...trouves].map(([nom, ou]) => ({ nom, ou })).sort((a, b) => a.nom.localeCompare(b.nom))
}

function lisDossiers(d: string): string[] {
  try {
    return readdirSync(d, { withFileTypes: true })
      .filter((e) => e.isDirectory() && !e.name.startsWith('.'))
      .map((e) => e.name)
  } catch {
    return []
  }
}

function parcours(racine: string, profondeur: number, sortie: string[] = []): string[] {
  if (profondeur < 0) return sortie
  for (const d of lisDossiers(racine)) {
    const chemin = join(racine, d)
    sortie.push(chemin)
    parcours(chemin, profondeur - 1, sortie)
  }
  return sortie
}
