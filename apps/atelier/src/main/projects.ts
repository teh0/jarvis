import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs'
import { join, basename, relative, isAbsolute } from 'node:path'
import { homedir } from 'node:os'
import { execFileSync } from 'node:child_process'
import { skillInstalled } from './skills.js'
import { skillOf, type Stack } from '../shared/stacks.js'
import type { Scope, ScopeKind, Project, GitState, Candidate, PickedFolder, FolderNode } from '../shared/types.js'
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
 * Folders never worth descending into: dependencies, build output, caches.
 * They can hold thousands of folders, and what is inside is not ours (the
 * `vendor/swagger-ui` of a Laravel repo is not a scope).
 */
export const SKIPPED = new Set([
  'node_modules',
  'bower_components',
  'vendor',
  'Pods',
  'build',
  'out',
  'dist',
  'coverage',
  'venv',
  '__pycache__',
  'DerivedData',
  'target',
])

/** Hidden folders (.git, .next, .venv…) are skipped too. */
const skipped = (name: string): boolean => name.startsWith('.') || SKIPPED.has(name)

type Hit = { stack: Stack; evidence: string }
type Found = { hits: Hit[]; kind: ScopeKind; kindEvidence: string | null }

const inPackageJson = (dependency: string): string => t('mainProjects.inPackageJson', { dependency })

/**
 * The JS frameworks, in test order: a package can carry several (pol's docs
 * site has next and express; an Expo app has react-native), the first wins.
 */
const JS_FRAMEWORKS: [string, Stack][] = [
  ['next', 'Next.js'],
  ['nuxt', 'Nuxt'],
  ['expo', 'Expo'],
  ['react-native', 'React Native'],
  ['@nestjs/core', 'NestJS'],
  ['@adonisjs/core', 'AdonisJS'],
]
/** A bare server: better than "TypeScript", but only when nothing else is found. */
const JS_SERVERS = ['express', 'fastify', 'hono']

/** Top-level folders that hold tooling, not product: shown, unchecked. */
const TOOL_DIRS = new Set(['erd', 'labs', 'scripts', 'docs', 'tools', 'playground'])
/** Folders that hold examples, at any depth: shown, unchecked. */
const EXAMPLE_DIRS = new Set(['examples', 'example', 'samples'])
/**
 * The platform folders of a Flutter or React Native app: its native shell,
 * not scopes of their own (a Flutter app's macos/ holds an .xcodeproj).
 */
const PLATFORM_DIRS = new Set(['ios', 'android', 'macos', 'windows', 'linux'])
/** Folders whose packages are libraries: a ticket touches them in passing. */
const LIBRARY_DIRS = new Set(['packages', 'libs', 'sdk'])

/** The first entry of a folder, in name order, that passes the test. */
function firstEntry(dir: string, test: (name: string) => boolean): string | null {
  try {
    return readdirSync(dir).sort().find(test) ?? null
  } catch {
    return null
  }
}

type Stacks = {
  hits: Hit[]
  pkg: Record<string, unknown> | null
  /** for a Flutter project: does it have an entry point? null otherwise */
  flutterApp: boolean | null
}

/**
 * Recognizes a folder's stacks from what it contains. A folder can carry
 * several (Supabase and Firebase side by side). We guess nothing: each stack
 * names the file that produced it.
 */
function stacksOf(dir: string): Stacks {
  // A Flutter project is one stack: its firebase.json is the FlutterFire
  // configuration, not a backend.
  if (existsSync(join(dir, 'pubspec.yaml')))
    return {
      hits: [{ stack: 'Flutter', evidence: 'pubspec.yaml' }],
      pkg: null,
      flutterApp: existsSync(join(dir, 'lib', 'main.dart')),
    }

  const hits: Hit[] = []
  const pkgPath = join(dir, 'package.json')
  const pkg = existsSync(pkgPath) ? readJson(pkgPath) : null
  const deps = {
    ...((pkg?.dependencies as object) ?? {}),
    ...((pkg?.devDependencies as object) ?? {}),
    ...((pkg?.peerDependencies as object) ?? {}),
  } as Record<string, string>
  const framework = JS_FRAMEWORKS.find(([dep]) => dep in deps)
  if (framework) hits.push({ stack: framework[1], evidence: inPackageJson(framework[0]) })

  // A Supabase project is recognized by its configuration, or failing that by
  // its Edge Functions — the folder IS the project, it doesn't contain one.
  const supabase =
    basename(dir) === 'supabase'
      ? (
          [
            ['config.toml', 'config.toml'],
            ['supabase/config.toml', 'supabase/config.toml'],
            ['functions', 'functions/ (Edge Functions)'],
          ] as const
        ).find(([path]) => existsSync(join(dir, path)))?.[1]
      : existsSync(join(dir, 'supabase', 'config.toml'))
        ? 'supabase/config.toml'
        : undefined
  if (supabase) hits.push({ stack: 'Supabase', evidence: supabase })
  if (existsSync(join(dir, 'firebase.json'))) hits.push({ stack: 'Firebase', evidence: 'firebase.json' })

  if (existsSync(join(dir, 'composer.json')) && existsSync(join(dir, 'artisan')))
    hits.push({ stack: 'Laravel', evidence: 'artisan' })
  const python = ['pyproject.toml', 'requirements.txt', 'setup.py'].find((f) => existsSync(join(dir, f)))
  if (python) hits.push({ stack: 'Python', evidence: python })

  // Native projects, unless a JS framework already owns the folder (a React
  // Native library ships a podspec: it is still React Native).
  if (!framework) {
    const gradle = ['settings.gradle.kts', 'settings.gradle', 'build.gradle.kts', 'build.gradle'].find((f) =>
      existsSync(join(dir, f)),
    )
    if (gradle) hits.push({ stack: 'Android', evidence: gradle })
    const apple = existsSync(join(dir, 'Package.swift'))
      ? 'Package.swift'
      : firstEntry(dir, (f) => /\.(xcodeproj|xcworkspace|podspec)$/.test(f))
    if (apple) hits.push({ stack: 'iOS', evidence: apple })
  }

  const terraform = existsSync(join(dir, 'main.tf')) ? 'main.tf' : firstEntry(dir, (f) => f.endsWith('.tf'))
  if (terraform) hits.push({ stack: 'Terraform', evidence: terraform })
  if (['k8s', 'kubernetes'].includes(basename(dir)))
    hits.push({ stack: 'Kubernetes', evidence: `${basename(dir)}/` })

  // The fallbacks, only when nothing more precise was found.
  if (hits.length === 0 && pkg) {
    const server = JS_SERVERS.find((dep) => dep in deps)
    hits.push(
      server ? { stack: 'Node.js', evidence: inPackageJson(server) } : { stack: 'TypeScript', evidence: 'package.json' },
    )
  }
  return { hits, pkg, flutterApp: null }
}

/**
 * Recognizes a scope: its stacks, then what it is for. `path` is relative to
 * the repo ('' for the root): where a folder lives says as much as what it
 * holds. Each kind other than app names what produced it.
 */
function detect(dir: string, path: string): Found | null {
  const { hits, pkg, flutterApp } = stacksOf(dir)
  if (hits.length === 0) return null
  const segments = path.split('/').filter(Boolean)
  const under = (folder: string): string => t('mainProjects.underFolder', { folder: `${folder}/` })

  const example = segments.find((s) => EXAMPLE_DIRS.has(s))
  if (example) return { hits, kind: 'example', kindEvidence: under(example) }
  if (segments.length > 0 && TOOL_DIRS.has(segments[0]))
    return { hits, kind: 'tool', kindEvidence: under(segments[0]) }
  // A Dart library has no entry point: the most precise evidence there is.
  if (flutterApp !== null)
    return flutterApp
      ? { hits, kind: 'app', kindEvidence: null }
      : { hits, kind: 'library', kindEvidence: t('mainProjects.noMainDart') }
  const shelf = segments.slice(0, -1).find((s) => LIBRARY_DIRS.has(s))
  if (shelf) return { hits, kind: 'library', kindEvidence: under(shelf) }
  // A package with an entry point and nothing to run is a library.
  if (pkg) {
    const entry = ['main', 'exports', 'types'].find((f) => f in pkg)
    const scripts = (pkg.scripts as Record<string, string> | undefined) ?? {}
    if (entry && !('dev' in scripts) && !('start' in scripts))
      return { hits, kind: 'library', kindEvidence: t('mainProjects.libraryEntry', { field: entry }) }
  }
  return { hits, kind: 'app', kindEvidence: null }
}

/**
 * Looks for scopes: the root AND its subfolders.
 *
 * We always explore, even when the root matches: a pnpm monorepo often carries
 * a tooling package.json (turbo, typescript) that would hide the real apps. If
 * subfolders are found, the root is kept only if it's something more than a
 * plain assembly.
 */
const toScope = (path: string, f: Found): Scope => ({
  path,
  stacks: f.hits.map((h) => {
    const skill = skillOf(h.stack)
    return { ...h, skill, skillInstalled: skill !== '—' && skillInstalled(skill) }
  }),
  kind: f.kind,
  kindEvidence: f.kindEvidence,
})

export function scopes(repo: string): Scope[] {

  const nested: Scope[] = []
  const explore = (relative: string, depth: number): void => {
    if (depth === 0) return
    let entries: string[]
    try {
      entries = readdirSync(join(repo, relative)).sort()
    } catch {
      return
    }
    for (const e of entries) {
      if (skipped(e) || PLATFORM_DIRS.has(e)) continue
      const path = relative === '' ? e : `${relative}/${e}`
      try {
        if (!statSync(join(repo, path)).isDirectory()) continue
      } catch {
        continue
      }
      // A folder with its own .git is another repo, not a scope of this one.
      if (existsSync(join(repo, path, '.git'))) continue
      const r = detect(join(repo, path), path)
      if (r) nested.push(toScope(`${path}/`, r))
      else explore(path, depth - 1)
    }
  }
  explore('', 3)

  const found = detect(repo, '')
  // A root stack proven by a file inside a nested scope (supabase/config.toml
  // when supabase/ is a scope) is that scope's, not the root's.
  const hits = found?.hits.filter((h) => !nested.some((n) => h.evidence.startsWith(n.path))) ?? []
  const root = found && hits.length > 0 ? { ...found, hits } : null
  // A root that's only tooling isn't worth a scope: what counts is below it.
  const plain = root?.hits.every((h) => h.stack === 'TypeScript')
  const keepRoot = root && (nested.length === 0 || !plain)
  return keepRoot ? [toScope('.', root), ...nested] : nested
}

function gitState(repo: string): GitState {
  const branch = git(repo, 'rev-parse', '--abbrev-ref', 'HEAD') ?? '—'
  const dirty = (git(repo, 'status', '--porcelain') ?? '').split('\n').filter(Boolean).length
  const counts = git(repo, 'rev-list', '--left-right', '--count', `${branch}...@{u}`)
  const [ahead, behind] = counts ? counts.split(/\s+/).map(Number) : [0, 0]
  return { branch, dirty, ahead: ahead || 0, behind: behind || 0 }
}

export function githubSlug(repo: string): string | null {
  const url = git(repo, 'remote', 'get-url', 'origin')
  if (!url) return null
  const m = url.match(/github\.com[:/](.+?)(?:\.git)?$/)
  return m ? m[1] : null
}

/** How deep the repo search goes: ~/Sites/les-ignobles/clients/<client>/<repo> is four levels. */
export const REPO_DEPTH = 5

/**
 * The git repos under a root. A repo can hold another repo (its own `.git`,
 * its own GitHub remote): it is listed as a repo of its own.
 */
export function findRepos(root: string, depth = REPO_DEPTH, found: string[] = []): string[] {
  if (depth < 0 || !existsSync(root)) return found
  let entries: string[]
  try {
    entries = readdirSync(root)
  } catch {
    return found
  }
  if (entries.includes('.git')) found.push(root)
  for (const e of entries) {
    if (skipped(e)) continue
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
  const f = detect(join(repo, path), path) ?? {
    hits: [{ stack: '—' as Stack, evidence: t('setup.found.addedByHand') }],
    kind: 'app' as const,
    kindEvidence: null,
  }
  return toScope(path, f)
}

/**
 * The project's folders, `depth` levels down, the same ones the detection walks
 * (dependencies, build output and hidden folders left out), sorted by name.
 * « Ce qu'on a trouvé » shows them as a tree, so a missed sub-project can be seen.
 */
export function folderTree(repo: string, depth = 4, relative = ''): FolderNode[] {
  if (depth === 0) return []
  let entries: string[]
  try {
    entries = readdirSync(join(repo, relative))
  } catch {
    return []
  }
  return entries
    .filter((e) => !skipped(e))
    .filter((e) => {
      try {
        return statSync(join(repo, relative, e)).isDirectory()
      } catch {
        return false
      }
    })
    .sort((a, b) => a.localeCompare(b))
    .map((e) => {
      const path = `${relative}${e}/`
      return { path, name: e, children: folderTree(repo, depth - 1, path) }
    })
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
    for (const repo of findRepos(root)) {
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
