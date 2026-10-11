import type { CiPR } from './pr.js'

/**
 * La livraison (décisions de .scratch/livraison) : un lot de tickets d'un
 * projet, mis en prod ensemble par une session qui suit le champ Livraison de
 * la fiche. Ce fichier tient ce qui se décide sans base ni écran.
 */

/** La vie d'une livraison. « T'attend » se lit aux questions en attente, pas ici. */
export type EtatLivraison = 'running' | 'done' | 'failed'

export type LivraisonRow = {
  id: number
  project: string
  state: EtatLivraison
  /** facultatif : un projet sans numéro de version n'en a pas */
  version: string
  session: string
  /** le dossier de travail de la livraison, supprimé à la fin */
  worktree: string
  /** pourquoi elle a échoué, ou s'est arrêtée */
  reason: string
  created_at: string
  ended_at: string | null
}

/** Ce qu'un ticket à livrer doit dire pour qu'on sache s'il peut partir. */
type TicketALivrer = { project: string; pr_etat?: string; pr_ci?: CiPR }

/**
 * Pourquoi un ticket ne se coche pas, vide s'il se coche. Une PR fusionnée à la
 * main est déjà dans main : elle part d'office, on ne la coche ni ne la décoche.
 */
export function pourquoiPasCochable(
  t: TicketALivrer,
  ctx: { projetCoche: string | null; projetsQuiLivrent: readonly string[] },
): string {
  if (ctx.projetsQuiLivrent.includes(t.project)) return 'Une livraison de ce projet est en cours.'
  if (t.pr_etat === 'MERGED') return 'Déjà dans main : elle part avec la prochaine livraison.'
  if (ctx.projetCoche && ctx.projetCoche !== t.project) return 'Une livraison ne concerne qu’un projet.'
  if (t.pr_ci === 'red') return 'La CI de cette PR échoue.'
  if (t.pr_ci === 'running') return 'La CI de cette PR tourne encore.'
  return ''
}

/** « Livraison du 11 octobre » : une livraison se nomme par sa date. */
export function nomDeLivraison(date: string): string {
  const d = new Date(date)
  return `Livraison du ${d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}`
}

/** La clé du terminal d'une livraison, au format « id:phase » des sessions. */
export const CLE_LIVRAISON = (id: number): string => `livraison-${id}:livraison`

/** L'identifiant du dossier d'une livraison (questions, réglages de session). */
export const DOSSIER_LIVRAISON = (id: number): string => `livraison-${id}`

/** Le numéro d'une livraison d'après la clé de son terminal, nul pour une autre session. */
export function idDeCle(cle: string): number | null {
  const m = /^livraison-(\d+):livraison$/.exec(cle)
  return m ? Number(m[1]) : null
}
