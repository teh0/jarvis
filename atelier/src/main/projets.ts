import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs'
import { join, basename } from 'node:path'
import { homedir } from 'node:os'
import { execFileSync } from 'node:child_process'
import { skillInstalle } from './skills.js'
import { skillDe } from '../partage/stacks.js'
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
function reconnais(dossier: string): Omit<Perimetre, 'chemin' | 'skill' | 'skillInstalle'> | null {
  const pubspec = join(dossier, 'pubspec.yaml')
  if (existsSync(pubspec)) {
    // Une bibliothèque Dart n'a pas de point d'entrée : un ticket la touche en
    // passant, il ne la vise pas.
    const application = existsSync(join(dossier, 'lib', 'main.dart'))
    return {
      stack: 'Flutter',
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
      return { stack: 'Next.js', preuve: 'next dans package.json', bibliotheque: false }
    if ('@nestjs/core' in deps)
      return { stack: 'NestJS', preuve: '@nestjs/core dans package.json', bibliotheque: false }
  }

  // Un projet Supabase se reconnaît à sa configuration, ou à défaut à ses
  // Edge Functions — le dossier EST le projet, il n'en contient pas un.
  for (const [chemin, preuve] of [
    ['config.toml', 'config.toml'],
    ['supabase/config.toml', 'supabase/config.toml'],
    ['functions', 'functions/ (Edge Functions)'],
  ] as const)
    if (existsSync(join(dossier, chemin)) && basename(dossier) === 'supabase')
      return { stack: 'Supabase', preuve, bibliotheque: false }
  if (existsSync(join(dossier, 'supabase', 'config.toml')))
    return { stack: 'Supabase', preuve: 'supabase/config.toml', bibliotheque: false }

  if (existsSync(join(dossier, 'firebase.json')))
    return { stack: 'Firebase', preuve: 'firebase.json', bibliotheque: false }

  if (pkg) return { stack: 'TypeScript', preuve: 'package.json', bibliotheque: false }
  return null
}

/**
 * Cherche les périmètres : la racine ET ses sous-dossiers.
 *
 * On explore toujours, même quand la racine matche : un monorepo pnpm porte
 * souvent un package.json d'outillage (turbo, typescript) qui masquerait les
 * vraies applications. Si des sous-dossiers sont trouvés, la racine n'est
 * gardée que si elle est autre chose qu'un simple assemblage.
 */
function perimetres(depot: string): Perimetre[] {
  const avecSkill = (
    chemin: string,
    r: Omit<Perimetre, 'chemin' | 'skill' | 'skillInstalle'>,
  ): Perimetre => {
    const skill = skillDe(r.stack)
    return { chemin, ...r, skill, skillInstalle: skillInstalle(skill) }
  }

  const sous: Perimetre[] = []
  const explore = (relatif: string, profondeur: number): void => {
    if (profondeur === 0) return
    let entrees: string[]
    try {
      entrees = readdirSync(join(depot, relatif))
    } catch {
      return
    }
    for (const e of entrees) {
      if (e.startsWith('.') || ['node_modules', 'build', 'out', 'dist', 'ios', 'android'].includes(e))
        continue
      const chemin = relatif === '' ? e : `${relatif}/${e}`
      try {
        if (!statSync(join(depot, chemin)).isDirectory()) continue
      } catch {
        continue
      }
      const r = reconnais(join(depot, chemin))
      if (r) sous.push(avecSkill(`${chemin}/`, r))
      else explore(chemin, profondeur - 1)
    }
  }
  explore('', 3)

  const racine = reconnais(depot)
  // Une racine qui n'est que de l'outillage ne vaut pas un périmètre : ce qui
  // compte est en dessous.
  const racineUtile = racine && (sous.length === 0 || racine.stack !== 'TypeScript')
  return racineUtile ? [avecSkill('.', racine), ...sous] : sous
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
