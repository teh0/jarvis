import { execFile } from 'node:child_process'
import type { RepoLink, GhState } from '../shared/types.js'

/** Lance `gh` et rend sa onData. Jamais d'exception : un échec est une donnée. */
function gh(args: string[], ms = 10000): Promise<{ ok: boolean; onData: string; error: string }> {
  return new Promise((resolve) => {
    execFile('gh', args, { timeout: ms, encoding: 'utf8' }, (e, stdout, stderr) => {
      resolve({ ok: !e, onData: stdout ?? '', error: (stderr ?? '') + (e?.message ?? '') })
    })
  })
}

/**
 * L'état de `gh` sur cette machine. Sans lui, aucun ticket ne peut être lu :
 * autant le dire franchement plutôt que d'échouer plus tard, project par project.
 */
/**
 * Les droits dont la chaîne a besoin. Un agent qui lance `gh` hérite de cette
 * authentification : un scope absent ici devient un échec d'agent plus tard.
 */
export const SCOPES: { name: string; reason: string; required: boolean }[] = [
  { name: 'repo', reason: 'lire les issues, ouvrir des PR, atteindre les dépôts privés', required: true },
  { name: 'read:org', reason: 'lister les dépôts de tes organisations', required: true },
  { name: 'workflow', reason: 'toucher aux fichiers .github/workflows', required: false },
  { name: 'project', reason: 'lire et écrire sur les projets GitHub', required: false },
]

/** Un scope large en couvre de plus petits : on ne réclame pas ce qui est déjà donné. */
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

export async function ghState(): Promise<GhState> {
  const v = await gh(['--version'], 4000)
  if (!v.ok)
    return { installed: false, connected: false, account: null, scopes: [], missing: [], storage: null }

  const s = await gh(['auth', 'status'], 8000)
  // `gh auth status` écrit sur stderr même quand tout va bien.
  const text = s.onData + s.error
  const account = text.match(/account (\S+)/)?.[1] ?? null
  const storage = text.match(/account \S+ \((\w+)\)/)?.[1] ?? null
  const rawScopes = [...text.matchAll(/'([a-z:_]+)'/g)].map((m) => m[1])
  const all = withImpliedScopes(rawScopes)
  const missing = SCOPES.filter((x) => x.required && !all.has(x.name)).map((x) => x.name)

  return { installed: true, connected: s.ok, account, scopes: [...all].sort(), missing, storage }
}

/**
 * Connecte un account avec un jeton personnel, sans navigateur : `gh` le lit sur
 * stdin. Le jeton ne passe jamais par un argument de ligne de commande, qui
 * serait lisible par `ps` pour tout process de la machine.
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
 * Ce que GitHub sait du dépôt d'un project. On ne déduit rien du slug : on
 * demande, et on rapporte ce qui revient — y compris un refus d'accès.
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
        ? "Dépôt introuvable, ou ce compte n'y a pas accès."
        : r.error.split('\n')[0]?.slice(0, 160) || 'gh a échoué',
      private: null, archived: null, defaultBranch: null,
      issuesEnabled: null, openIssues: null, openPrs: null, updatedAt: null,
    }
  }

  try {
    const d = JSON.parse(r.onData)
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
      slug, accessible: false, reason: 'réponse de gh illisible',
      private: null, archived: null, defaultBranch: null,
      issuesEnabled: null, openIssues: null, openPrs: null, updatedAt: null,
    }
  }
}

/** Les repoLinks de plusieurs projects, en parallèle mais bridé pour ménager l'API. */
export async function repoLinks(slugs: string[]): Promise<RepoLink[]> {
  const onData: RepoLink[] = []
  const batchSize = 4
  for (let i = 0; i < slugs.length; i += batchSize)
    onData.push(...(await Promise.all(slugs.slice(i, i + batchSize).map(repoLink))))
  return onData
}
