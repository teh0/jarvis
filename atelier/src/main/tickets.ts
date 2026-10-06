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
 * Le lien parent → tranche n'existe pas dans les champs de GitHub : to-tickets
 * l'écrit dans le corps de l'issue, sous « ## Parent » et « ## Blocked by ».
 * C'est donc là qu'on le lit, et nulle part ailleurs.
 */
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
  // On lit aussi les issues fermées : sans elles, impossible de dire qu'un
  // ticket n'est plus bloqué, ni où en est un chantier.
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
      parent: numeros(section(corps, 'Parent'))[0] ?? null,
      bloquePar: numeros(section(corps, 'Blocked by')),
    }
  })

  // Un chantier porte des tranches, ou s'annonce comme spec. Les deux suffisent,
  // aucune n'est obligatoire : une spec sans ticket attend d'être découpée.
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
      const spec = /^spec\s*:/i.test(b.title)
      const chantier = spec || porte.has(b.number)
      return {
        numero: b.number,
        titre: b.title.replace(/^spec\s*:\s*/i, ''),
        slug,
        projet,
        url: b.url,
        majLe: b.updatedAt,
        labels,
        chantier,
        parent,
        bloquePar,
        bloque: bloquePar.some((n) => ouverte.get(n) === true),
        type: typeDe(labels),
        avancement: chantier ? (porte.get(b.number) ?? { faits: 0, total: 0 }) : null,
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
