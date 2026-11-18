// A project's default branch on the Mac against its remote, and bringing it up to date (shared/mainSync.ts).
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { updateRefusal, type MainSync, type UpdateRefusal } from '../shared/mainSync.js'

const run = promisify(execFile)
/** git never asks for a password here, and a read never rewrites the index in passing. */
const ENV = { ...process.env, GIT_TERMINAL_PROMPT: '0', GIT_OPTIONAL_LOCKS: '0' }
const git = async (cwd: string, args: string[], timeout = 20_000): Promise<string> => (await run('git', args, { cwd, timeout, env: ENV })).stdout

/** How often the remote is asked again, at most. */
const FETCH_EVERY_MS = 60_000

/** A pull request as GitHub has it, by its head branch; null without one, or when GitHub can't be asked. */
export type PrState = (path: string, branch: string) => Promise<{ state: string; url: string } | null>

/** The pull request of a branch, read with `gh` (reading only). */
export const ghPrState: PrState = async (path, branch) => {
  try {
    const { stdout } = await run('gh', ['pr', 'view', branch, '--json', 'state,url'], { cwd: path, timeout: 15_000 })
    const r = JSON.parse(stdout) as { state?: string; url?: string }
    return { state: String(r.state ?? ''), url: String(r.url ?? '') }
  } catch {
    return null
  }
}

/** The branch the remote calls its default: its HEAD, else `main` or `master` when it has one. */
async function remoteBase(path: string): Promise<string> {
  const head = (await git(path, ['symbolic-ref', '--short', 'refs/remotes/origin/HEAD']).catch(() => '')).trim()
  if (head) return head.replace(/^origin\//, '')
  for (const b of ['main', 'master']) if (await git(path, ['rev-parse', '--verify', '--quiet', `refs/remotes/origin/${b}`]).then(() => true, () => false)) return b
  return 'main'
}

/**
 * Whether the setup's branch is in the remote's default branch: its head contained in it (a merge commit, a rebase),
 * else its pull request said merged by GitHub (a squash leaves no common commit).
 */
async function setupOf(path: string, base: string, branch: string, pr: PrState): Promise<MainSync['setup']> {
  const head = (await git(path, ['rev-parse', '--verify', '--quiet', `refs/heads/${branch}`]).catch(() => '')).trim()
  if (!head) return null
  const contained = await git(path, ['merge-base', '--is-ancestor', head, `refs/remotes/origin/${base}`]).then(() => true, () => false)
  if (contained) return { merged: true, url: '' }
  const said = await pr(path, branch)
  return { merged: said?.state === 'MERGED', url: said?.url ?? '' }
}

/** What was last read of each project, and when the remote was last asked. */
const kept = new Map<string, { at: number; sync: MainSync }>()
const fetching = new Map<string, Promise<MainSync>>()

/**
 * A project's default branch as it stands: the remote asked again (a `git fetch`, nothing else written) at most once a
 * minute, unless `force`; between two, what was read last. `base`: the branch the project declared as its own, when it
 * did; `setupBranch`: the setup's, to say whether it is merged.
 */
export function mainSync(path: string, opts: { base?: string; setupBranch?: string; force?: boolean; pr?: PrState } = {}): Promise<MainSync> {
  const key = [path, opts.base ?? '', opts.setupBranch ?? ''].join('\n')
  const last = kept.get(key)
  if (last && !opts.force && Date.now() - last.at < FETCH_EVERY_MS) return Promise.resolve(last.sync)
  const going = fetching.get(key)
  if (going) return going
  const read = (async (): Promise<MainSync> => {
    const remote = (await git(path, ['remote']).catch(() => '')).trim() !== ''
    const base = opts.base || (remote ? await remoteBase(path) : 'main')
    if (remote) await git(path, ['fetch', '--quiet', '--no-tags', 'origin', base]).catch(() => undefined)
    const current = (await git(path, ['rev-parse', '--abbrev-ref', 'HEAD']).catch(() => '')).trim()
    const clean = (await git(path, ['status', '--porcelain', '--untracked-files=no']).catch(() => 'x')).trim() === ''
    const counts = remote ? (await git(path, ['rev-list', '--left-right', '--count', `refs/remotes/origin/${base}...refs/heads/${base}`]).catch(() => '0 0')).trim() : '0 0'
    const [behind, ahead] = counts.split(/\s+/).map((n) => Number(n) || 0)
    const setup = remote && opts.setupBranch ? await setupOf(path, base, opts.setupBranch, opts.pr ?? ghPrState) : null
    const sync = { base, remote, current, behind, ahead, clean, setup }
    kept.set(key, { at: Date.now(), sync })
    return sync
  })().finally(() => fetching.delete(key))
  fetching.set(key, read)
  return read
}

/**
 * « Mettre à jour main », on the person's click: the remote's default branch fast-forwarded onto the Mac's, and only
 * when `updateRefusal` lets it — never a merge, a rebase, a stash nor a force. A refusal is said by its reason; git's
 * own words when it refuses itself.
 */
export async function updateMain(path: string, opts: { base?: string; setupBranch?: string; pr?: PrState } = {}): Promise<{ ok: boolean; refusal: UpdateRefusal; reason: string; sync: MainSync }> {
  const before = await mainSync(path, { ...opts, force: true })
  const refusal = updateRefusal(before)
  if (refusal) return { ok: false, refusal, reason: '', sync: before }
  try {
    await git(path, ['pull', '--ff-only', '--no-rebase', '--quiet', 'origin', before.base], 60_000)
  } catch (e) {
    const said = (e as { stderr?: string }).stderr?.trim() || (e instanceof Error ? e.message : String(e))
    return { ok: false, refusal: '', reason: said, sync: await mainSync(path, { ...opts, force: true }) }
  }
  return { ok: true, refusal: '', reason: '', sync: await mainSync(path, { ...opts, force: true }) }
}
