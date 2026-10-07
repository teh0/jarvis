import { execFile } from 'node:child_process'
import type { LienGitHub, EtatGh } from '../partage/types.js'

/** Lance `gh` et rend sa sortie. Jamais d'exception : un échec est une donnée. */
function gh(args: string[], ms = 10000): Promise<{ ok: boolean; sortie: string; erreur: string }> {
  return new Promise((resoudre) => {
    execFile('gh', args, { timeout: ms, encoding: 'utf8' }, (e, stdout, stderr) => {
      resoudre({ ok: !e, sortie: stdout ?? '', erreur: (stderr ?? '') + (e?.message ?? '') })
    })
  })
}

/**
 * L'état de `gh` sur cette machine. Sans lui, aucun ticket ne peut être lu :
 * autant le dire franchement plutôt que d'échouer plus tard, projet par projet.
 */
/**
 * Les droits dont la chaîne a besoin. Un agent qui lance `gh` hérite de cette
 * authentification : un scope absent ici devient un échec d'agent plus tard.
 */
export const SCOPES: { nom: string; pourquoi: string; requis: boolean }[] = [
  { nom: 'repo', pourquoi: 'lire les issues, ouvrir des PR, atteindre les dépôts privés', requis: true },
  { nom: 'read:org', pourquoi: 'lister les dépôts de tes organisations', requis: true },
  { nom: 'workflow', pourquoi: 'toucher aux fichiers .github/workflows', requis: false },
  { nom: 'project', pourquoi: 'lire et écrire sur les projets GitHub', requis: false },
]

/** Un scope large en couvre de plus petits : on ne réclame pas ce qui est déjà donné. */
const COUVRE: Record<string, string[]> = {
  'admin:org': ['read:org', 'write:org'],
  'write:org': ['read:org'],
  repo: ['repo:status', 'public_repo'],
}

function accordes(bruts: string[]): Set<string> {
  const tous = new Set(bruts)
  for (const s of bruts) for (const impl of COUVRE[s] ?? []) tous.add(impl)
  return tous
}

export async function etatGh(): Promise<EtatGh> {
  const v = await gh(['--version'], 4000)
  if (!v.ok)
    return { installe: false, connecte: false, compte: null, scopes: [], manquants: [], rangement: null }

  const s = await gh(['auth', 'status'], 8000)
  // `gh auth status` écrit sur stderr même quand tout va bien.
  const texte = s.sortie + s.erreur
  const compte = texte.match(/account (\S+)/)?.[1] ?? null
  const rangement = texte.match(/account \S+ \((\w+)\)/)?.[1] ?? null
  const bruts = [...texte.matchAll(/'([a-z:_]+)'/g)].map((m) => m[1])
  const tous = accordes(bruts)
  const manquants = SCOPES.filter((x) => x.requis && !tous.has(x.nom)).map((x) => x.nom)

  return { installe: true, connecte: s.ok, compte, scopes: [...tous].sort(), manquants, rangement }
}

/**
 * Connecte un compte avec un jeton personnel, sans navigateur : `gh` le lit sur
 * stdin. Le jeton ne passe jamais par un argument de ligne de commande, qui
 * serait lisible par `ps` pour tout process de la machine.
 */
export function connecteAvecJeton(jeton: string): Promise<{ ok: boolean; motif: string | null }> {
  return new Promise((resoudre) => {
    const p = execFile(
      'gh',
      ['auth', 'login', '--hostname', 'github.com', '--git-protocol', 'https', '--with-token'],
      { timeout: 20000 },
      (e, _out, stderr) =>
        resoudre({ ok: !e, motif: e ? (stderr || e.message).split('\n')[0].slice(0, 160) : null }),
    )
    p.stdin?.end(jeton.trim() + '\n')
  })
}

/**
 * Ce que GitHub sait du dépôt d'un projet. On ne déduit rien du slug : on
 * demande, et on rapporte ce qui revient — y compris un refus d'accès.
 */
export async function lien(slug: string): Promise<LienGitHub> {
  const r = await gh([
    'repo', 'view', slug,
    '--json', 'nameWithOwner,isPrivate,isArchived,defaultBranchRef,hasIssuesEnabled,issues,pullRequests,updatedAt',
  ])

  if (!r.ok) {
    const refuse = /not found|could not resolve|HTTP 404/i.test(r.erreur)
    return {
      slug,
      accessible: false,
      motif: refuse
        ? "Dépôt introuvable, ou ce compte n'y a pas accès."
        : r.erreur.split('\n')[0]?.slice(0, 160) || 'gh a échoué',
      prive: null, archive: null, brancheDefaut: null,
      issuesActives: null, issuesOuvertes: null, prOuvertes: null, majLe: null,
    }
  }

  try {
    const d = JSON.parse(r.sortie)
    return {
      slug: d.nameWithOwner ?? slug,
      accessible: true,
      motif: null,
      prive: !!d.isPrivate,
      archive: !!d.isArchived,
      brancheDefaut: d.defaultBranchRef?.name ?? null,
      issuesActives: !!d.hasIssuesEnabled,
      issuesOuvertes: d.issues?.totalCount ?? null,
      prOuvertes: d.pullRequests?.totalCount ?? null,
      majLe: d.updatedAt ?? null,
    }
  } catch {
    return {
      slug, accessible: false, motif: 'réponse de gh illisible',
      prive: null, archive: null, brancheDefaut: null,
      issuesActives: null, issuesOuvertes: null, prOuvertes: null, majLe: null,
    }
  }
}

/** Les liens de plusieurs projets, en parallèle mais bridé pour ménager l'API. */
export async function liens(slugs: string[]): Promise<LienGitHub[]> {
  const sortie: LienGitHub[] = []
  const lot = 4
  for (let i = 0; i < slugs.length; i += lot)
    sortie.push(...(await Promise.all(slugs.slice(i, i + lot).map(lien))))
  return sortie
}
