/**
 * L'état de gestion d'un ticket : ce que TOI tu as à faire dessus. Voir
 * docs/decisions/010-deux-etats-par-ticket.md.
 *
 * Il n'est jamais stocké. Il se lit sur des faits — la session du workflow
 * existe-t-elle, vit-elle, répond-elle, attend-elle une réponse — parce qu'une
 * colonne qui dépend de quelqu'un qui pense à changer une étiquette finit
 * toujours par mentir.
 */
import type { Progression } from './progression.js'

export type EtatGestion = 'a_faire' | 'en_cours' | 't_attend' | 'a_verifier'

/** Ce que le tableau montre d'un ticket : sa colonne, et où en est son workflow. */
export type Gestion = {
  etat: EtatGestion
  progression: Progression | null
  /** les sous-agents qui travaillent pour la session vivante du workflow */
  sousAgents: number
}

/**
 * Les quatre colonnes du tableau. Elles ne changent jamais, quel que soit le
 * workflow : ajouter une étape à un workflow n'ajoute pas de colonne.
 *
 * La teinte est un token d'état (docs/design/langage.md) : elle suit le thème,
 * et l'ambre garde son seul rôle dans tout l'atelier — ce qui attend une
 * décision de toi.
 */
export const COLONNES: { id: EtatGestion; title: string; tint: string }[] = [
  { id: 'a_faire', title: 'À faire', tint: 'var(--etat-neutre)' },
  { id: 'en_cours', title: 'En cours', tint: 'var(--etat-actif)' },
  { id: 't_attend', title: "T'attend", tint: 'var(--etat-attention)' },
  { id: 'a_verifier', title: 'À vérifier', tint: 'var(--etat-succes)' },
]

/** Les faits dont l'état se déduit, relevés par le processus principal. */
export type FaitsDeSession = {
  /** le ticket a-t-il une session de workflow, ouverte ou close ? */
  aUneSession: boolean
  /** sa session est-elle close (`ended_at`) ? */
  terminee: boolean
  /** son pseudo-terminal tourne-t-il ? */
  vivante: boolean
  /** est-elle en train de répondre (hooks UserPromptSubmit / Stop) ? */
  occupee: boolean
  /**
   * combien de sous-agents travaillent encore pour elle ? Lu dans sa
   * transcription : un sous-agent lancé en fond laisse la session au repos
   * pendant qu'il travaille, et sans ce fait le ticket disait « t'attend ».
   */
  sousAgents: number
  /** a-t-elle déjà répondu au moins une fois ? Sinon elle démarre */
  demarree: boolean
  /** une question attend-elle une réponse ? */
  question: boolean
  /** toutes les tâches du plan sont-elles finies, d'après le journal ? */
  travailFini: boolean
}

export function etatDeGestion(f: FaitsDeSession): EtatGestion {
  if (!f.aUneSession) return 'a_faire'
  // Avant tout le reste : une session qui pose une question est encore « en
  // plein tour » pour Claude Code, mais c'est toi qu'elle attend.
  if (f.question) return 't_attend'
  if (f.terminee) return 'a_verifier'
  // Une session interactive ne sort jamais d'elle-même : quand le workflow a
  // fini toutes ses tâches et rend la main, c'est la démo qui t'attend, pas une
  // question.
  const auTravail = f.occupee || f.sousAgents > 0
  if (f.travailFini && !auTravail) return 'a_verifier'
  // Vivante et au repos, mais un sous-agent travaille pour elle : elle attend
  // son rapport, pas toi.
  if (f.vivante) return auTravail || !f.demarree ? 'en_cours' : 't_attend'
  // Ouverte en base, terminal mort : une session en pause, qu'un clic reprend.
  return 't_attend'
}
