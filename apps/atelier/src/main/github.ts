import { execFile } from 'node:child_process'
import type { RepoLink, GhState } from '../shared/types.js'

/** Lance `gh` et rend sa onData. Jamais d'exception : un échec est une donnée. */
function gh(args: string[], ms = 10000): Promise<{ ok: boolean; onData: string; error: string }> {
  return new Promise((resoudre) => {
    execFile('gh', args, { timeout: ms, encoding: 'utf8' }, (e, stdout, stderr) => {
      resoudre({ ok: !e, onData: stdout ?? '', error: (stderr ?? '') + (e?.message ?? '') })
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
export const SCOPES: { name: string; pourquoi: string; requis: boolean }[] = [
  { name: 'repo', pourquoi: 'lire les issues, openPanel des PR, atteindre les dépôts privés', requis: true },
  { name: 'read:org', pourquoi: 'lister les dépôts de tes organisations', requis: true },
  { name: 'workflow', pourquoi: 'toucher aux fichiers .github/workflows', requis: false },
  { name: 'project', pourquoi: 'lire et écrire sur les projects GitHub', requis: false },
]

/** Un scope large en couvre de plus petits : on ne réclame pas ce qui est déjà donné. */
const COUVRE: Record<string, string[]> = {
  'admin:org': ['read:org', 'write:org'],
  'write:org': ['read:org'],
  repo: ['repo:status', 'public_repo'],
}

function accordes(bruts: string[]): Set<string> {
  const all = new Set(bruts)
  for (const s of bruts) for (const impl of COUVRE[s] ?? []) all.add(impl)
  return all
}

export async function ghState(): Promise<GhState> {
  const v = await gh(['--version'], 4000)
  if (!v.ok)
    return { init: false, connecte: false, compte: null, scopes: [], manquants: [], storage: null }

  const s = await gh(['auth', 'status'], 8000)
  // `gh auth status` écrit sur stderr même quand tout va bien.
  const text = s.onData + s.error
  const compte = text.match(/account (\S+)/)?.[1] ?? null
  const storage = text.match(/account \S+ \((\w+)\)/)?.[1] ?? null
  const bruts = [...text.matchAll(/'([a-z:_]+)'/g)].map((m) => m[1])
  const all = accordes(bruts)
  const manquants = SCOPES.filter((x) => x.requis && !all.has(x.name)).map((x) => x.name)

  return { init: true, connecte: s.ok, compte, scopes: [...all].sort(), manquants, storage }
}

/**
 * Connecte un compte avec un jeton personnel, sans navigateur : `gh` le lit sur
 * stdin. Le jeton ne passe jamais par un argument de row de command, qui
 * serait lisible par `ps` pour tout process de la machine.
 */
export function loginWithToken(jeton: string): Promise<{ ok: boolean; reason: string | null }> {
  return new Promise((resoudre) => {
    const p = execFile(
      'gh',
      ['auth', 'login', '--hostname', 'github.com', '--git-protocol', 'https', '--with-token'],
      { timeout: 20000 },
      (e, _out, stderr) =>
        resoudre({ ok: !e, reason: e ? (stderr || e.message).split('\n')[0].slice(0, 160) : null }),
    )
    p.stdin?.end(jeton.trim() + '\n')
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
    const refuse = /not found|could not resolve|HTTP 404/i.test(r.error)
    return {
      slug,
      accessible: false,
      reason: refuse
        ? "Dépôt introuvable, ou ce compte n'y a pas accès."
        : r.error.split('\n')[0]?.slice(0, 160) || 'gh a échoué',
      prive: null, archive: null, brancheDefaut: null,
      issuesActives: null, issuesOuvertes: null, prOuvertes: null, updatedAt: null,
    }
  }

  try {
    const d = JSON.parse(r.onData)
    return {
      slug: d.nameWithOwner ?? slug,
      accessible: true,
      reason: null,
      prive: !!d.isPrivate,
      archive: !!d.isArchived,
      brancheDefaut: d.defaultBranchRef?.name ?? null,
      issuesActives: !!d.hasIssuesEnabled,
      issuesOuvertes: d.issues?.totalCount ?? null,
      prOuvertes: d.pullRequests?.totalCount ?? null,
      updatedAt: d.updatedAt ?? null,
    }
  } catch {
    return {
      slug, accessible: false, reason: 'réponse de gh illisible',
      prive: null, archive: null, brancheDefaut: null,
      issuesActives: null, issuesOuvertes: null, prOuvertes: null, updatedAt: null,
    }
  }
}

/** Les repoLinks de plusieurs projects, en parallèle mais bridé pour ménager l'API. */
export async function repoLinks(slugs: string[]): Promise<RepoLink[]> {
  const onData: RepoLink[] = []
  const lot = 4
  for (let i = 0; i < slugs.length; i += lot)
    onData.push(...(await Promise.all(slugs.slice(i, i + lot).map(repoLink))))
  return onData
}
