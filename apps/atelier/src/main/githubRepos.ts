import { execFile, spawn, type ChildProcess } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { cloneDestination, homeRoot, cloneFailure, clonePercent, cloneStep, mergeRepoLists, originOf, parseRepoList, redact, REPO_FIELDS, slugOfRemote, type CloneProgress, type CloneResult, type GithubList, type GithubRepo } from '../shared/githubRepos.js'

/**
 * Importing from GitHub (Theo, 2026-11-18): the person's repos and their organisations', read with `gh` (read only),
 * and the clone of the one chosen, `gh repo clone` in the background, its progress said as it runs. Never a token in
 * what comes back: `gh` keeps it, and what it writes is blanked before the window sees it.
 */


/** Runs `gh` read-only; a failure is data, never an exception. */
function gh(args: string[], ms = 20_000): Promise<{ ok: boolean; out: string; missing: boolean }> {
  return new Promise((resolve) => {
    execFile('gh', args, { timeout: ms, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024, env: { ...process.env, GH_PROMPT_DISABLED: '1' } }, (e, stdout) =>
      resolve({ ok: !e, out: stdout ?? '', missing: (e as NodeJS.ErrnoException | null)?.code === 'ENOENT' }),
    )
  })
}

/** How many owners are read at once: enough to be quick, few enough to spare the API. */
const AT_ONCE = 4
/** The most repos read for one owner. */
const PER_OWNER = '300'
/** A list read is kept this long: going back and forth between Mac and GitHub reads it once. */
const KEEP_MS = 5 * 60_000
let kept: { at: number; list: GithubList<GithubRepo> } | null = null

/** The person's repos and their organisations', the last pushed first. */
export async function githubRepos(fresh = false): Promise<GithubList<GithubRepo>> {
  if (!fresh && kept && Date.now() - kept.at < KEEP_MS) return kept.list
  const none = { login: '', owners: [] as string[], repos: [] as GithubRepo[] }
  const user = await gh(['api', 'user', '--jq', '.login'], 10_000)
  if (user.missing) return { state: 'noGh', ...none }
  if (!user.ok || !user.out.trim()) return { state: 'signedOut', ...none }
  const login = user.out.trim()
  const orgs = await gh(['api', 'user/orgs', '--paginate', '--jq', '.[].login'], 15_000)
  const owners = [login, ...orgs.out.split('\n').map((s) => s.trim()).filter(Boolean)]
  const lists: GithubRepo[][] = []
  let failed = 0
  for (let i = 0; i < owners.length; i += AT_ONCE) {
    const got = await Promise.all(owners.slice(i, i + AT_ONCE).map((o) => gh(['repo', 'list', o, '--limit', PER_OWNER, '--json', REPO_FIELDS])))
    for (const r of got) r.ok ? lists.push(parseRepoList(r.out)) : failed++
  }
  if (failed === owners.length) return { state: 'failed', ...none, login }
  const list: GithubList<GithubRepo> = { state: 'ok', login, owners, repos: mergeRepoLists(lists) }
  kept = { at: Date.now(), list }
  return list
}

/** A local repo's GitHub `owner/name` (lowercased), read from its `.git/config`; null for none. */
export function remoteSlug(repo: string): string | null {
  try {
    const url = originOf(readFileSync(join(repo, '.git', 'config'), 'utf8'))
    return url ? slugOfRemote(url) : null
  } catch {
    return null
  }
}

/** Where a folder stands for a project to go in it: nothing there yet, an empty folder, or taken. */
export type PlaceState = 'free' | 'empty' | 'taken'
export function placeState(path: string): PlaceState {
  if (!path.startsWith('/')) return 'taken'
  if (!existsSync(path)) return 'free'
  try {
    if (!statSync(path).isDirectory()) return 'taken'
    return readdirSync(path).filter((n) => n !== '.DS_Store').length === 0 ? 'empty' : 'taken'
  } catch {
    return 'taken'
  }
}

/** A clone's default destination for `owner/name`, under the folders Jarvis looks in. */
export function defaultDestination(roots: string[], login: string, slug: string): string {
  const [owner, name] = slug.split('/')
  const home = homedir()
  let existing: string[] = []
  try {
    existing = readdirSync(homeRoot(roots, home), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name)
  } catch {
    /* no root yet: the owner's folder in lower case */
  }
  return cloneDestination({ roots, home, login, owner, name, existing })
}


let running: { child: ChildProcess; cancelled: boolean } | null = null

/**
 * Clones `slug` into `dest` with `gh repo clone` (its own auth, never a token on a command line), telling `progress`
 * as git does. Never into a folder that isn't empty; on a failure, what it made is taken away again.
 */
export function cloneRepo(slug: string, dest: string, progress: (p: CloneProgress) => void): Promise<CloneResult> {
  const state = placeState(dest)
  if (state === 'taken') return Promise.resolve({ ok: false, failure: 'exists', detail: '' })
  if (running) return Promise.resolve({ ok: false, failure: 'other', detail: '' })
  try {
    mkdirSync(dirname(dest), { recursive: true })
  } catch (e) {
    return Promise.resolve({ ok: false, failure: 'other', detail: redact(String((e as Error).message)).slice(0, 160) })
  }
  return new Promise((resolve) => {
    const child = spawn('gh', ['repo', 'clone', slug, dest, '--', '--progress'], { env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GH_PROMPT_DISABLED: '1' }, stdio: ['ignore', 'ignore', 'pipe'], detached: true })
    const run = { child, cancelled: false }
    running = run
    let err = ''
    child.stderr?.setEncoding('utf8')
    child.stderr?.on('data', (chunk: string) => {
      err = (err + chunk).slice(-8000)
      // git rewrites its line with \r as it goes: the last one of each chunk says where it stands.
      for (const line of chunk.split(/[\r\n]+/).reverse()) {
        const step = cloneStep(line)
        if (step) {
          progress({ slug, phase: step.phase, percent: clonePercent(step) })
          break
        }
      }
    })
    const undo = (): void => {
      try {
        if (state === 'free') rmSync(dest, { recursive: true, force: true })
        else for (const n of readdirSync(dest)) rmSync(join(dest, n), { recursive: true, force: true })
      } catch {
        /* nothing made, nothing to take away */
      }
    }
    child.on('error', (e) => {
      running = null
      resolve({ ok: false, failure: 'other', detail: redact(e.message).slice(0, 160) })
    })
    child.on('close', (code) => {
      running = null
      if (run.cancelled) return undo(), resolve({ ok: false, failure: 'cancelled', detail: '' })
      if (code === 0) return resolve({ ok: true, path: dest })
      undo()
      const detail = redact(err).split('\n').map((l) => l.trim()).filter((l) => l && !cloneStep(l)).pop() ?? ''
      resolve({ ok: false, failure: cloneFailure(err), detail: detail.slice(0, 200) })
    })
  })
}

/** Stops the clone under way, if any: what it made is taken away. */
export function cancelClone(): void {
  if (!running) return
  running.cancelled = true
  // gh runs git under it: the whole group goes.
  try {
    if (running.child.pid) process.kill(-running.child.pid, 'SIGTERM')
  } catch {
    running.child.kill('SIGTERM')
  }
}
