import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs'
import { join, basename } from 'node:path'
import { homedir } from 'node:os'
import { execFileSync } from 'node:child_process'

import type { Serveur, ProjetConnexions, Inventaire } from '../partage/types.js'
export type { Serveur, ProjetConnexions, Inventaire }

/** Un secret en clair : jetons connus, ou JWT. */
const SECRET = /(sbp_|figd_|sk-[A-Za-z0-9]|ghp_|github_pat_|pat_[A-Za-z0-9]|eyJ[A-Za-z0-9_-]{10})/
/** Un secret passé en argument : visible par `ps` pour tout process de la machine. */
const SECRET_ARGV = /--[\w-]*(key|token|secret|password)=\S/i

function classeSecret(conf: unknown): Serveur['secret'] {
  const brut = JSON.stringify(conf ?? {})
  if (SECRET_ARGV.test(brut)) return 'argv'
  if (SECRET.test(brut)) return 'en-dur'
  if (brut.includes('${')) return 'variable'
  return 'aucun'
}

function suiviParGit(dossier: string, fichier: string): boolean | null {
  try {
    execFileSync('git', ['-C', dossier, 'ls-files', '--error-unmatch', fichier], {
      stdio: 'ignore',
    })
    return true
  } catch {
    return existsSync(join(dossier, '.git')) ? false : null
  }
}

/** Parcourt une racine à la recherche des dépôts, sans descendre dans node_modules. */
function cherche(racine: string, profondeur: number, trouves: string[] = []): string[] {
  if (profondeur < 0 || !existsSync(racine)) return trouves
  let entrees: string[]
  try {
    entrees = readdirSync(racine)
  } catch {
    return trouves
  }
  if (entrees.includes('.mcp.json')) trouves.push(racine)
  for (const e of entrees) {
    if (e.startsWith('.') || e === 'node_modules' || e === 'build' || e === 'out') continue
    const chemin = join(racine, e)
    try {
      if (statSync(chemin).isDirectory()) cherche(chemin, profondeur - 1, trouves)
    } catch {
      /* lien mort, droits : on passe */
    }
  }
  return trouves
}

export function releve(racines: string[]): Inventaire {
  const projets = new Map<string, ProjetConnexions>()
  const ajoute = (chemin: string, nom: string, s: Serveur): void => {
    const p = projets.get(chemin) ?? { nom, chemin, serveurs: [] }
    p.serveurs.push(s)
    projets.set(chemin, p)
  }

  // 1. ~/.claude.json : portée utilisateur et portée locale
  const config = join(homedir(), '.claude.json')
  if (existsSync(config)) {
    try {
      const d = JSON.parse(readFileSync(config, 'utf8'))
      for (const [nom, conf] of Object.entries(d.mcpServers ?? {}))
        ajoute('(tous les projets)', '(tous les projets)', {
          nom,
          portee: 'utilisateur',
          commite: null,
          secret: classeSecret(conf),
        })
      for (const [chemin, v] of Object.entries<any>(d.projects ?? {}))
        for (const [nom, conf] of Object.entries(v?.mcpServers ?? {}))
          ajoute(chemin, basename(chemin), {
            nom,
            portee: 'locale',
            commite: null,
            secret: classeSecret(conf),
          })
    } catch {
      /* config illisible : l'inventaire reste partiel plutôt que vide */
    }
  }

  // 2. les .mcp.json des dépôts : portée projet
  for (const racine of racines)
    for (const depot of cherche(racine, 4)) {
      let d: any
      try {
        d = JSON.parse(readFileSync(join(depot, '.mcp.json'), 'utf8'))
      } catch {
        continue
      }
      const commite = suiviParGit(depot, '.mcp.json')
      for (const [nom, conf] of Object.entries(d.mcpServers ?? {}))
        ajoute(depot, basename(depot), { nom, portee: 'projet', commite, secret: classeSecret(conf) })
    }

  const liste = [...projets.values()].sort((a, b) => {
    const pb = b.serveurs.filter((s) => s.secret === 'en-dur' || s.secret === 'argv').length
    const pa = a.serveurs.filter((s) => s.secret === 'en-dur' || s.secret === 'argv').length
    return pb - pa || a.nom.localeCompare(b.nom)
  })
  return { projets: liste, releveLe: new Date().toISOString() }
}

export const racinesParDefaut = (): string[] => [join(homedir(), 'Sites', 'les-ignobles')]
