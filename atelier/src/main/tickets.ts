import { execFile } from 'node:child_process'
import type { Ticket, Colonne } from '../partage/types.js'
import { typeDe, modele, type TypeTicket } from '../partage/modeles.js'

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

/**
 * Le lien parent → enfant a deux écritures possibles, et on lit les deux :
 * celle de GitHub (les sous-issues, exposées en GraphQL seulement — « gh issue
 * list --json » ne les propose pas) et celle que to-tickets écrivait dans le
 * corps, sous « ## Parent ». La native l'emporte quand les deux existent.
 *
 * L'atelier n'affiche jamais un enfant : seul le parent monte sur le tableau.
 */
type Lien = { parent: number | null; enfants: number; faits: number }

async function liens(slug: string): Promise<Map<number, Lien>> {
  const [proprio, depot] = slug.split('/')
  const r = await gh([
    'api', 'graphql',
    '-F', `o=${proprio}`, '-F', `n=${depot}`,
    '-f', 'query=query($o:String!,$n:String!){repository(owner:$o,name:$n){issues(states:OPEN,first:100){nodes{number parent{number} subIssues(first:100){totalCount nodes{state}}}}}}',
  ])
  const sortie = new Map<number, Lien>()
  if (!r.ok) return sortie
  try {
    const n = JSON.parse(r.sortie).data.repository.issues.nodes as {
      number: number
      parent: { number: number } | null
      subIssues: { totalCount: number; nodes: { state: string }[] }
    }[]
    for (const x of n)
      sortie.set(x.number, {
        parent: x.parent?.number ?? null,
        enfants: x.subIssues.totalCount,
        faits: x.subIssues.nodes.filter((e) => e.state !== 'OPEN').length,
      })
  } catch {
    /* le dépôt n'expose pas les sous-issues : on se rabat sur le corps */
  }
  return sortie
}

function section(corps: string, titre: string): string | null {
  const m = corps.match(
    new RegExp(`(?:^|\\n)##[ \\t]*${titre}[ \\t\\r]*\\n([\\s\\S]*?)(?=\\n##[ \\t]|$)`, 'i'),
  )
  return m ? m[1] : null
}

/** Les cases à cocher d'un corps d'issue, cochées et total. */
function cases(corps: string): { faits: number; total: number } | null {
  const toutes = [...corps.matchAll(/^[ \t]*[-*][ \t]+\[([ xX])\]/gm)]
  if (toutes.length === 0) return null
  return { faits: toutes.filter((m) => m[1] !== ' ').length, total: toutes.length }
}

function numeros(bloc: string | null): number[] {
  if (!bloc) return []
  return [...bloc.matchAll(/#(\d+)/g)].map((m) => Number(m[1]))
}

export async function ticketsDe(slug: string, projet: string): Promise<Ticket[]> {
  const natifs = await liens(slug)
  // On lit aussi les issues fermées : sans elles, impossible de dire qu'un
  // ticket n'est plus bloqué, ni combien d'enfants d'un parent sont faits.
  const r = await gh([
    'issue', 'list', '-R', slug,
    '--state', 'all', '--limit', '150',
    '--json', 'number,title,state,labels,assignees,updatedAt,url,closedByPullRequestsReferences,body',
  ])
  if (!r.ok) return []

  let brutes: Brute[]
  try {
    brutes = JSON.parse(r.sortie)
  } catch {
    return []
  }

  const ouverte = new Map(brutes.map((b) => [b.number, b.state === 'OPEN']))
  const lu = brutes.map((b) => {
    const corps = b.body ?? ''
    return {
      b,
      corps,
      parent: natifs.get(b.number)?.parent ?? numeros(section(corps, 'Parent'))[0] ?? null,
      bloquePar: numeros(section(corps, 'Blocked by')),
    }
  })

  // Les enfants déclarés dans le corps, pour les tickets d'avant les sous-issues.
  const porte = new Map<number, { faits: number; total: number }>()
  for (const l of lu) {
    if (l.parent === null) continue
    const a = porte.get(l.parent) ?? { faits: 0, total: 0 }
    a.total += 1
    if (!ouverte.get(l.b.number)) a.faits += 1
    porte.set(l.parent, a)
  }

  return lu.filter((l) => l.b.state === 'OPEN')
    .map(({ b, corps, parent, bloquePar }) => {
      const labels = (b.labels ?? []).map((l) => l.name)
      const prs = b.closedByPullRequestsReferences ?? []
      const natif = natifs.get(b.number)
      const porte_ = porte.get(b.number)
      const enfants =
        natif && natif.enfants > 0 ? { faits: natif.faits, total: natif.enfants } : (porte_ ?? null)
      return {
        numero: b.number,
        titre: b.title,
        slug,
        projet,
        url: b.url,
        majLe: b.updatedAt,
        labels,
        parent,
        bloquePar,
        bloque: bloquePar.some((n) => ouverte.get(n) === true),
        type: typeDe(labels),
        avancement: enfants,
        criteres: cases(corps),
        assigne: b.assignees?.[0]?.login ?? null,
        pr: prs[0]?.number ?? null,
        colonne: colonneDe(labels, prs.length),
        // Un extrait se lit : les marqueurs de titre et de gras n'ont rien à y faire.
        extrait:
          corps
            .replace(/^#{1,6}\s+/gm, '')
            .replace(/\*\*/g, '')
            .replace(/\s+/g, ' ')
            .trim()
            .slice(0, 280) || null,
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

/**
 * Crée l'issue sur GitHub. Le corps passe par l'entrée standard : il contient
 * des sauts de ligne, des guillemets et des dièses, et la ligne de commande
 * n'est pas l'endroit où faire voyager ça.
 */
export function creer(d: {
  slug: string
  type: TypeTicket
  titre: string
  corps: string
  pret: boolean
}): Promise<{ ok: boolean; url: string; erreur: string }> {
  const m = modele(d.type)
  const args = [
    'issue', 'create', '-R', d.slug,
    '--title', d.titre,
    '--body-file', '-',
    '--label', m.label,
    '--label', d.pret ? 'ready-for-agent' : 'needs-triage',
  ]
  return new Promise((resoudre) => {
    const fils = execFile('gh', args, { timeout: 20000, encoding: 'utf8' }, (e, out, err) => {
      const url = (out ?? '').trim().split('\n').pop() ?? ''
      resoudre({
        ok: !e && url.startsWith('http'),
        url,
        erreur: ((err ?? '') + (e?.message ?? '')).trim(),
      })
    })
    fils.stdin?.end(d.corps)
  })
}
