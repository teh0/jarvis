import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs'
import { join, basename, relative, isAbsolute } from 'node:path'
import { homedir } from 'node:os'
import { execFileSync } from 'node:child_process'
import { skillInstalled } from './skills.js'
import { skillOf } from '../shared/stacks.js'
import type { Scope, Project, GitState, Candidate, PickedFolder } from '../shared/types.js'
import { t } from '../shared/i18n/index.js'

/** Runs a read-only command. Returns null rather than throwing. */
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
 * Recognizes a folder's stack from what it contains.
 * We guess nothing: each verdict names the file that produced it.
 */
function detect(dir: string): Omit<Scope, 'path' | 'skill' | 'skillInstalled'> | null {
  const pubspec = join(dir, 'pubspec.yaml')
  if (existsSync(pubspec)) {
    // A Dart library has no entry point: a ticket touches it in passing, it
    // doesn't target it.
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
      return { stack: 'Next.js', evidence: t('mainProjects.inPackageJson', { dependency: 'next' }), isLibrary: false }
    if ('@nestjs/core' in deps)
      return { stack: 'NestJS', evidence: t('mainProjects.inPackageJson', { dependency: '@nestjs/core' }), isLibrary: false }
  }

  // A Supabase project is recognized by its configuration, or failing that by
  // its Edge Functions — the folder IS the project, it doesn't contain one.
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
 * Looks for scopes: the root AND its subfolders.
 *
 * We always explore, even when the root matches: a pnpm monorepo often carries
 * a tooling package.json (turbo, typescript) that would hide the real apps. If
 * subfolders are found, the root is kept only if it's something more than a
 * plain assembly.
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
  // A root that's only tooling isn't worth a scope: what counts is below it.
  const keepRoot = root && (nested.length === 0 || root.stack !== 'TypeScript')
  return keepRoot ? [withSkill('.', root), ...nested] : nested
}

function gitState(repo: string): GitState {
  const branch = git(repo, 'rev-parse', '--abbrev-ref', 'HEAD') ?? '—'
  const dirty = (git(repo, 'status', '--porcelain') ?? '').split('\n').filter(Boolean).length
  const counts = git(repo, 'rev-list', '--left-right', '--count', `${branch}...@{u}`)
  const [ahead, behind] = counts ? counts.split(/\s+/).map(Number) : [0, 0]
  return { branch, dirty, ahead: ahead || 0, behind: behind || 0 }
}

function githubSlug(repo: string): string | null {
  const url = git(repo, 'remote', 'get-url', 'origin')
  if (!url) return null
  const m = url.match(/github\.com[:/](.+?)(?:\.git)?$/)
  return m ? m[1] : null
}

/** The git repos under a root, three levels deep. */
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
    return found // a repo doesn't contain another repo, we stop
  }
  for (const e of entries) {
    if (e.startsWith('.') || e === 'node_modules') continue
    const path = join(root, e)
    try {
      if (statSync(path).isDirectory()) findRepos(path, depth - 1, found)
    } catch {
      /* broken link */
    }
  }
  return found
}

export const isMonorepo = (p: Scope[]): boolean => p.length > 1 || (p.length === 1 && p[0].path !== '.')

/**
 * Reads a repo on disk. Everything is fresh: nothing comes from the database.
 * `declaredSlug` stands in for a repo without a GitHub remote yet (a folder
 * just initialized in the tunnel): without either, it is not a project.
 * The set-up and the sub-project choices are the database's: the caller adds them.
 */
export function read(path: string, declaredSlug = ''): Project | null {
  const slug = githubSlug(path) ?? declaredSlug
  if (!slug) return null
  const p = scopes(path)
  return {
    name: basename(path),
    path,
    slug,
    git: gitState(path),
    scopes: p,
    monorepo: isMonorepo(p),
    setup: null,
  }
}

/** What the detection sees in a repo now, before any choice. */
export const detectedScopes = (repo: string): Scope[] => scopes(repo)

/**
 * A folder added by hand at « Ce qu'on a trouvé », read on disk. When the
 * detection recognizes nothing, it is still a sub-project, without a stack:
 * we say it was added by hand rather than invent one.
 */
export function addedScope(repo: string, path: string): Scope {
  const r = detect(join(repo, path)) ?? { stack: '—', evidence: t('setup.found.addedByHand'), isLibrary: false }
  const skill = skillOf(r.stack)
  return { path, ...r, skill, skillInstalled: skill !== '—' && skillInstalled(skill) }
}

/** A sub-folder of `repo` as a scope path (`apps/admin/`), or null when it is not inside. */
export function scopePath(repo: string, folder: string): string | null {
  const rel = relative(repo, folder)
  if (rel === '' || rel.startsWith('..') || isAbsolute(rel)) return null
  return `${rel}/`
}

/** The slug a folder takes as a project: its GitHub repo, otherwise its name. */
export const slugOf = (path: string): string => githubSlug(path) ?? basename(path)

/** A folder picked in the Finder: is it a git repo? */
export function pickedFolder(path: string, declared: boolean): PickedFolder {
  return { path, name: basename(path), isRepo: existsSync(join(path, '.git')), declared }
}

/** « Initialiser un dépôt git ici ». The only write of this module. */
export function initRepo(path: string): void {
  execFileSync('git', ['-C', path, 'init'], { stdio: 'ignore', timeout: 10000 })
}

/**
 * The repos findable on the machine. This is NOT what the app shows: it's the
 * pool we pick from when adding a project.
 */
export function candidates(roots: string[]): Candidate[] {
  const found: Candidate[] = []
  for (const root of roots)
    for (const repo of findRepos(root, 3)) {
      const slug = githubSlug(repo)
      if (!slug) continue // no GitHub remote, no tickets: out of scope
      found.push({
        name: basename(repo),
        path: repo,
        slug,
        branch: git(repo, 'rev-parse', '--abbrev-ref', 'HEAD') ?? '—',
      })
    }
  return found.sort((a, b) => a.name.localeCompare(b.name))
}

export const DEFAULT_ROOT = join(homedir(), 'Sites')
