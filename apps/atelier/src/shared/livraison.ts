import type { PrCi } from './pr.js'

/**
 * La livraison (décisions de .scratch/livraison) : un lot de tickets d'un
 * projet, mis en prod ensemble par une session qui suit le champ Livraison de
 * la fiche. Ce fichier tient ce qui se décide sans base ni écran.
 */

/** La vie d'une livraison. « T'attend » se lit aux questions en attente, pas ici. */
export type ReleaseState = 'running' | 'done' | 'failed'

export type ReleaseRow = {
  id: number
  project: string
  state: ReleaseState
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
type TicketToShip = { project: string; pr_state?: string; pr_ci?: PrCi }

/**
 * Pourquoi un ticket ne se coche pas, vide s'il se coche. Une PR fusionnée à la
 * main est déjà dans main : elle part d'office, on ne la coche ni ne la décoche.
 */
export function whyNotCheckable(
  t: TicketToShip,
  ctx: { checkedProject: string | null; releasingProjects: readonly string[] },
): string {
  if (ctx.releasingProjects.includes(t.project)) return 'Une livraison de ce projet est en cours.'
  if (t.pr_state === 'MERGED') return 'Déjà dans main : elle part avec la prochaine livraison.'
  if (ctx.checkedProject && ctx.checkedProject !== t.project) return 'Une livraison ne concerne qu’un projet.'
  if (t.pr_ci === 'red') return 'La CI de cette PR échoue.'
  if (t.pr_ci === 'running') return 'La CI de cette PR tourne encore.'
  return ''
}

/** « Livraison du 11 octobre » : une livraison se nomme par sa date. */
export function releaseName(date: string): string {
  const d = new Date(date)
  return `Livraison du ${d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}`
}

/** La clé du terminal d'une livraison, au format « id:phase » des sessions. */
export const RELEASE_TERMINAL_KEY = (id: number): string => `release-${id}:release`

/** L'identifiant du dossier d'une livraison (questions, réglages de session). */
export const RELEASE_FOLDER_ID = (id: number): string => `release-${id}`

/** Le numéro d'une livraison d'après la clé de son terminal, nul pour une autre session. */
export function releaseIdFromKey(key: string): number | null {
  const m = /^release-(\d+):release$/.exec(key)
  return m ? Number(m[1]) : null
}
