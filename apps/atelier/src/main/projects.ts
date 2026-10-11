import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs'
import { join, basename } from 'node:path'
import { homedir } from 'node:os'
import { execFileSync } from 'node:child_process'
import { skillInstalled } from './skills.js'
import { skillOf } from '../shared/stacks.js'
import type { Scope, Project, GitState, Candidate } from '../shared/types.js'

/** Lance une command en lecture seule. Rend null plutôt que de jeter. */
function git(dir: string, ...args: string[]): string | null {
  try {
    return execFileSync('git', ['-C', dir, ...args], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      timeout: 4000,
    }).trim()
  } catch {
    return null
  }
}

function readJson(path: string): Record<string, unknown> | null {
  try {
    return JSON.parse(readFileSync(path, 'utf8'))
  } catch {
    return null
  }
}

/**
 * Reconnaît la stack d'un dossier d'après ce qu'il contient.
 * On ne devine rien : chaque verdict nomme le fichier qui l'a produit.
 */
function detect(dir: string): Omit<Scope, 'path' | 'skill' | 'skillInstalled'> | null {
  const pubspec = join(dir, 'pubspec.yaml')
  if (existsSync(pubspec)) {
    // Une bibliothèque Dart n'a pas de point d'entrée : un ticket la touche en
    // passant, il ne la vise pas.
    const application = existsSync(join(dir, 'lib', 'main.dart'))
    return {
      stack: 'Flutter',
      evidence: 'pubspec.yaml',
      isLibrary: !application,
    }
  }

  const pkgPath = join(dir, 'package.json')
  const pkg = existsSync(pkgPath) ? readJson(pkgPath) : null
  if (pkg) {
    const deps = {
      ...((pkg.dependencies as object) ?? {}),
      ...((pkg.devDependencies as object) ?? {}),
    } as Record<string, string>
    if ('next' in deps)
      return { stack: 'Next.js', evidence: 'next dans package.json', isLibrary: false }
    if ('@nestjs/core' in deps)
      return { stack: 'NestJS', evidence: '@nestjs/core dans package.json', isLibrary: false }
  }

  // Un project Supabase se reconnaît à sa configuration, ou à défaut à ses
  // Edge Functions — le dossier EST le project, il n'en contient pas un.
  for (const [path, evidence] of [
    ['config.toml', 'config.toml'],
    ['supabase/config.toml', 'supabase/config.toml'],
    ['functions', 'functions/ (Edge Functions)'],
  ] as const)
    if (existsSync(join(dir, path)) && basename(dir) === 'supabase')
      return { stack: 'Supabase', evidence, isLibrary: false }
  if (existsSync(join(dir, 'supabase', 'config.toml')))
    return { stack: 'Supabase', evidence: 'supabase/config.toml', isLibrary: false }

  if (existsSync(join(dir, 'firebase.json')))
    return { stack: 'Firebase', evidence: 'firebase.json', isLibrary: false }

  if (pkg) return { stack: 'TypeScript', evidence: 'package.json', isLibrary: false }
  return null
}

/**
 * Cherche les périmètres : la racine ET ses sous-dossiers.
 *
 * On explore toujours, même quand la racine matche : un monorepo pnpm children
 * souvent un package.json d'outillage (turbo, typescript) qui masquerait les
 * vraies applications. Si des sous-dossiers sont trouvés, la racine n'est
 * gardée que si elle est autre chose qu'un simple assemblage.
 */
function scopes(repo: string): Scope[] {
  const withSkill = (
    path: string,
    r: Omit<Scope, 'path' | 'skill' | 'skillInstalled'>,
  ): Scope => {
    const skill = skillOf(r.stack)
    return { path, ...r, skill, skillInstalled: skillInstalled(skill) }
  }

  const nested: Scope[] = []
  const explore = (relative: string, depth: number): void => {
    if (depth === 0) return
    let entries: string[]
    try {
      entries = readdirSync(join(repo, relative))
    } catch {
      return
    }
    for (const e of entries) {
      if (e.startsWith('.') || ['node_modules', 'build', 'out', 'dist', 'ios', 'android'].includes(e))
        continue
      const path = relative === '' ? e : `${relative}/${e}`
      try {
        if (!statSync(join(repo, path)).isDirectory()) continue
      } catch {
        continue
      }
      const r = detect(join(repo, path))
      if (r) nested.push(withSkill(`${path}/`, r))
      else explore(path, depth - 1)
    }
  }
  explore('', 3)

  const root = detect(repo)
  // Une root qui n'est que de l'outillage ne vaut pas un périmètre : ce qui
  // account est en dessous.
  const keepRoot = root && (nested.length === 0 || root.stack !== 'TypeScript')
  return keepRoot ? [withSkill('.', root), ...nested] : nested
}

function gitState(repo: string): GitState {
  const branch = git(repo, 'rev-parse', '--abbrev-ref', 'HEAD') ?? '—'
  const dirty = (git(repo, 'status', '--porcelain') ?? '').split('\n').filter(Boolean).length
  const account = git(repo, 'rev-list', '--left-right', '--count', `${branch}...@{u}`)
  const [ahead, behind] = account ? account.split(/\s+/).map(Number) : [0, 0]
  return { branch, dirty, ahead: ahead || 0, behind: behind || 0 }
}

function githubSlug(repo: string): string | null {
  const url = git(repo, 'remote', 'get-url', 'origin')
  if (!url) return null
  const m = url.match(/github\.com[:/](.+?)(?:\.git)?$/)
  return m ? m[1] : null
}

/** Les dépôts git d'une root, sur trois niveaux. */
function findRepos(root: string, depth: number, found: string[] = []): string[] {
  if (depth < 0 || !existsSync(root)) return found
  let entries: string[]
  try {
    entries = readdirSync(root)
  } catch {
    return found
  }
  if (entries.includes('.git')) {
    found.push(root)
    return found // un dépôt ne contient pas un autre dépôt, on s'arrête
  }
  for (const e of entries) {
    if (e.startsWith('.') || e === 'node_modules') continue
    const path = join(root, e)
    try {
      if (statSync(path).isDirectory()) findRepos(path, depth - 1, found)
    } catch {
      /* repoLink dead */
    }
  }
  return found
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
    for (const repo of findRepos(root, 3)) {
      const slug = githubSlug(repo)
      if (!slug) continue // sans remote GitHub, pas de tickets : hors périmètre
      onData.push({
        name: basename(repo),
        path: repo,
        slug,
        branch: git(repo, 'rev-parse', '--abbrev-ref', 'HEAD') ?? '—',
      })
    }
  return onData.sort((a, b) => a.name.localeCompare(b.name))
}

export const DEFAULT_ROOT = join(homedir(), 'Sites')
