import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs'
import { join, basename } from 'node:path'
import { homedir } from 'node:os'
import { execFileSync } from 'node:child_process'
import { skillInstalle } from './skills.js'
import type { Perimetre, Projet, EtatGit, Candidat } from '../partage/types.js'

/** Lance une commande en lecture seule. Rend null plutôt que de jeter. */
function git(dossier: string, ...args: string[]): string | null {
  try {
    return execFileSync('git', ['-C', dossier, ...args], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      timeout: 4000,
    }).trim()
  } catch {
    return null
  }
}

function lisJson(chemin: string): Record<string, unknown> | null {
  try {
    return JSON.parse(readFileSync(chemin, 'utf8'))
  } catch {
    return null
  }
}

/**
 * Reconnaît la stack d'un dossier d'après ce qu'il contient.
 * On ne devine rien : chaque verdict nomme le fichier qui l'a produit.
 */
function reconnais(dossier: string): Omit<Perimetre, 'chemin' | 'skillInstalle'> | null {
  const pubspec = join(dossier, 'pubspec.yaml')
  if (existsSync(pubspec)) {
    // Une bibliothèque Dart n'a pas de point d'entrée : un ticket la touche en
    // passant, il ne la vise pas.
    const application = existsSync(join(dossier, 'lib', 'main.dart'))
    return {
      stack: 'Flutter',
      skill: 'dev-flutter',
      preuve: 'pubspec.yaml',
      bibliotheque: !application,
    }
  }

  const pkgChemin = join(dossier, 'package.json')
  const pkg = existsSync(pkgChemin) ? lisJson(pkgChemin) : null
  if (pkg) {
    const deps = {
      ...((pkg.dependencies as object) ?? {}),
      ...((pkg.devDependencies as object) ?? {}),
    } as Record<string, string>
    if ('next' in deps)
      return { stack: 'Next.js', skill: 'dev-nextjs', preuve: 'next dans package.json', bibliotheque: false }
    if ('@nestjs/core' in deps)
      return { stack: 'NestJS', skill: 'dev-nestjs', preuve: '@nestjs/core dans package.json', bibliotheque: false }
  }

  // Un projet Supabase se reconnaît à sa configuration, ou à défaut à ses
  // Edge Functions — le dossier EST le projet, il n'en contient pas un.
  for (const [chemin, preuve] of [
    ['config.toml', 'config.toml'],
    ['supabase/config.toml', 'supabase/config.toml'],
    ['functions', 'functions/ (Edge Functions)'],
  ] as const)
    if (existsSync(join(dossier, chemin)) && basename(dossier) === 'supabase')
      return { stack: 'Supabase', skill: 'dev-supabase', preuve, bibliotheque: false }
  if (existsSync(join(dossier, 'supabase', 'config.toml')))
    return { stack: 'Supabase', skill: 'dev-supabase', preuve: 'supabase/config.toml', bibliotheque: false }

  if (existsSync(join(dossier, 'firebase.json')))
    return { stack: 'Firebase', skill: 'dev-firebase', preuve: 'firebase.json', bibliotheque: false }

  if (pkg) return { stack: 'TypeScript', skill: '—', preuve: 'package.json', bibliotheque: false }
  return null
}

/** Cherche les périmètres : la racine, puis ses sous-dossiers sur deux niveaux. */
function perimetres(depot: string): Perimetre[] {
  const trouves: Perimetre[] = []
  const racine = reconnais(depot)
  if (racine) trouves.push({ chemin: '.', ...racine, skillInstalle: skillInstalle(racine.skill) })

  const explore = (relatif: string, profondeur: number): void => {
    if (profondeur === 0) return
    const absolu = join(depot, relatif)
    let entrees: string[]
    try {
      entrees = readdirSync(absolu)
    } catch {
      return
    }
    for (const e of entrees) {
      if (e.startsWith('.') || ['node_modules', 'build', 'out', 'dist', 'ios', 'android'].includes(e))
        continue
      const sous = relatif === '' ? e : `${relatif}/${e}`
      let estDossier = false
      try {
        estDossier = statSync(join(depot, sous)).isDirectory()
      } catch {
        continue
      }
      if (!estDossier) continue
      const r = reconnais(join(depot, sous))
      if (r) trouves.push({ chemin: `${sous}/`, ...r, skillInstalle: skillInstalle(r.skill) })
      else explore(sous, profondeur - 1)
    }
  }
  if (!racine) explore('', 2)
  return trouves
}

function etatGit(depot: string): EtatGit {
  const branche = git(depot, 'rev-parse', '--abbrev-ref', 'HEAD') ?? '—'
  const sale = (git(depot, 'status', '--porcelain') ?? '').split('\n').filter(Boolean).length
  const compte = git(depot, 'rev-list', '--left-right', '--count', `${branche}...@{u}`)
  const [devant, derriere] = compte ? compte.split(/\s+/).map(Number) : [0, 0]
  return { branche, sale, devant: devant || 0, derriere: derriere || 0 }
}

function slugGitHub(depot: string): string | null {
  const url = git(depot, 'remote', 'get-url', 'origin')
  if (!url) return null
  const m = url.match(/github\.com[:/](.+?)(?:\.git)?$/)
  return m ? m[1] : null
}

/** Les dépôts git d'une racine, sur trois niveaux. */
function depots(racine: string, profondeur: number, trouves: string[] = []): string[] {
  if (profondeur < 0 || !existsSync(racine)) return trouves
  let entrees: string[]
  try {
    entrees = readdirSync(racine)
  } catch {
    return trouves
  }
  if (entrees.includes('.git')) {
    trouves.push(racine)
    return trouves // un dépôt ne contient pas un autre dépôt, on s'arrête
  }
  for (const e of entrees) {
    if (e.startsWith('.') || e === 'node_modules') continue
    const chemin = join(racine, e)
    try {
      if (statSync(chemin).isDirectory()) depots(chemin, profondeur - 1, trouves)
    } catch {
      /* lien mort */
    }
  }
  return trouves
}

/** Lit un dépôt sur le disque. Tout est frais : rien n'est pris en base. */
export function lis(chemin: string): Projet | null {
  const slug = slugGitHub(chemin)
  if (!slug) return null
  const p = perimetres(chemin)
  return {
    nom: basename(chemin),
    chemin,
    slug,
    git: etatGit(chemin),
    perimetres: p,
    monorepo: p.length > 1 || (p.length === 1 && p[0].chemin !== '.'),
  }
}

/**
 * Les dépôts trouvables sur la machine. Ce n'est PAS ce que l'app affiche :
 * c'est le réservoir dans lequel on choisit quand on ajoute un projet.
 */
export function candidats(racines: string[]): Candidat[] {
  const sortie: Candidat[] = []
  for (const racine of racines)
    for (const depot of depots(racine, 3)) {
      const slug = slugGitHub(depot)
      if (!slug) continue // sans remote GitHub, pas de tickets : hors périmètre
      sortie.push({
        nom: basename(depot),
        chemin: depot,
        slug,
        branche: git(depot, 'rev-parse', '--abbrev-ref', 'HEAD') ?? '—',
      })
    }
  return sortie.sort((a, b) => a.nom.localeCompare(b.nom))
}

export const racinesParDefaut = (): string[] => [join(homedir(), 'Sites', 'les-ignobles')]
