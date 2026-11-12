import { execFile } from 'node:child_process'
import type { RepoLink, GhState } from '../shared/types.js'
import { t } from '../shared/i18n/index.js'

/** Runs `gh` and returns its output. Never an exception: a failure is data. */
function gh(args: string[], ms = 10000): Promise<{ ok: boolean; out: string; error: string }> {
  return new Promise((resolve) => {
    execFile('gh', args, { timeout: ms, encoding: 'utf8' }, (e, stdout, stderr) => {
      resolve({ ok: !e, out: stdout ?? '', error: (stderr ?? '') + (e?.message ?? '') })
    })
  })
}

/**
 * The state of `gh` on this machine. Without it, no ticket can be read: better
 * to say so upfront than fail later, project by project.
 */
/**
 * The permissions the chain needs. An agent that runs `gh` inherits this
 * authentication: a scope missing here becomes an agent failure later.
 */
export const SCOPES: { name: string; reason: string; required: boolean }[] = [
  { name: 'repo', reason: t('github.scopes.repo'), required: true },
  { name: 'read:org', reason: t('github.scopes.readOrg'), required: true },
  { name: 'workflow', reason: t('github.scopes.workflow'), required: false },
  { name: 'project', reason: t('github.scopes.project'), required: false },
]

/** A broad scope covers smaller ones: we don't ask for what's already granted. */
const IMPLIED_SCOPES: Record<string, string[]> = {
  'admin:org': ['read:org', 'write:org'],
  'write:org': ['read:org'],
  repo: ['repo:status', 'public_repo'],
}

function withImpliedScopes(raw: string[]): Set<string> {
  const all = new Set(raw)
  for (const s of raw) for (const impl of IMPLIED_SCOPES[s] ?? []) all.add(impl)
  return all
}

/** `gh api user`'s name and picture, '' for what it didn't give. */
function userOf(out: string): { name: string; avatar: string } {
  try {
    const u = JSON.parse(out) as { name?: string | null; avatar?: string | null }
    return { name: u.name ?? '', avatar: u.avatar ?? '' }
  } catch {
    return { name: '', avatar: '' }
  }
}

export async function ghState(): Promise<GhState> {
  const v = await gh(['--version'], 4000)
  if (!v.ok)
    return { installed: false, connected: false, account: null, scopes: [], missing: [], storage: null }

  const s = await gh(['auth', 'status'], 8000)
  // `gh auth status` writes to stderr even when all is well.
  const text = s.out + s.error
  const account = text.match(/account (\S+)/)?.[1] ?? null
  const storage = text.match(/account \S+ \((\w+)\)/)?.[1] ?? null
  const rawScopes = [...text.matchAll(/'([a-z:_]+)'/g)].map((m) => m[1])
  const all = withImpliedScopes(rawScopes)
  const missing = SCOPES.filter((x) => x.required && !all.has(x.name)).map((x) => x.name)

  // The name you gave GitHub, for Home's greeting ('' when unset or unread), and your picture.
  const user = s.ok ? userOf((await gh(['api', 'user', '--jq', '{name, avatar: .avatar_url}'], 6000)).out) : { name: '', avatar: '' }

  return { installed: true, connected: s.ok, account, ...user, scopes: [...all].sort(), missing, storage }
}

/**
 * Signs an account in with a personal token, without a browser: `gh` reads it
 * on stdin. The token never goes through a command-line argument, which any
 * process on the machine could read with `ps`.
 */
export function loginWithToken(token: string): Promise<{ ok: boolean; reason: string | null }> {
  return new Promise((resolve) => {
    const p = execFile(
      'gh',
      ['auth', 'login', '--hostname', 'github.com', '--git-protocol', 'https', '--with-token'],
      { timeout: 20000 },
      (e, _out, stderr) =>
        resolve({ ok: !e, reason: e ? (stderr || e.message).split('\n')[0].slice(0, 160) : null }),
    )
    p.stdin?.end(token.trim() + '\n')
  })
}

/**
 * What GitHub knows about a project's repo. We infer nothing from the slug: we
 * ask, and report what comes back — including an access refusal.
 */
export async function repoLink(slug: string): Promise<RepoLink> {
  const r = await gh([
    'repo', 'view', slug,
    '--json', 'nameWithOwner,isPrivate,isArchived,defaultBranchRef,hasIssuesEnabled,issues,pullRequests,updatedAt',
  ])

  if (!r.ok) {
    const notFound = /not found|could not resolve|HTTP 404/i.test(r.error)
    return {
      slug,
      accessible: false,
      reason: notFound
        ? t('github.repoNotFound')
        : r.error.split('\n')[0]?.slice(0, 160) || t('github.ghFailed'),
      private: null, archived: null, defaultBranch: null,
      issuesEnabled: null, openIssues: null, openPrs: null, updatedAt: null,
    }
  }

  try {
    const d = JSON.parse(r.out)
    return {
      slug: d.nameWithOwner ?? slug,
      accessible: true,
      reason: null,
      private: !!d.isPrivate,
      archived: !!d.isArchived,
      defaultBranch: d.defaultBranchRef?.name ?? null,
      issuesEnabled: !!d.hasIssuesEnabled,
      openIssues: d.issues?.totalCount ?? null,
      openPrs: d.pullRequests?.totalCount ?? null,
      updatedAt: d.updatedAt ?? null,
    }
  } catch {
    return {
      slug, accessible: false, reason: t('github.ghUnreadable'),
      private: null, archived: null, defaultBranch: null,
      issuesEnabled: null, openIssues: null, openPrs: null, updatedAt: null,
    }
  }
}

/** The repo links of several projects, in parallel but throttled to spare the API. */
export async function repoLinks(slugs: string[]): Promise<RepoLink[]> {
  const results: RepoLink[] = []
  const batchSize = 4
  for (let i = 0; i < slugs.length; i += batchSize)
    results.push(...(await Promise.all(slugs.slice(i, i + batchSize).map(repoLink))))
  return results
}
