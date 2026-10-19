import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { readdirSync, existsSync, mkdirSync, statSync, readFileSync, lstatSync, rmSync, symlinkSync, renameSync, realpathSync } from 'node:fs'
import { join, dirname } from 'node:path'
import type { Commit, BranchDiff, ChangedFile, DiffRange } from '../shared/types.js'
import { t } from '../shared/i18n/index.js'
import { foundationOf } from './foundation.js'

export type { BranchDiff }

const run = promisify(execFile)

/**
 * A repo's state, read on demand.
 *
 * Everything goes through the `git` command, never through a library: it's the
 * same truth the agent sees in its terminal, and it can't diverge. We read, we
 * never write — this screen is for checking what the agent claims, not for
 * committing in its place.
 */
export type Change = {
  path: string
  /** the two-letter code from `git status --porcelain`: "M", "A", "??"… */
  code: string
  added: number
  removed: number
}

export type RepoState = {
  branch: string
  ahead: number
  behind: number
  upstream: string | null
  changes: Change[]
}

const git = async (cwd: string, args: string[]): Promise<string> => {
  const { stdout } = await run('git', args, { cwd, maxBuffer: 8 * 1024 * 1024 })
  return stdout
}

/**
 * Some files committed alone, whatever else is staged: a remark corrected from the project page.
 * False when there is nothing to commit, or no repo.
 */
export async function commitOnly(cwd: string, paths: string[], message: string): Promise<boolean> {
  try {
    await git(cwd, ['add', '-A', '--', ...paths])
    await git(cwd, ['commit', '-m', message, '--only', '--', ...paths])
    return true
  } catch {
    return false
  }
}

export async function state(cwd: string): Promise<RepoState | null> {
  try {
    const branch = (await git(cwd, ['rev-parse', '--abbrev-ref', 'HEAD'])).trim()

    let upstream: string | null = null
    let ahead = 0
    let behind = 0
    try {
      upstream = (
        await git(cwd, ['rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{u}'])
      ).trim()
      const counts = (await git(cwd, ['rev-list', '--left-right', '--count', '@{u}...HEAD'])).trim()
      const [b, a] = counts.split(/\s+/).map(Number)
      behind = b || 0
      ahead = a || 0
    } catch {
      // no remote branch: not an error, it's a new branch
    }

    // Lines added and removed, for what is tracked. An untracked file has no
    // diff: it counts zero, and its code already says so.
    const lineCounts = new Map<string, { added: number; removed: number }>()
    for (const l of (await git(cwd, ['diff', '--numstat', 'HEAD'])).split('\n')) {
      const [a, r, p] = l.split('\t')
      if (!p) continue
      lineCounts.set(p, { added: Number(a) || 0, removed: Number(r) || 0 })
    }

    const changes: Change[] = []
    for (const l of (await git(cwd, ['status', '--porcelain'])).split('\n')) {
      if (l.trim() === '') continue
      const code = l.slice(0, 2).trim()
      const path = l.slice(3).trim()
      const n = lineCounts.get(path) ?? { added: 0, removed: 0 }
      changes.push({ path, code, ...n })
    }

    return { branch, ahead, behind, upstream, changes }
  } catch {
    // not a repo, or git missing: the screen will say so, it won't crash
    return null
  }
}

/** What a ticket's branch brings compared to its base: its PR numbers. */
export type BranchStats = {
  base: string
  commits: number
  additions: number
  deletions: number
  /** the branch's first own commit, to date the work */
  firstCommitAt: string | null
  lastCommitAt: string | null
}

/**
 * A branch's numbers, like a GitHub PR header: commits and `+N −M` since the
 * starting point (the remote base if it exists, otherwise the local one). The
 * diff also counts what isn't committed yet: it's the ticket's work, committed
 * or not.
 */
export async function branchStats(cwd: string): Promise<BranchStats | null> {
  try {
    const { base, mergeBase } = await findMergeBase(cwd)
    const commits = Number((await git(cwd, ['rev-list', '--count', `${mergeBase}..HEAD`])).trim()) || 0
    let additions = 0
    let deletions = 0
    for (const f of parseNumstat(await git(cwd, ['diff', '--numstat', '--no-renames', mergeBase]))) {
      additions += f.additions
      deletions += f.deletions
    }
    const dates = commits > 0 ? (await git(cwd, ['log', '--format=%cI', `${mergeBase}..HEAD`])).trim().split('\n') : []
    return {
      base,
      commits,
      additions,
      deletions,
      firstCommitAt: dates.at(-1) ?? null,
      lastCommitAt: dates[0] ?? null,
    }
  } catch {
    return null
  }
}

/**
 * The project's own folder, as an IDE's « Local Changes » (Theo, 2026-10-19: « les fichiers modifiés
 * localement », not what is already committed): counted from HEAD, so only what isn't committed.
 */
async function findLocalBase(cwd: string): Promise<{ base: string; mergeBase: string }> {
  return { base: 'HEAD', mergeBase: (await git(cwd, ['rev-parse', 'HEAD'])).trim() }
}

/**
 * Where the branch starts from: the remote base if it exists, otherwise the
 * local one, and their common ancestor with HEAD. Same point as a PR's.
 */
async function findMergeBase(cwd: string): Promise<{ base: string; mergeBase: string }> {
  // Not `defaultBranch` alone: without a remote it answers with the current branch, the very one we
  // measure (a new project's setup branch then showed nothing to apply).
  const name = (await baseRef(cwd).catch(() => '')).replace(/^origin\//, '') || (await defaultBranch(cwd))
  let base = name
  for (const candidate of [`origin/${name}`, name]) {
    try {
      await git(cwd, ['rev-parse', '--verify', '--quiet', candidate])
      base = candidate
      break
    } catch {
      /* the next one */
    }
  }
  const mergeBase = (await git(cwd, ['merge-base', base, 'HEAD'])).trim()
  return { base: name, mergeBase }
}

/** The lines of `git diff --numstat`: a binary counts "-", so zero. */
export function parseNumstat(raw: string): { path: string; additions: number; deletions: number }[] {
  const out: { path: string; additions: number; deletions: number }[] = []
  for (const l of raw.split('\n')) {
    const [a, r, ...rest] = l.split('\t')
    const path = rest.join('\t')
    if (!path) continue
    out.push({ path, additions: Number(a) || 0, deletions: Number(r) || 0 })
  }
  return out
}

/** Combines `--numstat` and `--name-status`: one gives the numbers, the other the kind. */
export function mergeNumstat(numstat: string, nameStatus: string): ChangedFile[] {
  const statuses = new Map<string, ChangedFile['status']>()
  for (const l of nameStatus.split('\n')) {
    const [s, ...rest] = l.split('\t')
    const path = rest.join('\t')
    if (!path) continue
    statuses.set(path, s.startsWith('A') ? 'A' : s.startsWith('D') ? 'D' : 'M')
  }
  return parseNumstat(numstat).map((f) => ({ ...f, status: statuses.get(f.path) ?? 'M' }))
}

/** The lines of an untracked file: all additions. A large file isn't counted. */
function countLines(path: string): number {
  try {
    if (statSync(path).size > 2_000_000) return 0
    const t = readFileSync(path, 'utf8')
    if (t === '') return 0
    return t.split('\n').length - (t.endsWith('\n') ? 1 : 0)
  } catch {
    return 0
  }
}

/**
 * A ticket branch's diff, "Files changed" style: the commits since the base,
 * the files they touch, and separately what's lying around uncommitted. Read
 * through `git`, like the rest: the agent's truth.
 */
export async function branchDiff(cwd: string, range?: DiffRange, local = false): Promise<BranchDiff | null> {
  try {
    const { base, mergeBase } = range ? { base: range.from, mergeBase: range.from } : local ? await findLocalBase(cwd) : await findMergeBase(cwd)
    const head = range?.to ?? 'HEAD'
    const log = (await git(cwd, ['log', '--format=%H%x09%h%x09%cI%x09%s', `${mergeBase}..${head}`])).trim()
    const commits: Commit[] = log
      ? log.split('\n').map((l) => {
          const [hash, short, date, ...subject] = l.split('\t')
          return { hash, short, date, subject: subject.join('\t') }
        })
      : []
    const files = mergeNumstat(
      await git(cwd, ['diff', '--numstat', '--no-renames', mergeBase, head]),
      await git(cwd, ['diff', '--name-status', '--no-renames', mergeBase, head]),
    )
    // Two commits compared: nothing lying around concerns them.
    if (range) return { base, commits, files, uncommitted: [] }
    const uncommitted = mergeNumstat(
      await git(cwd, ['diff', '--numstat', '--no-renames', 'HEAD']),
      await git(cwd, ['diff', '--name-status', '--no-renames', 'HEAD']),
    )
    for (const path of (await git(cwd, ['ls-files', '--others', '--exclude-standard']))
      .split('\n')
      .filter(Boolean)) {
      uncommitted.push({ path, status: '?', additions: countLines(join(cwd, path)), deletions: 0 })
    }
    return { base, commits, files, uncommitted }
  } catch {
    return null
  }
}

/** Past this, a file's diff is cut: we don't reread 10,000 lines here. */
const MAX_DIFF_LINES = 1500

/**
 * A file's diff, read on demand when it's expanded. `against` is "branche"
 * (base → HEAD) or "travail" (HEAD → disk). An untracked file is compared to
 * /dev/null; git then exits with code 1, which isn't an error.
 */
export async function fileDiff(
  cwd: string,
  path: string,
  against: 'branche' | 'travail',
  range?: DiffRange,
  whole = false,
  /** the project's folder: « branche » counted from HEAD — only what isn't committed */
  local = false,
): Promise<{ text: string; truncated: boolean }> {
  let text = ''
  // The whole file around its changes, as an editor shows it, rather than three lines of context.
  const context = whole ? ['--unified=100000'] : []
  try {
    if (range) text = await git(cwd, ['diff', '--no-renames', ...context, range.from, range.to, '--', path])
    else if (against === 'branche') {
      const { mergeBase } = local ? await findLocalBase(cwd) : await findMergeBase(cwd)
      text = await git(cwd, ['diff', '--no-renames', ...context, mergeBase, 'HEAD', '--', path])
    } else {
      text = await git(cwd, ['diff', '--no-renames', ...context, 'HEAD', '--', path])
      if (text.trim() === '') text = await git(cwd, ['diff', '--no-index', '--', '/dev/null', path])
    }
  } catch (e) {
    text = (e as { stdout?: string }).stdout ?? ''
  }
  const lines = text.split('\n')
  // git's header (diff --git, index, ---, +++) says nothing more than the file's row.
  const start = lines.findIndex((l) => l.startsWith('@@'))
  const body = start === -1 ? lines : lines.slice(start)
  if (start === -1 && /Binary files/.test(text)) return { text: t('repo.binaryFile'), truncated: false }
  const max = whole ? MAX_DIFF_LINES * 4 : MAX_DIFF_LINES
  return { text: body.slice(0, max).join('\n').trimEnd(), truncated: body.length > max }
}

export type Entry = { name: string; dir: boolean }

/** The contents of a repo folder, sorted folders first. */
export function tree(cwd: string, sub: string): Entry[] {
  try {
    return readdirSync(join(cwd, sub), { withFileTypes: true })
      .filter((e) => e.name !== '.git' && e.name !== 'node_modules')
      .map((e) => ({ name: e.name, dir: e.isDirectory() }))
      .sort((a, b) => (a.dir === b.dir ? a.name.localeCompare(b.name) : a.dir ? -1 : 1))
  } catch {
    return []
  }
}

// ── A ticket's worktree ─────────────────────────────────────────────────────
//
// One ticket = one branch = one worktree = one PR. The worktree is created on
// moving to the PLAN, not at implementation: the plan agent READS the repo, so
// it sees everything lying around on the current branch. Unrelated work in
// progress on `main` ended up in its analysis.
//
// The folder lives outside the repo, in the atelier's data: a worktree inside
// the repo would show up in everyone's searches, builds and .gitignore.

/**
 * The subjects of the base's latest commits, most recent first: enough to read
 * the repo's convention for a PR title. The remote base first, since it's the
 * one receiving the PR.
 */
export async function baseSubjects(cwd: string, n = 30): Promise<string[]> {
  const name = await defaultBranch(cwd)
  for (const ref of [`origin/${name}`, name]) {
    try {
      const out = await git(cwd, ['log', '-n', String(n), '--no-merges', '--format=%s', ref])
      return out.split('\n').filter((l) => l.trim() !== '')
    } catch {
      /* the next one */
    }
  }
  return []
}

/**
 * The branch the foundation names (`base:` in .jarvis/jarvis.yaml), when it exists here: a project whose
 * work goes to `dev` while GitHub's default is `main` (appwin, Theo 2026-10-19). '' otherwise.
 */
async function foundationBase(cwd: string): Promise<{ name: string; ref: string } | null> {
  const name = foundationOf(cwd).foundation?.base ?? ''
  if (!name) return null
  for (const ref of [`origin/${name}`, name]) {
    const ok = await git(cwd, ['rev-parse', '--verify', '--quiet', ref]).then(() => true).catch(() => false)
    if (ok) return { name, ref }
  }
  return null
}

/** The branch tickets start from and their PRs target: the foundation's base, else the repo's default. */
export async function defaultBranch(cwd: string): Promise<string> {
  const named = await foundationBase(cwd)
  if (named) return named.name
  for (const args of [
    ['symbolic-ref', '--short', 'refs/remotes/origin/HEAD'],
    ['rev-parse', '--abbrev-ref', 'HEAD'],
  ]) {
    try {
      const out = (await git(cwd, args)).trim()
      if (out) return out.replace(/^origin\//, '')
    } catch {
      /* try the next one */
    }
  }
  return 'main'
}

/** A readable branch name, taken from the ticket's title. */
export function branchName(type: string, title: string, id: string): string {
  const base = title
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
    .replace(/-+$/g, '')
  // The ticket's id ends the name: two tickets with similar titles don't fight
  // over the same branch, and we can trace the PR back to the ticket.
  return `${type === 'bug' ? 'fix' : 'feat'}/${base || 'ticket'}-${id}`
}

export type Worktree = { path: string; branch: string }

/**
 * Creates a ticket's worktree, or returns the one that already exists.
 *
 * The branch starts from the UP-TO-DATE default branch if a remote exists, not
 * from wherever the repo happens to be right now: a ticket must not inherit
 * someone else's work in progress.
 */
export async function worktree(cwd: string, path: string, branch: string): Promise<Worktree> {
  try {
    // Already there: return it as is, recreate nothing.
    const list = await git(cwd, ['worktree', 'list', '--porcelain'])
    if (list.includes(`worktree ${path}\n`)) return { path, branch }
  } catch {
    /* no worktree at all yet */
  }

  const base = await defaultBranch(cwd)
  let startPoint = base
  try {
    await git(cwd, ['fetch', '--quiet', 'origin', base])
    startPoint = `origin/${base}`
  } catch {
    // No remote, or no network: we start from local, and say so.
  }

  try {
    await git(cwd, ['worktree', 'add', '-b', branch, path, startPoint])
  } catch (e) {
    // The branch already exists: attach to it instead of failing.
    const msg = e instanceof Error ? e.message : String(e)
    if (!/already exists/i.test(msg)) throw e
    await git(cwd, ['worktree', 'add', path, branch])
  }
  return { path, branch }
}

/**
 * A release's worktree: a copy of the repo on the UP-TO-DATE main branch,
 * DETACHED. The project's folder is often already on main, and git refuses the
 * same branch in two worktrees. The release session makes its own branch here,
 * `release/<date>`, and reaches main only through the release PR the person
 * merges (skills/release).
 */
export async function releaseWorktree(cwd: string, path: string): Promise<string> {
  const base = await defaultBranch(cwd)
  let startPoint = base
  try {
    await git(cwd, ['fetch', '--quiet', 'origin', base])
    startPoint = `origin/${base}`
  } catch {
    // No remote, or no network: we start from local.
  }
  await git(cwd, ['worktree', 'add', '--detach', path, startPoint])
  return path
}

/** Removes a ticket's worktree. The branch stays. */
/**
 * What a worktree carries that isn't committed.
 *
 * We ask BEFORE offering a deletion: "3 modified files" says what you'll lose,
 * "do you want to delete?" says nothing.
 */
export async function dirtyFiles(
  path: string,
): Promise<{ count: number; files: string[] }> {
  try {
    const raw = await git(path, ['status', '--porcelain'])
    const l = raw.split('\n').filter((x) => x.trim() !== '')
    return { count: l.length, files: l.slice(0, 6).map((x) => x.slice(3)) }
  } catch {
    return { count: 0, files: [] }
  }
}

/**
 * What a ticket's branch carries, and whether it's the only one carrying it.
 *
 * The test isn't "how many commits since main" — a stale local `main` reports
 * dozens that already exist elsewhere. We ask git WHICH OTHER BRANCHES contain
 * its tip: if there's one, this branch carries nothing unique and deleting it
 * loses nothing.
 */
export async function branchContainment(
  cwd: string,
  branch: string,
): Promise<{ unique: boolean; elsewhere: string[] }> {
  if (!branch) return { unique: false, elsewhere: [] }
  try {
    const raw = await git(cwd, ['branch', '-a', '--contains', branch])
    const others = raw
      .split('\n')
      .map((l) => l.replace(/^[*+ ]+/, '').trim())
      .filter((l) => l !== '' && l !== branch && !l.includes('HEAD ->'))
    return { unique: others.length === 0, elsewhere: others.slice(0, 3) }
  } catch {
    return { unique: false, elsewhere: [] }
  }
}

/** Rename a branch. The worktree follows: it points at the ref, not the name. */
export async function renameBranch(cwd: string, before: string, after: string): Promise<boolean> {
  if (!before || !after || before === after) return false
  try {
    await git(cwd, ['branch', '-m', before, after])
    return true
  } catch {
    return false
  }
}

/** Delete a branch. `-D` because the screen already said what it carries. */
export async function removeBranch(cwd: string, branch: string): Promise<void> {
  try {
    await git(cwd, ['branch', '-D', branch])
  } catch {
    /* already gone, or never created */
  }
}

/**
 * Remove a ticket's worktree.
 *
 * `force` is NOT the default: without it, git refuses to delete a folder that
 * carries uncommitted work, and that refusal is a safety net we only cut on
 * explicit order. The branch always survives — what was committed is never lost
 * by this.
 */
export async function removeWorktree(
  cwd: string,
  path: string,
  force = false,
): Promise<{ ok: boolean; reason: string }> {
  try {
    await git(cwd, ['worktree', 'remove', ...(force ? ['--force'] : []), path])
    return { ok: true, reason: '' }
  } catch (e) {
    const m = e instanceof Error ? e.message : String(e)
    // Already gone: not a failure, it's the intended result.
    if (/not a working tree|No such file|is not a valid/i.test(m)) return { ok: true, reason: '' }
    return { ok: false, reason: m }
  }
}

/**
 * Graft onto a fresh worktree what git doesn't give it.
 *
 * `git worktree add` only lays down TRACKED files. A real repo won't start
 * without precisely what's ignored: environment variables, and installed
 * dependencies. Without them, the agent inherits a folder that doesn't compile
 * and knows nothing about Supabase or Firebase.
 *
 * We read the list of ignored files from git itself — `--others --ignored
 * --directory` folds a whole folder into one entry — rather than guessing
 * paths: a monorepo has several `node_modules`, at depths we don't know in
 * advance.
 *
 * Dependencies are CLONED in the APFS sense (`cp -c`): blocks are shared with
 * the original, so 1.5 GB copies in five seconds and takes no space. A symlink
 * would be faster, but an install run in the worktree would then write into the
 * original repo.
 */
/**
 * What a worktree takes along, and it's VERY LITTLE: the environment variables, as links
 * (`linkEnvs`).
 *
 * It used to take the installed dependencies too — node_modules, Pods,
 * .dart_tool — and even build outputs. Measured on basta: 24,102 files for
 * `app/build` and 31,091 for `Pods`, i.e. ten seconds on creation and eight on
 * deletion, for folders a command regenerates. A ticket that would never be
 * implemented paid all that for nothing.
 *
 * What remains is what no command regenerates: a `.env` isn't recreated, you
 * ask someone for it. The rest is added by hand in the settings, per project,
 * for whoever really needs it.
 */
export type GraftResult = { files: number; dirs: number; errors: string[] }

/** The repo's own `.env` files, ignored by git, at any depth: what `linkEnvs` points to. */
async function envFilesOf(cwd: string): Promise<string[]> {
  const list = await git(cwd, ['ls-files', '--others', '--ignored', '--exclude-standard', '--directory'])
  return list
    .split('\n')
    .map((x) => x.trim())
    .filter((rel) => rel && !rel.endsWith('/') && (rel.split('/').pop() ?? '').startsWith('.env'))
}

/**
 * A worktree's `.env` files are LINKS to the repo's, not copies: environment variables describe
 * the real world (a key, the backend's address), not a branch — one changed anywhere is changed
 * for every ticket. Run at each session's start, it also links a `.env` added to the repo since,
 * and turns an older ticket's copy into a link when it's still identical; one that differs was
 * edited on purpose, and stays (`kept`).
 */
export async function linkEnvs(cwd: string, wt: string): Promise<{ linked: number; kept: string[]; errors: string[] }> {
  const out = { linked: 0, kept: [] as string[], errors: [] as string[] }
  let files: string[] = []
  try {
    files = await envFilesOf(cwd)
  } catch (e) {
    out.errors.push(e instanceof Error ? e.message : String(e))
    return out
  }
  for (const rel of files) {
    const from = join(cwd, rel)
    const to = join(wt, rel)
    try {
      const there = lstatSync(to, { throwIfNoEntry: false })
      if (there?.isSymbolicLink()) continue
      if (there) {
        if (!there.isFile() || !readFileSync(to).equals(readFileSync(from))) {
          out.kept.push(rel)
          continue
        }
        rmSync(to)
      }
      mkdirSync(dirname(to), { recursive: true })
      symlinkSync(from, to)
      out.linked += 1
    } catch (e) {
      out.errors.push(`${rel} : ${e instanceof Error ? e.message : String(e)}`)
    }
  }
  return out
}

/** What a ticket's folder gets from the project's own folder that git doesn't carry: its `.env` files. */
export async function graft(cwd: string, wt: string): Promise<GraftResult> {
  const env = await linkEnvs(cwd, wt)
  return { files: env.linked, dirs: 0, errors: env.errors }
}

/**
 * Undo what a command changed in tracked files, right after it ran in a fresh
 * worktree: an `install` that rewrites a lockfile must not leave it for a step
 * to commit (the guardrail « never commit a rewritten lockfile »). Untracked
 * files (dependencies, build output) stay.
 */
export async function restoreTracked(cwd: string): Promise<void> {
  await git(cwd, ['checkout', '--', '.'])
}

/** Where a branch started: the up-to-date default branch if there is a remote, the local one otherwise. */
async function baseRef(cwd: string): Promise<string> {
  const named = await foundationBase(cwd)
  if (named) return named.ref
  // Not `defaultBranch`: without a remote, it answers with the current branch,
  // the very one we measure.
  const remote = await git(cwd, ['symbolic-ref', '--short', 'refs/remotes/origin/HEAD']).catch(() => '')
  if (remote.trim()) return remote.trim()
  const current = (await git(cwd, ['rev-parse', '--abbrev-ref', 'HEAD']).catch(() => '')).trim()
  for (const b of ['main', 'master', 'develop']) {
    if (b === current) continue
    const ok = await git(cwd, ['rev-parse', '--verify', '--quiet', b]).then(() => true).catch(() => false)
    if (ok) return b
  }
  return 'HEAD'
}

/**
 * A file of the setup's worktree: committed on its branch since the base,
 * and whether it has changes not committed yet. Read by the setup screen.
 */
export async function fileProgress(cwd: string, file: string): Promise<{ committed: boolean; dirty: boolean }> {
  const base = await baseRef(cwd)
  const log = await git(cwd, ['log', '--format=%H', `${base}..HEAD`, '--', file]).catch(() => '')
  const status = await git(cwd, ['status', '--porcelain', '--', file]).catch(() => '')
  return { committed: log.trim() !== '', dirty: status.trim() !== '' }
}

/** Commits one file alone, whatever else is staged or drafted beside it. */
export async function commitFile(cwd: string, file: string, message: string): Promise<void> {
  await git(cwd, ['add', '--', file])
  await git(cwd, ['commit', '-q', '-m', message, '--', file])
}

/** How many commits the current branch has on top of its base. */
export async function commitsAhead(cwd: string): Promise<number> {
  const base = await baseRef(cwd)
  const n = await git(cwd, ['rev-list', '--count', `${base}..HEAD`]).catch(() => '0')
  return Number(n.trim()) || 0
}

/** The tracked files with changes right now (paths relative to the worktree). */
export async function changedTracked(cwd: string): Promise<string[]> {
  const out = await git(cwd, ['diff', '--name-only']).catch(() => '')
  return out.split('\n').filter(Boolean)
}

/**
 * Undo only what a command changed in tracked files: those changed after it
 * that weren't before. Drafts being written alongside are left alone.
 */
export async function restoreChangedSince(cwd: string, before: string[]): Promise<string[]> {
  const was = new Set(before)
  const now = (await changedTracked(cwd)).filter((f) => !was.has(f))
  if (now.length > 0) await git(cwd, ['checkout', '--', ...now])
  return now
}

/** Has the current branch, since its base, a commit whose subject contains this text? */
export async function hasCommitSince(cwd: string, text: string): Promise<boolean> {
  const base = await baseRef(cwd)
  const out = await git(cwd, ['log', '--format=%s', `${base}..HEAD`]).catch(() => '')
  return out.split('\n').some((s) => s.includes(text))
}

/**
 * The setup's worktree, ready for a new pass: one still holding unmerged work is
 * resumed as is; one whose work is all in the base is brought up to date; none
 * yet: created from the up-to-date base (a branch left fully merged is reused).
 */
export async function setupWorktree(cwd: string, path: string, branch: string): Promise<void> {
  const base = await baseRef(cwd).catch(() => 'HEAD')
  // A folder left by another repository (a project removed, then made again under the same name)
  // is not this one's: set aside, nothing deleted, and a fresh one made (Theo, 2026-10-16: a setup
  // started on last night's leftovers and offered to « repair git »).
  if (existsSync(path)) {
    // Compared by their real paths: git may list `/private/var/…` for `/var/…`.
    const real = (p: string): string => {
      try {
        return realpathSync(p)
      } catch {
        return p
      }
    }
    const listed = (await git(cwd, ['worktree', 'list', '--porcelain']).catch(() => ''))
      .split('\n')
      .filter((l) => l.startsWith('worktree '))
      .map((l) => real(l.slice('worktree '.length)))
    const ours = listed.includes(real(path))
    if (!ours) {
      const stamp = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '')
      renameSync(path, `${path}.ancien-${stamp}`)
      await git(cwd, ['worktree', 'prune']).catch(() => undefined)
    }
  }
  if (existsSync(path)) {
    const ahead = await commitsAhead(path)
    const dirty = (await git(path, ['status', '--porcelain']).catch(() => '')).trim() !== ''
    if (ahead === 0 && !dirty) await git(path, ['merge', '--ff-only', '--quiet', base]).catch(() => undefined)
    return
  }
  const merged = await git(cwd, ['rev-list', '--count', `${base}..${branch}`]).then((n) => n.trim() === '0').catch(() => false)
  if (merged) await git(cwd, ['branch', '-D', branch]).catch(() => undefined)
  await worktree(cwd, path, branch)
}

/**
 * What a release PR brings to main, as two commits of the project's folder: merged, main before
 * it → its merge commit (the tickets' commits come with it); still open, where it left main → its
 * head. Its commits are fetched first; the folder's files are not touched.
 */
export async function prRange(cwd: string, pr: number): Promise<DiffRange | null> {
  try {
    const { stdout } = await run('gh', ['pr', 'view', String(pr), '--json', 'mergeCommit,headRefOid,baseRefName'], { cwd })
    const v = JSON.parse(stdout) as { mergeCommit: { oid: string } | null; headRefOid: string; baseRefName: string }
    await git(cwd, ['fetch', '-q', 'origin', v.baseRefName, `pull/${pr}/head`])
    if (v.mergeCommit?.oid) return { from: `${v.mergeCommit.oid}^1`, to: v.mergeCommit.oid }
    const from = (await git(cwd, ['merge-base', `origin/${v.baseRefName}`, v.headRefOid])).trim()
    return { from, to: v.headRefOid }
  } catch {
    return null
  }
}

/** A release's PR found by its branch, for a release that never declared it: `release/<date>`, the latest one. */
export async function prOfBranch(cwd: string, branch: string): Promise<number | null> {
  try {
    const { stdout } = await run('gh', ['pr', 'list', '--state', 'all', '--head', branch, '--json', 'number', '--limit', '1'], { cwd })
    return (JSON.parse(stdout) as { number: number }[])[0]?.number ?? null
  } catch {
    return null
  }
}

/**
 * What applying a branch would send to main (the setup's, Theo 2026-10-15: « un historique de diff
 * et un bouton appliquer »): its commits, the top folders its files touch — what a push to main may
 * deploy — and whether work is left uncommitted.
 */
export async function applyPreview(path: string, target = ''): Promise<{ commits: number; folders: string[]; dirty: boolean; base: string; remote: boolean }> {
  const base = await targetRef(path, target)
  const commits = Number((await git(path, ['rev-list', '--count', `${base}..HEAD`]).catch(() => '0')).trim()) || 0
  const files = (await git(path, ['diff', '--name-only', `${base}...HEAD`]).catch(() => '')).split('\n').filter(Boolean)
  const folders = [...new Set(files.map((f) => (f.includes('/') ? `${f.split('/')[0]}/` : f)))].sort()
  const dirty = (await git(path, ['status', '--porcelain']).catch(() => '')).trim() !== ''
  const remote = (await git(path, ['remote']).catch(() => '')).trim() !== ''
  return { commits, folders, dirty, base: base.replace(/^origin\//, ''), remote }
}

/**
 * The owners a new repository can go to: the account signed in to `gh`, then its organisations.
 */
export async function githubOwners(): Promise<string[]> {
  const me = (await run('gh', ['api', 'user', '--jq', '.login']).then((r) => r.stdout.trim()).catch(() => ''))
  const orgs = (await run('gh', ['api', 'user/orgs', '--jq', '.[].login']).then((r) => r.stdout.split('\n').map((x) => x.trim()).filter(Boolean)).catch(() => []))
  return [me, ...orgs].filter(Boolean)
}

/**
 * A project with no remote, published on the person's click (Theo, 2026-10-17: « laisser Jarvis
 * push le projet sur GitHub »): the setup's branch merged into their main branch on their Mac,
 * then a repository made under the owner they chose, private unless they said otherwise, set as
 * `origin`, and everything pushed. Nothing is forced; a refusal is said as git or GitHub said it.
 */
export async function publishProject(
  path: string,
  personFolder: string,
  branch: string,
  owner: string,
  name: string,
  visibility: 'private' | 'public',
): Promise<{ ok: boolean; reason: string; url: string }> {
  const say = (e: unknown): string => (e as { stderr?: string }).stderr?.trim() || (e instanceof Error ? e.message : String(e))
  try {
    if ((await git(path, ['status', '--porcelain'])).trim()) return { ok: false, reason: t('main.applyDirty'), url: '' }
    if ((await git(personFolder, ['remote'])).trim()) return { ok: false, reason: t('main.publishHasRemote'), url: '' }
    const merged = await applyBranch(path, personFolder, branch, '')
    if (!merged.ok) return merged
    await run('gh', ['repo', 'create', `${owner}/${name}`, `--${visibility}`, '--source', personFolder, '--remote', 'origin', '--push'], { cwd: personFolder })
    return { ok: true, reason: '', url: `https://github.com/${owner}/${name}` }
  } catch (e) {
    return { ok: false, reason: say(e), url: '' }
  }
}

/** The branch a setup applies to: the one its session declared (on the remote when there is one), else the default. */
async function targetRef(path: string, target: string): Promise<string> {
  if (!target) return baseRef(path)
  const remote = await git(path, ['rev-parse', '--verify', '--quiet', `origin/${target}`]).then(() => true).catch(() => false)
  return remote ? `origin/${target}` : target
}

/**
 * A branch applied, on the person's click: pushed, and its pull request opened toward the branch the
 * session declared (the project's working branch, `dev` for one whose `main` is production), never
 * merged by Jarvis — the person reads it and merges it (Theo, 2026-10-16). A project with no remote
 * yet is merged into the person's main branch on their Mac. Nothing is forced: a refusal is said, as
 * git or GitHub said it.
 */
export async function applyBranch(
  path: string,
  personFolder: string,
  branch: string,
  title: string,
  target = '',
): Promise<{ ok: boolean; reason: string; url: string }> {
  const say = (e: unknown): string => (e as { stderr?: string }).stderr?.trim() || (e instanceof Error ? e.message : String(e))
  try {
    if ((await git(path, ['status', '--porcelain'])).trim()) return { ok: false, reason: t('main.applyDirty'), url: '' }
    const base = await targetRef(path, target)
    const main = base.replace(/^origin\//, '')
    // A project with no remote yet (a new one): applied by merging into the person's main, on their Mac.
    if (!(await git(path, ['remote'])).trim()) {
      const here = (await git(personFolder, ['rev-parse', '--abbrev-ref', 'HEAD'])).trim()
      // Untracked files (a tool's cache, `.turbo/`) don't block: git refuses the merge itself if one
      // would be overwritten.
      const clean = (await git(personFolder, ['status', '--porcelain', '--untracked-files=no'])).trim() === ''
      if (here !== main || !clean) return { ok: false, reason: t('main.applyLocalBlocked', { main }), url: '' }
      await git(personFolder, ['merge', '--ff-only', '--quiet', branch])
      return { ok: true, reason: '', url: '' }
    }
    const body = (await git(path, ['log', '--reverse', '--format=- %s', `${base}..HEAD`])).trim()
    await git(path, ['push', '-u', 'origin', branch])
    const open = JSON.parse((await run('gh', ['pr', 'list', '--head', branch, '--state', 'open', '--json', 'url'], { cwd: path })).stdout) as { url: string }[]
    const url = open[0]?.url ?? (await run('gh', ['pr', 'create', '--base', main, '--head', branch, '--title', title, '--body', body || title], { cwd: path })).stdout.trim()
    return { ok: true, reason: '', url }
  } catch (e) {
    return { ok: false, reason: say(e), url: '' }
  }
}

/**
 * Whether each piece is committed in a folder: a path tracked in its HEAD, or « skeleton », a commit
 * since the base touching more than `.jarvis/` and `AGENTS.md` (the setup's chapters, shared/setupChapters.ts).
 */
export async function committed(path: string, pieces: string[]): Promise<Record<string, boolean>> {
  const out: Record<string, boolean> = {}
  const base = await baseRef(path).catch(() => '')
  for (const p of pieces) {
    if (p === 'skeleton') {
      const log = base ? await git(path, ['log', '--format=%H', `${base}..HEAD`, '--', '.', ':(exclude).jarvis', ':(exclude)AGENTS.md']).catch(() => '') : ''
      out[p] = log.trim() !== ''
    } else out[p] = await git(path, ['ls-files', '--error-unmatch', p]).then(() => true, () => false)
  }
  return out
}

/** A file of a working folder as an explorer shows it: its path, its git mark, when it last changed. */
export type FolderFile = { path: string; mark: 'U' | 'M' | ''; changedAt: number }

/** What an explorer never shows: what tools make, rebuild or keep for themselves. */
const HIDDEN = /(^|\/)(node_modules|dist|build|\.next|\.turbo|\.git|coverage|\.dart_tool)(\/|$)/

/**
 * A folder's files, read from the disk as an IDE shows them (Theo, 2026-10-16: « afficher dès le début
 * le contenu de ce dossier comme si on l'ouvrait dans VS Code »): those git tracks or would track
 * (`.gitignore` honoured), each with its mark — new (U), modified (M), or committed — and its time.
 */
export async function folderFiles(path: string, limit = 2000): Promise<FolderFile[]> {
  const tracked = (await git(path, ['ls-files']).catch(() => '')).split('\n').filter(Boolean)
  const untracked = (await git(path, ['ls-files', '--others', '--exclude-standard']).catch(() => '')).split('\n').filter(Boolean)
  const modified = new Set(
    (await git(path, ['diff', '--name-only', 'HEAD']).catch(() => '')).split('\n').filter(Boolean),
  )
  const out: FolderFile[] = []
  for (const [list, mark] of [[tracked, ''], [untracked, 'U']] as const)
    for (const p of list) {
      if (HIDDEN.test(p) || out.length >= limit) continue
      let changedAt = 0
      try {
        changedAt = statSync(join(path, p)).mtimeMs
      } catch {
        continue // removed meanwhile
      }
      out.push({ path: p, mark: mark === 'U' ? 'U' : modified.has(p) ? 'M' : '', changedAt })
    }
  return out.sort((a, b) => a.path.localeCompare(b.path))
}
