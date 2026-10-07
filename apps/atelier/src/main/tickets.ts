import { execFile } from 'node:child_process'
import type { Issue, Column } from '../shared/types.js'
import { typeFromLabels, model, type TicketType } from '../shared/templates.js'

function gh(args: string[], ms = 15000): Promise<{ ok: boolean; onData: string; error: string }> {
  return new Promise((resoudre) => {
    execFile('gh', args, { timeout: ms, encoding: 'utf8', maxBuffer: 8 << 20 }, (e, out, err) =>
      resoudre({ ok: !e, onData: out ?? '', error: (err ?? '') + (e?.message ?? '') }),
    )
  })
}

/**
 * Les colonnes suivent le vocabulaire de triage réellement posé sur les dépôts
 * (celui de mattpocock-skills), pas un découpage inventé. Une issue dont une PR
 * est ouverte passe en revue, quel que soit son label : le travail parle plus
 * fort que l'étiquette.
 */
export const COLUMNS: { id: Column; title: string; tint: string }[] = [
  { id: 'a-trier', title: 'À trier', tint: '#94A3B8' },
  { id: 'infos', title: 'Infos manquantes', tint: '#D97706' },
  { id: 'pour-agent', title: 'Prêt pour un agent', tint: '#4F46E5' },
  { id: 'en-revue', title: 'En revue', tint: '#6366F1' },
  { id: 'pour-toi', title: 'Prêt pour toi', tint: '#0D9488' },
]

function columnOf(labels: string[], pr: number): Column {
  if (pr > 0) return 'en-revue'
  if (labels.includes('ready-for-human')) return 'pour-toi'
  if (labels.includes('ready-for-agent')) return 'pour-agent'
  if (labels.includes('needs-info')) return 'infos'
  return 'a-trier'
}

type RawIssue = {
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
 * Le repoLink parent → enfant a deux écritures possibles, et on lit les deux :
 * celle de GitHub (les sous-issues, exposées en GraphQL seulement — « gh issue
 * list --json » ne les propose pas) et celle que to-tickets écrivait dans le
 * body, sous « ## Parent ». La native l'emporte quand les deux existent.
 *
 * L'atelier n'affiche jamais un enfant : seul le parent monte sur le tableau.
 */
type RepoLink = { parent: number | null; childCount: number; done: number }

async function repoLinks(slug: string): Promise<Map<number, RepoLink>> {
  const [proprio, repo] = slug.split('/')
  const r = await gh([
    'api', 'graphql',
    '-F', `o=${proprio}`, '-F', `n=${repo}`,
    '-f', 'query=query($o:String!,$n:String!){repository(owner:$o,name:$n){issues(states:OPEN,first:100){nodes{number parent{number} subIssues(first:100){totalCount nodes{state}}}}}}',
  ])
  const onData = new Map<number, RepoLink>()
  if (!r.ok) return onData
  try {
    const n = JSON.parse(r.onData).data.repository.issues.nodes as {
      number: number
      parent: { number: number } | null
      subIssues: { totalCount: number; nodes: { state: string }[] }
    }[]
    for (const x of n)
      onData.set(x.number, {
        parent: x.parent?.number ?? null,
        childCount: x.subIssues.totalCount,
        done: x.subIssues.nodes.filter((e) => e.state !== 'OPEN').length,
      })
  } catch {
    /* le dépôt n'expose pas les sous-issues : on se rabat sur le body */
  }
  return onData
}

function section(body: string, title: string): string | null {
  const m = body.match(
    new RegExp(`(?:^|\\n)##[ \\t]*${title}[ \\t\\r]*\\n([\\s\\S]*?)(?=\\n##[ \\t]|$)`, 'i'),
  )
  return m ? m[1] : null
}

/** Les checkboxes à cocher d'un body d'issue, cochées et total. */
function checkboxes(body: string): { done: number; total: number } | null {
  const toutes = [...body.matchAll(/^[ \t]*[-*][ \t]+\[([ xX])\]/gm)]
  if (toutes.length === 0) return null
  return { done: toutes.filter((m) => m[1] !== ' ').length, total: toutes.length }
}

function issueNumbers(bloc: string | null): number[] {
  if (!bloc) return []
  return [...bloc.matchAll(/#(\d+)/g)].map((m) => Number(m[1]))
}

export async function ticketsOf(slug: string, project: string): Promise<Issue[]> {
  const links = await repoLinks(slug)
  // On lit aussi les issues fermées : sans elles, impossible de dire qu'un
  // ticket n'est plus bloqué, ni combien d'childCount d'un parent sont done.
  const r = await gh([
    'issue', 'list', '-R', slug,
    '--state', 'all', '--limit', '150',
    '--json', 'number,title,state,labels,assignees,updatedAt,url,closedByPullRequestsReferences,body',
  ])
  if (!r.ok) return []

  let brutes: RawIssue[]
  try {
    brutes = JSON.parse(r.onData)
  } catch {
    return []
  }

  const ouverte = new Map(brutes.map((b) => [b.number, b.state === 'OPEN']))
  const lu = brutes.map((b) => {
    const body = b.body ?? ''
    return {
      b,
      body,
      parent: links.get(b.number)?.parent ?? issueNumbers(section(body, 'Parent'))[0] ?? null,
      blockedBy: issueNumbers(section(body, 'Blocked by')),
    }
  })

  // Les childCount déclarés dans le body, pour les tickets d'avant les sous-issues.
  const children = new Map<number, { done: number; total: number }>()
  for (const l of lu) {
    if (l.parent === null) continue
    const a = children.get(l.parent) ?? { done: 0, total: 0 }
    a.total += 1
    if (!ouverte.get(l.b.number)) a.done += 1
    children.set(l.parent, a)
  }

  return lu.filter((l) => l.b.state === 'OPEN')
    .map(({ b, body, parent, blockedBy }) => {
      const labels = (b.labels ?? []).map((l) => l.name)
      const prs = b.closedByPullRequestsReferences ?? []
      const link = links.get(b.number)
      const declared = children.get(b.number)
      const childCount =
        link && link.childCount > 0
          ? { done: link.done, total: link.childCount }
          : (declared ?? null)
      return {
        number: b.number,
        title: b.title,
        slug,
        project,
        url: b.url,
        updatedAt: b.updatedAt,
        labels,
        parent,
        blockedBy,
        blocked: blockedBy.some((n) => ouverte.get(n) === true),
        type: typeFromLabels(labels),
        progress: childCount,
        criteria: checkboxes(body),
        assignee: b.assignees?.[0]?.login ?? null,
        pr: prs[0]?.number ?? null,
        column: columnOf(labels, prs.length),
        // Un excerpt se lit : les marqueurs de title et de gras n'ont rien à y faire.
        excerpt:
          body
            .replace(/^#{1,6}\s+/gm, '')
            .replace(/\*\*/g, '')
            .replace(/\s+/g, ' ')
            .trim()
            .slice(0, 280) || null,
      }
    })
}

/** Les tickets de plusieurs projects, par lots pour ménager l'API. */
export async function tickets(projects: { slug: string; name: string }[]): Promise<Issue[]> {
  const onData: Issue[] = []
  const lot = 3
  for (let i = 0; i < projects.length; i += lot) {
    const paquet = await Promise.all(projects.slice(i, i + lot).map((p) => ticketsOf(p.slug, p.name)))
    onData.push(...paquet.flat())
  }
  return onData.sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1))
}

/**
 * Crée l'issue sur GitHub. Le body passe par l'entrée standard : il contient
 * des sauts de row, des guillemets et des dièses, et la ligne de command
 * n'est pas l'endroit où faire voyager ça.
 */
export function create(d: {
  slug: string
  type: TicketType
  title: string
  body: string
  pret: boolean
}): Promise<{ ok: boolean; url: string; error: string }> {
  const m = model(d.type)
  const args = [
    'issue', 'create', '-R', d.slug,
    '--title', d.title,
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
        error: ((err ?? '') + (e?.message ?? '')).trim(),
      })
    })
    fils.stdin?.end(d.body)
  })
}
