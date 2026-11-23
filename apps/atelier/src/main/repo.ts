import { execFile, spawn } from 'node:child_process'
import { promisify } from 'node:util'
import { readdirSync, existsSync, statSync, readFileSync, renameSync, realpathSync, mkdirSync, openSync, readSync, closeSync } from 'node:fs'
import { basename, extname, join, relative, resolve, sep } from 'node:path'
import type { Commit, BranchDiff, ChangedFile, DiffRange, FileContent, FolderEntry } from '../shared/types.js'
import { t } from '../shared/i18n/index.js'
import { foundationOf } from './foundation.js'
import { linkEnvs as linkEnvFiles } from '../shared/envLinks.mjs'
import type { ApplyEvent, ApplyStepId } from '../shared/applySteps.js'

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
import type { Change, RepoState } from '../shared/types.js'
export type { Change, RepoState }

// Reading git never writes in passing (a status refreshing the index): the watcher (gitWatch.ts) would be woken by
// Jarvis's own reads, over and over.
const git = async (cwd: string, args: string[]): Promise<string> => {
  const { stdout } = await run('git', args, { cwd, maxBuffer: 8 * 1024 * 1024, env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' } })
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

/** A repo's working folders, its own first then each worktree wherever it lives, with its branch ('' when detached). */
export async function worktreesOf(cwd: string): Promise<{ path: string; branch: string }[]> {
  try {
    const out = await git(cwd, ['worktree', 'list', '--porcelain'])
    return out
      .split('\n\n')
      .map((b) => ({ path: /^worktree (.+)$/m.exec(b)?.[1] ?? '', branch: /^branch refs\/heads\/(.+)$/m.exec(b)?.[1] ?? '', prunable: /^prunable/m.test(b) }))
      .filter((w) => w.path && !w.prunable)
      .map(({ path, branch }) => ({ path, branch }))
  } catch {
    return []
  }
}

/**
 * The project's own folder, as an IDE's "Local Changes" (2026-10-19: the files changed
 * locally, not what is already committed): counted from HEAD, so only what isn't committed.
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

// ── What a turn changed, read from git ───────────────────────────────────

export type FileCount = { path: string; additions: number; deletions: number }

/** What lies in a folder against a commit, untracked files included, and where HEAD stands: taken at a turn's start and at its end. */
export type TreeSnapshot = { head: string; files: FileCount[] }

/**
 * A snapshot of the working tree: every file changed against `base` (HEAD by default) with its counts, the untracked
 * ones all additions, and HEAD's hash. Taken when a turn begins; taken again when it ends, against the HEAD it began
 * on, so what I committed meanwhile still counts. Null outside a repo, or when git fails.
 */
export async function treeSnapshot(cwd: string, base = 'HEAD'): Promise<TreeSnapshot | null> {
  try {
    const head = (await git(cwd, ['rev-parse', 'HEAD'])).trim()
    const files: FileCount[] = parseNumstat(await git(cwd, ['diff', '--numstat', '--no-renames', base]))
    for (const path of (await git(cwd, ['ls-files', '--others', '--exclude-standard'])).split('\n').filter(Boolean))
      files.push({ path, additions: countLines(join(cwd, path)), deletions: 0 })
    return { head, files }
  } catch {
    return null
  }
}

/**
 * What a turn changed, between two snapshots: each file's counts at the end less what it already had at the start —
 * exact for a file that was clean, close enough for one I had already touched. A file whose counts didn't move, or
 * that went back to what it was, isn't a change. Pure: the renderer's "according to git" card draws this.
 */
export function turnChanges(before: readonly FileCount[], after: readonly FileCount[]): FileCount[] {
  const had = new Map(before.map((f) => [f.path, f]))
  const out: FileCount[] = []
  for (const f of after) {
    const b = had.get(f.path)
    const additions = Math.max(0, f.additions - (b?.additions ?? 0))
    const deletions = Math.max(0, f.deletions - (b?.deletions ?? 0))
    if (additions === 0 && deletions === 0) continue
    out.push({ path: f.path, additions, deletions })
  }
  return out
}

/** Past this, a file's diff is cut: we don't reread 10,000 lines here. */
const MAX_DIFF_LINES = 1500

/**
 * A file's diff, read on demand when it's expanded. `against` is "branch"
 * (base → HEAD), "worktree" (HEAD → disk) or `{ since }` (a commit → disk: what a turn
 * changed, from the HEAD it began on). An untracked file is compared to /dev/null; git
 * then exits with code 1, which isn't an error.
 */
export async function fileDiff(
  cwd: string,
  path: string,
  against: 'branch' | 'worktree' | { since: string },
  range?: DiffRange,
  whole = false,
  /** the project's folder: "branch" counted from HEAD — only what isn't committed */
  local = false,
): Promise<{ text: string; truncated: boolean }> {
  let text = ''
  // The whole file around its changes, as an editor shows it, rather than three lines of context.
  const context = whole ? ['--unified=100000'] : []
  try {
    if (range) text = await git(cwd, ['diff', '--no-renames', ...context, range.from, range.to, '--', path])
    else if (against === 'branch') {
      const { mergeBase } = local ? await findLocalBase(cwd) : await findMergeBase(cwd)
      text = await git(cwd, ['diff', '--no-renames', ...context, mergeBase, 'HEAD', '--', path])
    } else {
      const since = typeof against === 'object' ? against.since : 'HEAD'
      text = await git(cwd, ['diff', '--no-renames', ...context, since, '--', path])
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

/** Past these, a file read as it is gets cut: its first lines read, the rest left to the editor. */
const MAX_CONTENT_BYTES = 1024 * 1024
const MAX_CONTENT_LINES = 5000
/** An image shown as itself; past this it reads as a binary. */
const MAX_IMAGE_BYTES = 15 * 1024 * 1024
const IMAGE_TYPES: Record<string, string> = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.svg': 'image/svg+xml' }

/**
 * A file of the folder as it is on the disk, read like an editor does (Theo, 2026-11-23: « je ne peux pas consulter un
 * fichier librement pour voir son contenu »): its text, at most 5,000 lines or 1 MB, cut and said past that; an image
 * as itself (a data address); a binary said (a NUL in its first bytes, as git tells). The path comes from the renderer:
 * resolved, its links followed, it must stay inside `cwd` — a `..`, an absolute path, a link out is refused. Its lines
 * changed since HEAD come from git's hunks (`--unified=0`): a hunk that removed nothing added its lines, the others
 * changed them; an untracked file has none — it is new as a whole.
 */
export async function fileContent(cwd: string, path: string): Promise<FileContent> {
  let root: string
  let file: string
  let size: number
  try {
    root = realpathSync(cwd)
    const asked = resolve(root, path)
    if (!asked.startsWith(root + sep)) return { kind: 'refused' }
    if (!existsSync(asked)) return { kind: 'missing' }
    file = realpathSync(asked)
    if (!file.startsWith(root + sep)) return { kind: 'refused' }
    const s = statSync(file)
    if (!s.isFile()) return { kind: 'missing' }
    size = s.size
  } catch {
    return { kind: 'missing' }
  }
  const image = IMAGE_TYPES[extname(file).toLowerCase()]
  if (image) return size > MAX_IMAGE_BYTES ? { kind: 'binary' } : { kind: 'image', src: `data:${image};base64,${readFileSync(file).toString('base64')}` }
  const bytes = Buffer.alloc(Math.min(size, MAX_CONTENT_BYTES))
  const fd = openSync(file, 'r')
  try {
    readSync(fd, bytes, 0, bytes.length, 0)
  } finally {
    closeSync(fd)
  }
  if (bytes.subarray(0, 8000).includes(0)) return { kind: 'binary' }
  let text = bytes.toString('utf8')
  let truncated = size > MAX_CONTENT_BYTES
  const lines = text.split('\n')
  if (lines.length > MAX_CONTENT_LINES) {
    text = lines.slice(0, MAX_CONTENT_LINES).join('\n')
    truncated = true
  }
  const added: number[] = []
  const modified: number[] = []
  const hunks = await git(root, ['diff', '--no-renames', '--unified=0', 'HEAD', '--', relative(root, file)]).catch(() => '')
  for (const m of hunks.matchAll(/^@@ -\d+(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/gm)) {
    const removed = m[1] === undefined ? 1 : Number(m[1])
    const from = Number(m[2])
    const count = m[3] === undefined ? 1 : Number(m[3])
    for (let n = from; n < from + count; n++) (removed === 0 ? added : modified).push(n)
  }
  return { kind: 'text', text, truncated, added, modified }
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

/** Removes a ticket's worktree. The branch stays. */

/**
 * Remove a ticket's worktree.
 *
 * `force` is NOT the default: without it, git refuses to delete a folder that
 * carries uncommitted work, and that refusal is a safety net we only cut on
 * explicit order. The branch always survives — what was committed is never lost
 * by this.
 */
/**
 * What a working folder holds that exists nowhere else, before it goes: files changed and not committed (git
 * refuses to remove it), and commits on no remote (its branch stays, they aren't lost, but they live only here).
 */
export async function folderRisk(path: string): Promise<{ uncommitted: number; localCommits: number }> {
  const status = await git(path, ['status', '--porcelain']).catch(() => '')
  const local = await git(path, ['rev-list', '--count', 'HEAD', '--not', '--remotes']).catch(() => '0')
  return { uncommitted: status.split('\n').filter(Boolean).length, localCommits: Number(local.trim()) || 0 }
}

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
 * Free a finished worktree without heating the Mac (2026-10-26: the Mac heated up): what holds
 * uncommitted work stays, as `git worktree remove` would refuse it; the rest is moved into `bin` at once — the same
 * disk, a rename —, git forgets it, and its files (node_modules: hundreds of thousands) are deleted behind, at the
 * lowest priority. A folder that can't be moved (another disk) goes through git as before.
 */
export async function freeWorktree(cwd: string, path: string, bin: string): Promise<{ ok: boolean; reason: string }> {
  if (!existsSync(path)) return removeWorktree(cwd, path)
  const { uncommitted } = await folderRisk(path)
  if (uncommitted > 0) return { ok: false, reason: `${uncommitted} uncommitted change(s)` }
  const moved = join(bin, `${basename(path)}-${Date.now()}`)
  try {
    mkdirSync(bin, { recursive: true })
    renameSync(path, moved)
  } catch {
    return removeWorktree(cwd, path)
  }
  await git(cwd, ['worktree', 'prune']).catch(() => '')
  deleteBehind(moved)
  return { ok: true, reason: '' }
}

/** Its files deleted behind, at the lowest priority, Jarvis not waiting. */
const deleteBehind = (path: string): void => spawn('nice', ['-n', '19', 'rm', '-rf', path], { detached: true, stdio: 'ignore' }).unref()

/** What a quit left in `bin`, deleted behind at start. */
export function emptyBin(bin: string): void {
  try {
    for (const name of readdirSync(bin)) deleteBehind(join(bin, name))
  } catch {
    /* nothing waits */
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

/** A working folder's `.env` files, linked to the repo's own: shared with the MCP server (shared/envLinks.mjs). */
export async function linkEnvs(cwd: string, wt: string): Promise<{ linked: number; kept: string[]; errors: string[] }> {
  return linkEnvFiles(cwd, wt)
}

/** What a ticket's folder gets from the project's own folder that git doesn't carry: its `.env` files. */
export async function graft(cwd: string, wt: string): Promise<GraftResult> {
  const env = await linkEnvs(cwd, wt)
  return { files: env.linked, dirs: 0, errors: env.errors }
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

/** How many commits the current branch has on top of its base. */
export async function commitsAhead(cwd: string): Promise<number> {
  const base = await baseRef(cwd)
  const n = await git(cwd, ['rev-list', '--count', `${base}..HEAD`]).catch(() => '0')
  return Number(n.trim()) || 0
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
  // started on last night's leftovers and offered to "repair git").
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
 * What applying a branch would send to main (the setup's, 2026-10-15: a diff history
 * and an apply button): its commits, the top folders its files touch — what a push to main may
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

/** Said by applying a setup as each of its steps starts, ends or fails (shared/applySteps.ts); quiet by default. */
type OnStep = (e: ApplyEvent) => void
const quiet: OnStep = () => undefined
const sayOf = (e: unknown): string => (e as { stderr?: string }).stderr?.trim() || (e instanceof Error ? e.message : String(e))

/** One step of applying, said as it starts and as it ends; a failure is said on it, as git or GitHub said it, and stops there. */
async function stepOf<T>(onStep: OnStep, step: ApplyStepId, work: () => Promise<T>): Promise<T> {
  onStep({ step, state: 'running' })
  try {
    const out = await work()
    onStep({ step, state: 'done' })
    return out
  } catch (e) {
    onStep({ step, state: 'failed', reason: sayOf(e) })
    throw e
  }
}

/** A refusal of ours, said on its step like git's own. */
class Refusal extends Error {}

/**
 * A project with no remote, published on the person's click (2026-10-17: Jarvis may
 * push the project to GitHub): the setup's branch merged into their main branch on their Mac,
 * then a repository made under the owner they chose, private unless they said otherwise, set as
 * `origin`, and their main branch pushed — each step said as it goes (2026-11-12). Tried again after a failure, a
 * repository already made under that name and set as `origin` is kept. Nothing is forced; a refusal is said as git or
 * GitHub said it.
 */
export async function publishProject(
  path: string,
  personFolder: string,
  branch: string,
  owner: string,
  name: string,
  visibility: 'private' | 'public',
  onStep: OnStep = quiet,
): Promise<{ ok: boolean; reason: string; url: string }> {
  const url = `https://github.com/${owner}/${name}`
  try {
    const origin = (await git(personFolder, ['remote', 'get-url', 'origin']).catch(() => '')).trim()
    const ours = origin !== '' && origin.replace(/\.git$/, '').endsWith(`${owner}/${name}`)
    await stepOf(onStep, 'merge', async () => {
      if ((await git(path, ['status', '--porcelain'])).trim()) throw new Refusal(t('main.applyDirty'))
      if (origin && !ours) throw new Refusal(t('main.publishHasRemote'))
      if (ours) return
      const merged = await applyBranch(path, personFolder, branch, '')
      if (!merged.ok) throw new Refusal(merged.reason)
    })
    await stepOf(onStep, 'repo', async () => {
      if (!ours) await run('gh', ['repo', 'create', `${owner}/${name}`, `--${visibility}`, '--source', personFolder, '--remote', 'origin'], { cwd: personFolder })
    })
    await stepOf(onStep, 'push', async () => {
      const main = (await git(personFolder, ['rev-parse', '--abbrev-ref', 'HEAD'])).trim()
      await git(personFolder, ['push', '-u', 'origin', main])
    })
    return { ok: true, reason: '', url }
  } catch (e) {
    return { ok: false, reason: sayOf(e), url: '' }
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
 * yet is merged into the person's main branch on their Mac. Each step is said as it goes (2026-11-12). Nothing is
 * forced: a refusal is said, as git or GitHub said it.
 */
export async function applyBranch(
  path: string,
  personFolder: string,
  branch: string,
  title: string,
  target = '',
  onStep: OnStep = quiet,
): Promise<{ ok: boolean; reason: string; url: string }> {
  try {
    const base = await targetRef(path, target)
    const main = base.replace(/^origin\//, '')
    // A project with no remote yet (a new one): applied by merging into the person's main, on their Mac.
    if (!(await git(path, ['remote'])).trim()) {
      await stepOf(onStep, 'merge', async () => {
        if ((await git(path, ['status', '--porcelain'])).trim()) throw new Refusal(t('main.applyDirty'))
        const here = (await git(personFolder, ['rev-parse', '--abbrev-ref', 'HEAD'])).trim()
        // Untracked files (a tool's cache, `.turbo/`) don't block: git refuses the merge itself if one
        // would be overwritten.
        const clean = (await git(personFolder, ['status', '--porcelain', '--untracked-files=no'])).trim() === ''
        if (here !== main || !clean) throw new Refusal(t('main.applyLocalBlocked', { main }))
        await git(personFolder, ['merge', '--ff-only', '--quiet', branch])
      })
      return { ok: true, reason: '', url: '' }
    }
    const body = await stepOf(onStep, 'branch', async () => {
      if ((await git(path, ['status', '--porcelain'])).trim()) throw new Refusal(t('main.applyDirty'))
      return (await git(path, ['log', '--reverse', '--format=- %s', `${base}..HEAD`])).trim()
    })
    await stepOf(onStep, 'push', () => git(path, ['push', '-u', 'origin', branch]))
    const url = await stepOf(onStep, 'pr', async () => {
      const open = JSON.parse((await run('gh', ['pr', 'list', '--head', branch, '--state', 'open', '--json', 'url'], { cwd: path })).stdout) as { url: string }[]
      return open[0]?.url ?? (await run('gh', ['pr', 'create', '--base', main, '--head', branch, '--title', title, '--body', body || title], { cwd: path })).stdout.trim()
    })
    return { ok: true, reason: '', url }
  } catch (e) {
    return { ok: false, reason: sayOf(e), url: '' }
  }
}

/** A file of a working folder as an explorer shows it (shared/types.ts). */
type FolderFile = FolderEntry

/**
 * The folders a tool fills by the thousand: shown as one folder, read when opened, even when no `.gitignore` names
 * them. `.git` itself is never shown.
 */
const HEAVY = /^(.*?(?:^|\/)(?:node_modules|dist|build|\.next|\.turbo|coverage|\.dart_tool))\//
const isGitDir = (p: string): boolean => /(^|\/)\.git(\/|$)/.test(p)

/** When a path last changed; null once it is gone. */
const changedAtOf = (path: string): number | null => {
  try {
    return statSync(path).mtimeMs
  } catch {
    return null
  }
}

/**
 * A folder's files, read from the disk as an IDE shows them (2026-10-16: show the folder's content from the start, as
 * if opened in VS Code; 2026-11-09: « la vue fichier doit afficher tout, et comme sur WebStorm indiquer visuellement que
 * ce fichier n'est pas versionné »): every file git tracks or would track, each with its mark — new (U), modified (M),
 * or committed —, and what git ignores too, marked I. An ignored folder, as a folder of tools (`node_modules`) not
 * ignored, is one entry (`dir`), its content read when it is opened (`folderChildren`). `limit` files of git's, and as
 * many ignored entries.
 */
export async function folderFiles(path: string, limit = 2000): Promise<FolderFile[]> {
  const lines = async (args: string[]): Promise<string[]> => (await git(path, args).catch(() => '')).split('\n').filter(Boolean)
  const [tracked, untracked, ignored, changed] = await Promise.all([
    lines(['ls-files']),
    lines(['ls-files', '--others', '--exclude-standard']),
    lines(['ls-files', '--others', '--ignored', '--exclude-standard', '--directory']),
    lines(['diff', '--name-only', 'HEAD']),
  ])
  const modified = new Set(changed)
  const out: FolderFile[] = []
  const folded = new Set<string>()
  let ours = 0
  for (const [list, mark] of [[tracked, ''], [untracked, 'U']] as const)
    for (const p of list) {
      if (isGitDir(p) || ours >= limit) continue
      const heavy = mark === 'U' ? HEAVY.exec(p)?.[1] : undefined
      if (heavy) {
        if (folded.has(heavy)) continue
        folded.add(heavy)
      }
      const at = changedAtOf(join(path, heavy ?? p))
      if (at === null) continue // removed meanwhile
      ours++
      out.push({ path: heavy ?? p, mark: mark === 'U' ? 'U' : modified.has(p) ? 'M' : '', changedAt: at, ...(heavy && { dir: true }) })
    }
  // A folder git names with what it holds (`logs/` then `logs/run.log`): not ignored itself, only its files.
  const holders = new Set(ignored.flatMap((x) => x.replace(/\/$/, '').split('/').slice(0, -1).map((_, i, parts) => `${parts.slice(0, i + 1).join('/')}/`)))
  let theirs = 0
  for (const line of ignored) {
    const p = line.replace(/\/$/, '')
    if (isGitDir(p) || holders.has(line) || theirs >= limit) continue
    const at = changedAtOf(join(path, p))
    if (at === null) continue
    theirs++
    out.push({ path: p, mark: 'I', changedAt: at, ...(line.endsWith('/') && { dir: true }) })
  }
  return out.sort((a, b) => a.path.localeCompare(b.path))
}

/**
 * What a folder of `folderFiles` holds, read when it is opened: its files and folders, one level, each marked as the
 * folder is (I ignored, U new), its folders to open in turn — `cap` of them, and how many more. Nothing outside `root`,
 * never `.git`.
 */
export async function folderChildren(root: string, dir: string, cap = 500): Promise<{ files: FolderFile[]; more: number }> {
  const base = resolve(root)
  const at = resolve(base, dir)
  if (!dir || isGitDir(dir) || !at.startsWith(`${base}/`)) return { files: [], more: 0 }
  const mark: FolderFile['mark'] = await git(root, ['check-ignore', '-q', '--', dir]).then(() => 'I' as const, () => 'U' as const)
  let names: string[]
  try {
    names = readdirSync(at).filter((n) => n !== '.git').sort((a, b) => a.localeCompare(b))
  } catch {
    return { files: [], more: 0 }
  }
  const files: FolderFile[] = []
  for (const name of names.slice(0, cap)) {
    const full = join(at, name)
    let s
    try {
      s = statSync(full) // a link followed: pnpm's `node_modules` are links to folders
    } catch {
      continue
    }
    files.push({ path: `${dir}/${name}`, mark, changedAt: s.mtimeMs, ...(s.isDirectory() && { dir: true }) })
  }
  return { files, more: Math.max(0, names.length - cap) }
}

/** What the overview reads in a project's repo (`projectOverview`). */
export type ProjectOverviewRead = {
  about: string
  /** the last fourteen days, newest first */
  commits: { hash: string; at: string; subject: string; author: string }[]
  /** how many in the fourteen days before */
  before: number
  /** the last commit, whatever its age, with its whole message; null in an empty repo */
  head: { hash: string; at: string; subject: string; author: string; message: string } | null
  branch: string
  /** local branches, the current one included */
  branches: number
}

/**
 * What a project's overview says of it (2026-10-26: a project's page, prettier and more telling):
 * what it is in a sentence — its README's first paragraph, else its package's description —, and its commits of the
 * last twenty-eight days on its current branch, newest first (the overview compares two fortnights); its branch, its
 * last commit whatever its age with its whole message, and how many other local branches it has. Read in the repo, never declared.
 */
export async function projectOverview(path: string): Promise<ProjectOverviewRead> {
  let about = ''
  for (const name of ['README.md', 'readme.md', 'README']) {
    const file = join(path, name)
    if (!existsSync(file)) continue
    const paragraph = readFileSync(file, 'utf8')
      .split(/\n\s*\n/)
      .map((b) => b.trim())
      .find((b) => b && !/^(#|!\[|<|\[!\[|```|---|\|)/.test(b))
    if (paragraph) about = paragraph.replace(/\s*\n\s*/g, ' ')
    break
  }
  if (!about && existsSync(join(path, 'package.json'))) {
    try {
      about = String((JSON.parse(readFileSync(join(path, 'package.json'), 'utf8')) as { description?: unknown }).description ?? '')
    } catch {
      /* no description */
    }
  }
  const lines = (out: string): { hash: string; at: string; subject: string; author: string }[] =>
    out
      .trim()
      .split('\n')
      .filter(Boolean)
      .map((l) => {
        const [hash, at, author, ...subject] = l.split('\t')
        return { hash, at, author, subject: subject.join('\t') }
      })
  const format = '--format=%h%x09%cI%x09%an%x09%s'
  const [log, last, message, branch, branches] = await Promise.all([
    git(path, ['log', '--since=28.days', '-n', '200', format]).catch(() => ''),
    git(path, ['log', '-n', '1', format]).catch(() => ''),
    git(path, ['log', '-n', '1', '--format=%B']).catch(() => ''),
    // A repo with no commit yet has its branch all the same.
    git(path, ['rev-parse', '--abbrev-ref', 'HEAD']).catch(() => git(path, ['branch', '--show-current']).catch(() => '')),
    git(path, ['branch', '--format=%(refname:short)']).catch(() => ''),
  ])
  const all = lines(log)
  const since = Date.now() - 14 * 86_400_000
  return {
    about: about.slice(0, 400),
    commits: all.filter((c) => Date.parse(c.at) >= since),
    before: all.filter((c) => Date.parse(c.at) < since).length,
    head: lines(last).map((c) => ({ ...c, message: message.trim() || c.subject }))[0] ?? null,
    branch: branch.trim(),
    branches: branches.trim().split('\n').filter(Boolean).length,
  }
}
