import { execFile } from 'node:child_process'
import type { Ticket, Colonne } from '../partage/types.js'

function gh(args: string[], ms = 15000): Promise<{ ok: boolean; sortie: string; erreur: string }> {
  return new Promise((resoudre) => {
    execFile('gh', args, { timeout: ms, encoding: 'utf8', maxBuffer: 8 << 20 }, (e, out, err) =>
      resoudre({ ok: !e, sortie: out ?? '', erreur: (err ?? '') + (e?.message ?? '') }),
    )
  })
}

/**
 * Les colonnes suivent le vocabulaire de triage réellement posé sur les dépôts
 * (celui de mattpocock-skills), pas un découpage inventé. Une issue dont une PR
 * est ouverte passe en revue, quel que soit son label : le travail parle plus
 * fort que l'étiquette.
 */
export const COLONNES: { id: Colonne; titre: string; teinte: string }[] = [
  { id: 'a-trier', titre: 'À trier', teinte: '#94A3B8' },
  { id: 'infos', titre: 'Infos manquantes', teinte: '#D97706' },
  { id: 'pour-agent', titre: 'Prêt pour un agent', teinte: '#4F46E5' },
  { id: 'en-revue', titre: 'En revue', teinte: '#6366F1' },
  { id: 'pour-toi', titre: 'Prêt pour toi', teinte: '#0D9488' },
]

function colonneDe(labels: string[], pr: number): Colonne {
  if (pr > 0) return 'en-revue'
  if (labels.includes('ready-for-human')) return 'pour-toi'
  if (labels.includes('ready-for-agent')) return 'pour-agent'
  if (labels.includes('needs-info')) return 'infos'
  return 'a-trier'
}

type Brute = {
  number: number
  title: string
  state: string
  url: string
  updatedAt: string
  body?: string
  labels: { name: string }[]
  assignees: { login: string }[]
  closedByPullRequestsReferences?: { number: number; state?: string }[]
}

export async function ticketsDe(slug: string, projet: string): Promise<Ticket[]> {
  const r = await gh([
    'issue', 'list', '-R', slug,
    '--state', 'open', '--limit', '100',
    '--json', 'number,title,state,labels,assignees,updatedAt,url,closedByPullRequestsReferences,body',
  ])
  if (!r.ok) return []

  let brutes: Brute[]
  try {
    brutes = JSON.parse(r.sortie)
  } catch {
    return []
  }

  return brutes.map((b) => {
    const labels = (b.labels ?? []).map((l) => l.name)
    const prs = b.closedByPullRequestsReferences ?? []
    // Le préfixe « Spec : » est la trace de to-spec : une spec n'est pas une
    // tranche de travail, c'est le plan dont les tranches descendent.
    const spec = /^spec\s*:/i.test(b.title)
    return {
      numero: b.number,
      titre: b.title.replace(/^spec\s*:\s*/i, ''),
      slug,
      projet,
      url: b.url,
      majLe: b.updatedAt,
      labels,
      spec,
      assigne: b.assignees?.[0]?.login ?? null,
      pr: prs[0]?.number ?? null,
      colonne: colonneDe(labels, prs.length),
      extrait: (b.body ?? '').replace(/\s+/g, ' ').trim().slice(0, 280) || null,
    }
  })
}

/** Les tickets de plusieurs projets, par lots pour ménager l'API. */
export async function tickets(projets: { slug: string; nom: string }[]): Promise<Ticket[]> {
  const sortie: Ticket[] = []
  const lot = 3
  for (let i = 0; i < projets.length; i += lot) {
    const paquet = await Promise.all(projets.slice(i, i + lot).map((p) => ticketsDe(p.slug, p.nom)))
    sortie.push(...paquet.flat())
  }
  return sortie.sort((a, b) => (a.majLe < b.majLe ? 1 : -1))
}
