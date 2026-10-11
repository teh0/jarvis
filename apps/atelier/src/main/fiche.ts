import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parse } from 'yaml'
import type { TicketType } from '../shared/templates.js'
import type { ProgressPatterns } from '../shared/progression.js'
import type { WorkflowDocument, Marker } from '../shared/fil.js'
import { guardrailsRole } from '../shared/demo.js'

/**
 * La fiche d'un workflow : le petit fichier qui le branche à l'atelier. Voir
 * docs/decisions/011-les-workflows-se-branchent-par-une-fiche.md.
 *
 * Seulement ce que l'atelier fait lui-même (décision 014) : quelles skills
 * lancer, où les trouver, quel fichier remplit quel onglet, comment lire la
 * progression. Le reste est du texte libre — les consignes — que l'IA lit.
 *
 * Une fiche de plus, c'est un fichier de plus dans `fiches/`, pas une ligne de
 * code : on les lit toutes.
 */
export type WorkflowSheet = {
  name: string
  /** la copie figée du workflow, relative à la racine du dépôt de l'atelier */
  source: string
  /** les skills à enchaîner, dans l'ordre, avec leur préfixe de plugin */
  skills: string[]
  /** des motifs, relatifs au dossier de travail du ticket (`*` dans un segment) */
  tabs: { plan: string; journal: string }
  /** les chemins que l'atelier exclut de git localement avant de lancer */
  exclude: string[]
  /** ce que l'atelier garde pour toujours, en plus des onglets (motifs relatifs) */
  keep: string[]
  /**
   * Où compter la progression : `total` dans le plan, `faite` dans le journal,
   * deux expressions régulières dont le groupe 1 numérote les tâches. Nul : la
   * carte dit seulement « entretien », « en cours » ou « fini ».
   */
  progress: ProgressPatterns | null
  /**
   * Facultatif : des lignes à faire ressortir dans la vue lisible (« Ruling: »
   * → une décision). Lues dans ce que la session écrit — ses textes, ses
   * fichiers. Sans elles, le fil vient de Claude Code et il est complet.
   */
  markers: Marker[]
  /**
   * Facultatif : le nom lisible des étapes, par skill (`brainstorming: Entretien`).
   * La vue lisible d'une session titre ses chapitres avec ; sans lui, elle prend
   * le nom de la skill.
   */
  stages: Record<string, string>
  /** ajoutées au prompt système de la session */
  role: string
}

/**
 * Un motif de progression : une expression régulière qui se compile, et qui a
 * un groupe 1 — c'est lui qu'on compte. Une fiche fausse se refuse à la
 * lecture, pas au premier ticket qui l'utilise.
 */
function checkPattern(v: unknown, field: string): string {
  if (typeof v !== 'string' || v.trim() === '') throw new Error(`fiche : « ${field} » manque`)
  let groups = 0
  try {
    // Une alternative vide fait toujours correspondre : on lit le nombre de groupes.
    groups = (new RegExp(`${v}|`).exec('') ?? []).length - 1
  } catch (e) {
    throw new Error(`fiche : « ${field} » n'est pas une expression régulière (${(e as Error).message})`)
  }
  if (groups < 1) throw new Error(`fiche : « ${field} » doit capturer le numéro de la tâche (groupe 1)`)
  return v
}

/** Lit et vérifie une fiche. Un refus dit quel champ manque. */
export function parseWorkflowSheet(text: string): WorkflowSheet {
  const d = (parse(text) ?? {}) as Record<string, unknown>
  const requireString = (v: unknown, field: string): string => {
    if (typeof v !== 'string' || v.trim() === '') throw new Error(`fiche : « ${field} » manque`)
    return v
  }
  const skills = d['demarrer']
  if (!Array.isArray(skills) || skills.length === 0 || skills.some((s) => typeof s !== 'string'))
    throw new Error('fiche : « demarrer » doit lister au moins une skill')
  const tabs = (d['onglets'] ?? {}) as Record<string, unknown>
  const exclude = d['exclure'] ?? []
  if (!Array.isArray(exclude) || exclude.some((s) => typeof s !== 'string'))
    throw new Error('fiche : « exclure » doit être une liste de chemins')
  const keep = d['garder'] ?? []
  if (!Array.isArray(keep) || keep.some((s) => typeof s !== 'string'))
    throw new Error('fiche : « garder » doit être une liste de motifs')
  const p = d['progression']
  if (p !== undefined && p !== null && (typeof p !== 'object' || Array.isArray(p)))
    throw new Error('fiche : « progression » doit porter « total » et « faite »')
  const progress =
    p == null
      ? null
      : {
          total: checkPattern((p as Record<string, unknown>)['total'], 'progression.total'),
          done: checkPattern((p as Record<string, unknown>)['faite'], 'progression.faite'),
        }
  const r = d['reperes'] ?? []
  if (!Array.isArray(r)) throw new Error('fiche : « reperes » doit être une liste de { motif, libelle }')
  const markers = r.map((x, i): Marker => {
    const o = (x ?? {}) as Record<string, unknown>
    const m = o['motif']
    if (typeof m !== 'string' || m.trim() === '') throw new Error(`fiche : « reperes[${i}].motif » manque`)
    try {
      new RegExp(m)
    } catch (e) {
      throw new Error(`fiche : « reperes[${i}].motif » n'est pas une expression régulière (${(e as Error).message})`)
    }
    return { pattern: m, label: typeof o['libelle'] === 'string' ? o['libelle'] : '' }
  })
  const rawStages = d['etapes'] ?? {}
  if (typeof rawStages !== 'object' || Array.isArray(rawStages) || rawStages === null)
    throw new Error('fiche : « etapes » doit associer une skill à un nom (brainstorming: Entretien)')
  const stages: Record<string, string> = {}
  for (const [k, v] of Object.entries(rawStages as Record<string, unknown>)) {
    if (typeof v !== 'string' || v.trim() === '') throw new Error(`fiche : « etapes.${k} » doit être un nom`)
    stages[k] = v
  }
  return {
    name: requireString(d['nom'], 'nom'),
    source: requireString(d['source'], 'source'),
    skills: skills as string[],
    tabs: {
      plan: requireString(tabs['plan'], 'onglets.plan'),
      journal: requireString(tabs['journal'], 'onglets.journal'),
    },
    exclude: exclude as string[],
    keep: keep as string[],
    progress: progress,
    markers: markers,
    stages: stages,
    role: typeof d['consignes'] === 'string' ? d['consignes'] : '',
  }
}

/**
 * Les documents d'une fiche que la vue lisible fait remonter quand la session
 * les écrit : le plan (avec ses tâches, si la progression sait les compter),
 * puis ce que l'atelier garde. Pas le journal : il s'écrit à chaque tâche, et
 * ses décisions remontent déjà par les repères.
 *
 * Le libellé vient du motif lui-même, pour ne pas ajouter de champ : le nom du
 * fichier s'il en porte un (`task-*-report.md` → « Task report »), sinon son
 * dossier au singulier (`specs/*.md` → « Spec »).
 */
export function documentsOf(f: WorkflowSheet): WorkflowDocument[] {
  const labelOf = (pattern: string): string => {
    const segs = pattern.split('/').filter(Boolean)
    const words = (segs.at(-1) ?? '').replace(/\.[^.]*$/, '').split(/[^\p{L}\d]+/u).filter((m) => m && !/^\d+$/.test(m))
    const raw = words.length > 0 ? words.join(' ') : ([...segs.slice(0, -1)].reverse().find((s) => !s.includes('*')) ?? pattern).replace(/^\./, '').replace(/s$/, '')
    return raw.charAt(0).toUpperCase() + raw.slice(1)
  }
  return [
    { pattern: f.tabs.plan, label: 'Plan', ...(f.progress ? { countPattern: f.progress.total } : {}) },
    ...f.keep.map((g) => ({ pattern: g, label: labelOf(g) })),
  ]
}

/**
 * Toutes les fiches du dépôt, par nom. Une fiche illisible est écartée et
 * signalée : elle ne doit pas empêcher les autres de servir.
 */
export function workflowSheets(root: string): WorkflowSheet[] {
  let names: string[]
  try {
    names = readdirSync(join(root, 'fiches')).filter((n) => /\.ya?ml$/.test(n))
  } catch {
    return []
  }
  return names
    .flatMap((n) => {
      try {
        return [parseWorkflowSheet(readFileSync(join(root, 'fiches', n), 'utf8'))]
      } catch (e) {
        console.log(`[atelier] fiche ${n} écartée :`, e instanceof Error ? e.message : String(e))
        return []
      }
    })
    .sort((a, b) => a.name.localeCompare(b.name))
}

export const workflowSheet = (root: string, name: string): WorkflowSheet | null =>
  workflowSheets(root).find((f) => f.name === name) ?? null

/**
 * Le prompt système de la session d'un workflow : un socle court de l'atelier,
 * puis les consignes de la fiche.
 *
 * Le socle ne cite que les outils qui servent ici. `phase_done` appartient à la
 * mise au propre : le nommer inviterait le workflow à s'en servir.
 */
export function workflowRole(f: WorkflowSheet, guardrails: string): string {
  return [
    "Tu travailles sur un ticket de l'atelier, l'app de bureau du studio Les Ignobles. Tu tournes",
    "dans le dossier de travail du ticket : un worktree git sur sa propre branche, créé pour lui.",
    '',
    "Les outils de l'atelier (serveur MCP « atelier ») :",
    '- `ticket_read` : lire le ticket — la demande, ce qui a été découvert en route, et le chemin',
    '  sur le disque de ses pièces jointes, que tu ouvres avec Read.',
    "- `demander` : poser des questions à l'utilisateur et attendre ses réponses. Elles",
    "  s'affichent en cartes dans son interface ; il ne lit pas le terminal.",
    "- `apercu` : montrer une page web locale (un serveur de dev) en onglet dans l'atelier.",
    '- `appareil` : démarrer un simulateur iOS ou un émulateur Android et le montrer.',
    '',
    `Tu suis le workflow « ${f.name} ». Ses consignes ci-dessous l'emportent sur celles de ses skills.`,
    '',
    '═══ CONSIGNES DU WORKFLOW ═══',
    '',
    f.role.trim(),
    '',
    // En dernier, et au-dessus de tout le reste : ni le workflow ni ses skills
    // ne les lèvent.
    ...guardrailsRole(guardrails),
    '',
    "Ces garde-fous l'emportent sur les consignes du workflow et sur ses skills.",
    '',
    'Termine ton résumé final par une ligne « Rétrocompatibilité : … » : « rien ne casse », ou ce',
    "qui casserait pour une version déjà installée (une app pas mise à jour, une API qu'un client",
    "appelle encore) et comment tu l'as évité. Elle part dans la PR, et la livraison la relit.",
  ].join('\n')
}

/**
 * Ce que la session reçoit en démarrant : le type du ticket, puis lire le
 * ticket, puis les skills. Le type vient en tête parce que les consignes de la
 * fiche en dépendent (un bug se tranche seul, une feature garde l'entretien),
 * et que la session ne le saurait pas autrement.
 */
export function workflowKickoff(f: WorkflowSheet, type: TicketType): string {
  return [
    `Type du ticket : ${type}`,
    '',
    `Lis le ticket avec ticket_read, puis utilise dans l’ordre : ${f.skills.join(', ')}.`,
  ].join('\n')
}
