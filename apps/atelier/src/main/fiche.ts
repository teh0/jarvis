import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parse } from 'yaml'
import type { TicketType } from '../shared/templates.js'
import type { MotifsProgression } from '../shared/progression.js'
import type { DocumentFiche, Repere } from '../shared/fil.js'
import { consigneGardeFous } from '../shared/demo.js'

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
export type Fiche = {
  nom: string
  /** la copie figée du workflow, relative à la racine du dépôt de l'atelier */
  source: string
  /** les skills à enchaîner, dans l'ordre, avec leur préfixe de plugin */
  demarrer: string[]
  /** des motifs, relatifs au dossier de travail du ticket (`*` dans un segment) */
  onglets: { plan: string; journal: string }
  /** les chemins que l'atelier exclut de git localement avant de lancer */
  exclure: string[]
  /** ce que l'atelier garde pour toujours, en plus des onglets (motifs relatifs) */
  garder: string[]
  /**
   * Où compter la progression : `total` dans le plan, `faite` dans le journal,
   * deux expressions régulières dont le groupe 1 numérote les tâches. Nul : la
   * carte dit seulement « entretien », « en cours » ou « fini ».
   */
  progression: MotifsProgression | null
  /**
   * Facultatif : des lignes à faire ressortir dans la vue lisible (« Ruling: »
   * → une décision). Lues dans ce que la session écrit — ses textes, ses
   * fichiers. Sans elles, le fil vient de Claude Code et il est complet.
   */
  reperes: Repere[]
  /**
   * Facultatif : le nom lisible des étapes, par skill (`brainstorming: Entretien`).
   * La vue lisible d'une session titre ses chapitres avec ; sans lui, elle prend
   * le nom de la skill.
   */
  etapes: Record<string, string>
  /** ajoutées au prompt système de la session */
  consignes: string
}

/**
 * Un motif de progression : une expression régulière qui se compile, et qui a
 * un groupe 1 — c'est lui qu'on compte. Une fiche fausse se refuse à la
 * lecture, pas au premier ticket qui l'utilise.
 */
function motif(v: unknown, champ: string): string {
  if (typeof v !== 'string' || v.trim() === '') throw new Error(`fiche : « ${champ} » manque`)
  let groupes = 0
  try {
    // Une alternative vide fait toujours correspondre : on lit le nombre de groupes.
    groupes = (new RegExp(`${v}|`).exec('') ?? []).length - 1
  } catch (e) {
    throw new Error(`fiche : « ${champ} » n'est pas une expression régulière (${(e as Error).message})`)
  }
  if (groupes < 1) throw new Error(`fiche : « ${champ} » doit capturer le numéro de la tâche (groupe 1)`)
  return v
}

/** Lit et vérifie une fiche. Un refus dit quel champ manque. */
export function lireFiche(texte: string): Fiche {
  const d = (parse(texte) ?? {}) as Record<string, unknown>
  const chaine = (v: unknown, champ: string): string => {
    if (typeof v !== 'string' || v.trim() === '') throw new Error(`fiche : « ${champ} » manque`)
    return v
  }
  const demarrer = d['demarrer']
  if (!Array.isArray(demarrer) || demarrer.length === 0 || demarrer.some((s) => typeof s !== 'string'))
    throw new Error('fiche : « demarrer » doit lister au moins une skill')
  const onglets = (d['onglets'] ?? {}) as Record<string, unknown>
  const exclure = d['exclure'] ?? []
  if (!Array.isArray(exclure) || exclure.some((s) => typeof s !== 'string'))
    throw new Error('fiche : « exclure » doit être une liste de chemins')
  const garder = d['garder'] ?? []
  if (!Array.isArray(garder) || garder.some((s) => typeof s !== 'string'))
    throw new Error('fiche : « garder » doit être une liste de motifs')
  const p = d['progression']
  if (p !== undefined && p !== null && (typeof p !== 'object' || Array.isArray(p)))
    throw new Error('fiche : « progression » doit porter « total » et « faite »')
  const progression =
    p == null
      ? null
      : {
          total: motif((p as Record<string, unknown>)['total'], 'progression.total'),
          faite: motif((p as Record<string, unknown>)['faite'], 'progression.faite'),
        }
  const r = d['reperes'] ?? []
  if (!Array.isArray(r)) throw new Error('fiche : « reperes » doit être une liste de { motif, libelle }')
  const reperes = r.map((x, i): Repere => {
    const o = (x ?? {}) as Record<string, unknown>
    const m = o['motif']
    if (typeof m !== 'string' || m.trim() === '') throw new Error(`fiche : « reperes[${i}].motif » manque`)
    try {
      new RegExp(m)
    } catch (e) {
      throw new Error(`fiche : « reperes[${i}].motif » n'est pas une expression régulière (${(e as Error).message})`)
    }
    return { motif: m, libelle: typeof o['libelle'] === 'string' ? o['libelle'] : '' }
  })
  const et = d['etapes'] ?? {}
  if (typeof et !== 'object' || Array.isArray(et) || et === null)
    throw new Error('fiche : « etapes » doit associer une skill à un nom (brainstorming: Entretien)')
  const etapes: Record<string, string> = {}
  for (const [k, v] of Object.entries(et as Record<string, unknown>)) {
    if (typeof v !== 'string' || v.trim() === '') throw new Error(`fiche : « etapes.${k} » doit être un nom`)
    etapes[k] = v
  }
  return {
    nom: chaine(d['nom'], 'nom'),
    source: chaine(d['source'], 'source'),
    demarrer: demarrer as string[],
    onglets: {
      plan: chaine(onglets['plan'], 'onglets.plan'),
      journal: chaine(onglets['journal'], 'onglets.journal'),
    },
    exclure: exclure as string[],
    garder: garder as string[],
    progression,
    reperes,
    etapes,
    consignes: typeof d['consignes'] === 'string' ? d['consignes'] : '',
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
export function documentsDe(f: Fiche): DocumentFiche[] {
  const libelle = (motif: string): string => {
    const segs = motif.split('/').filter(Boolean)
    const mots = (segs.at(-1) ?? '').replace(/\.[^.]*$/, '').split(/[^\p{L}\d]+/u).filter((m) => m && !/^\d+$/.test(m))
    const brut = mots.length > 0 ? mots.join(' ') : ([...segs.slice(0, -1)].reverse().find((s) => !s.includes('*')) ?? motif).replace(/^\./, '').replace(/s$/, '')
    return brut.charAt(0).toUpperCase() + brut.slice(1)
  }
  return [
    { motif: f.onglets.plan, libelle: 'Plan', ...(f.progression ? { compter: f.progression.total } : {}) },
    ...f.garder.map((g) => ({ motif: g, libelle: libelle(g) })),
  ]
}

/**
 * Toutes les fiches du dépôt, par nom. Une fiche illisible est écartée et
 * signalée : elle ne doit pas empêcher les autres de servir.
 */
export function fiches(racine: string): Fiche[] {
  let noms: string[]
  try {
    noms = readdirSync(join(racine, 'fiches')).filter((n) => /\.ya?ml$/.test(n))
  } catch {
    return []
  }
  return noms
    .flatMap((n) => {
      try {
        return [lireFiche(readFileSync(join(racine, 'fiches', n), 'utf8'))]
      } catch (e) {
        console.log(`[atelier] fiche ${n} écartée :`, e instanceof Error ? e.message : String(e))
        return []
      }
    })
    .sort((a, b) => a.nom.localeCompare(b.nom))
}

export const fiche = (racine: string, nom: string): Fiche | null =>
  fiches(racine).find((f) => f.nom === nom) ?? null

/**
 * Le prompt système de la session d'un workflow : un socle court de l'atelier,
 * puis les consignes de la fiche.
 *
 * Le socle ne cite que les outils qui servent ici. `phase_done` appartient à la
 * mise au propre : le nommer inviterait le workflow à s'en servir.
 */
export function consigneDeSession(f: Fiche, gardeFous: string): string {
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
    `Tu suis le workflow « ${f.nom} ». Ses consignes ci-dessous l'emportent sur celles de ses skills.`,
    '',
    '═══ CONSIGNES DU WORKFLOW ═══',
    '',
    f.consignes.trim(),
    '',
    // En dernier, et au-dessus de tout le reste : ni le workflow ni ses skills
    // ne les lèvent.
    ...consigneGardeFous(gardeFous),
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
export function kickoffDeFiche(f: Fiche, type: TicketType): string {
  return [
    `Type du ticket : ${type}`,
    '',
    `Lis le ticket avec ticket_read, puis utilise dans l’ordre : ${f.demarrer.join(', ')}.`,
  ].join('\n')
}
