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
import type { FaitsDemo } from './demo.js'

export type EtatGestion = 'a_faire' | 'en_cours' | 't_attend' | 'a_verifier'

/** Ce que le tableau montre d'un ticket : sa colonne, et où en est son workflow. */
export type Gestion = {
  etat: EtatGestion
  progression: Progression | null
  /** les sous-agents qui travaillent pour la session vivante du workflow */
  sousAgents: number
  /** ce que la démo du ticket en dit ; nul pour un ticket sans démo (décision 015) */
  demo: FaitsDemo | null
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
  /**
   * La démo du ticket (décision 015). Absente, l'état se lit comme avant la
   * démo : le code fini suffit à « à vérifier ». C'est aussi ce qui dit si le
   * workflow a fini, pour mettre la démo en file.
   */
  demo?: Pick<FaitsDemo, 'etat'> | null
}

export function etatDeGestion(f: FaitsDeSession): EtatGestion {
  if (!f.aUneSession) return 'a_faire'
  // Avant tout le reste : une session qui pose une question est encore « en
  // plein tour » pour Claude Code, mais c'est toi qu'elle attend. La démo
  // aussi pose ses questions (la fiche du projet, au premier besoin).
  if (f.question) return 't_attend'
  const demo = f.demo?.etat ?? 'aucune'
  // La démo qui attend ou tourne : l'IA travaille encore, même si le workflow,
  // lui, a rendu la main. Bloquée ou ratée deux fois : c'est toi.
  if (demo === 'en_file' || demo === 'en_cours') return 'en_cours'
  if (demo === 't_attend' || demo === 'au_repos') return 't_attend'
  const avant = etatSansDemo(f)
  if (avant === 'en_cours') return 'en_cours'
  // « À vérifier » seulement quand la démo est passée : le code fini n'est
  // plus une preuve, c'est ce qui la déclenche.
  if (demo === 'passee') return 'a_verifier'
  if (demo === 'a_venir' || demo === 'retour_code') return 'en_cours'
  return avant
}

/** L'état tel qu'il se lisait avant la démo : la session du workflow seule. */
export function etatSansDemo(f: FaitsDeSession): EtatGestion {
  if (!f.aUneSession) return 'a_faire'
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
