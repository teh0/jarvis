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
export async function etatGh(): Promise<EtatGh> {
  const v = await gh(['--version'], 4000)
  if (!v.ok) return { installe: false, connecte: false, compte: null }

  const s = await gh(['auth', 'status'], 6000)
  // `gh auth status` écrit sur stderr même quand tout va bien.
  const texte = s.sortie + s.erreur
  const compte = texte.match(/account (\S+)/)?.[1] ?? null
  return { installe: true, connecte: s.ok, compte }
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
