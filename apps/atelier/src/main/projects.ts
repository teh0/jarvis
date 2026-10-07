import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs'
import { join, basename } from 'node:path'
import { homedir } from 'node:os'
import { execFileSync } from 'node:child_process'
import { skillInstalled } from './skills.js'
import { skillDe } from '../shared/stacks.js'
import type { Scope, Project, GitState, Candidate } from '../shared/types.js'

/** Lance une command en lecture seule. Rend null plutôt que de jeter. */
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

function lisJson(path: string): Record<string, unknown> | null {
  try {
    return JSON.parse(readFileSync(path, 'utf8'))
  } catch {
    return null
  }
}

/**
 * Reconnaît la stack d'un dossier d'après ce qu'il contient.
 * On ne devine rien : chaque verdict nomme le file qui l'a produit.
 */
function detect(dossier: string): Omit<Scope, 'path' | 'skill' | 'skillInstalled'> | null {
  const pubspec = join(dossier, 'pubspec.yaml')
  if (existsSync(pubspec)) {
    // Une bibliothèque Dart n'a pas de point d'entrée : un ticket la touched en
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

  // Un project Supabase se reconnaît à sa configuration, ou à défaut à ses
  // Edge Functions — le dossier EST le project, il n'en contient pas un.
  for (const [path, preuve] of [
    ['config.toml', 'config.toml'],
    ['supabase/config.toml', 'supabase/config.toml'],
    ['functions', 'functions/ (Edge Functions)'],
  ] as const)
    if (existsSync(join(dossier, path)) && basename(dossier) === 'supabase')
      return { stack: 'Supabase', preuve, bibliotheque: false }
  if (existsSync(join(dossier, 'supabase', 'config.toml')))
    return { stack: 'Supabase', preuve: 'supabase/config.toml', bibliotheque: false }

  if (existsSync(join(dossier, 'firebase.json')))
    return { stack: 'Firebase', preuve: 'firebase.json', bibliotheque: false }

  if (pkg) return { stack: 'TypeScript', preuve: 'package.json', bibliotheque: false }
  return null
}

/**
 * Cherche les périmètres : la root ET ses sous-dossiers.
 *
 * On explore toujours, même quand la root matche : un monorepo pnpm children
 * souvent un package.json d'outillage (turbo, typescript) qui masquerait les
 * vraies applications. Si des sous-dossiers sont trouvés, la root n'est
 * gardée que si elle est autre chose qu'un simple assemblage.
 */
function scopes(repo: string): Scope[] {
  const avecSkill = (
    path: string,
    r: Omit<Scope, 'path' | 'skill' | 'skillInstalled'>,
  ): Scope => {
    const skill = skillDe(r.stack)
    return { path, ...r, skill, skillInstalled: skillInstalled(skill) }
  }

  const sous: Scope[] = []
  const explore = (relatif: string, depth: number): void => {
    if (depth === 0) return
    let entrees: string[]
    try {
      entrees = readdirSync(join(repo, relatif))
    } catch {
      return
    }
    for (const e of entrees) {
      if (e.startsWith('.') || ['node_modules', 'build', 'out', 'dist', 'ios', 'android'].includes(e))
        continue
      const path = relatif === '' ? e : `${relatif}/${e}`
      try {
        if (!statSync(join(repo, path)).isDirectory()) continue
      } catch {
        continue
      }
      const r = detect(join(repo, path))
      if (r) sous.push(avecSkill(`${path}/`, r))
      else explore(path, depth - 1)
    }
  }
  explore('', 3)

  const root = detect(repo)
  // Une root qui n'est que de l'outillage ne vaut pas un périmètre : ce qui
  // compte est en dessous.
  const racineUtile = root && (sous.length === 0 || root.stack !== 'TypeScript')
  return racineUtile ? [avecSkill('.', root), ...sous] : sous
}

function gitState(repo: string): GitState {
  const branche = git(repo, 'rev-parse', '--abbrev-ref', 'HEAD') ?? '—'
  const sale = (git(repo, 'status', '--porcelain') ?? '').split('\n').filter(Boolean).length
  const compte = git(repo, 'rev-list', '--left-right', '--count', `${branche}...@{u}`)
  const [devant, derriere] = compte ? compte.split(/\s+/).map(Number) : [0, 0]
  return { branche, sale, devant: devant || 0, derriere: derriere || 0 }
}

function githubSlug(repo: string): string | null {
  const url = git(repo, 'remote', 'get-url', 'origin')
  if (!url) return null
  const m = url.match(/github\.com[:/](.+?)(?:\.git)?$/)
  return m ? m[1] : null
}

/** Les dépôts git d'une root, sur trois niveaux. */
function depots(root: string, depth: number, trouves: string[] = []): string[] {
  if (depth < 0 || !existsSync(root)) return trouves
  let entrees: string[]
  try {
    entrees = readdirSync(root)
  } catch {
    return trouves
  }
  if (entrees.includes('.git')) {
    trouves.push(root)
    return trouves // un dépôt ne contient pas un autre dépôt, on s'arrête
  }
  for (const e of entrees) {
    if (e.startsWith('.') || e === 'node_modules') continue
    const path = join(root, e)
    try {
      if (statSync(path).isDirectory()) depots(path, depth - 1, trouves)
    } catch {
      /* repoLink dead */
    }
  }
  return trouves
}

/** Lit un dépôt sur le disque. Tout est frais : rien n'est pris en base. */
export function read(path: string): Project | null {
  const slug = githubSlug(path)
  if (!slug) return null
  const p = scopes(path)
  return {
    name: basename(path),
    path,
    slug,
    git: gitState(path),
    scopes: p,
    monorepo: p.length > 1 || (p.length === 1 && p[0].path !== '.'),
  }
}

/**
 * Les dépôts trouvables sur la machine. Ce n'est STEPS ce que l'app shown :
 * c'est le réservoir dans lequel on choisit quand on onAdd un project.
 */
export function candidates(roots: string[]): Candidate[] {
  const onData: Candidate[] = []
  for (const root of roots)
    for (const repo of depots(root, 3)) {
      const slug = githubSlug(repo)
      if (!slug) continue // sans remote GitHub, pas de tickets : hors périmètre
      onData.push({
        name: basename(repo),
        path: repo,
        slug,
        branche: git(repo, 'rev-parse', '--abbrev-ref', 'HEAD') ?? '—',
      })
    }
  return onData.sort((a, b) => a.name.localeCompare(b.name))
}

export const DEFAULT_ROOT = join(homedir(), 'Sites')
