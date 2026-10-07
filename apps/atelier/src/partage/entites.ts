/**
 * Les lignes de la base, déclarées une fois.
 *
 * Elles vivent ici plutôt que dans `main/base.ts` parce que plusieurs
 * traversent le pont vers l'interface. Et surtout : tant qu'un type était
 * écrit en `as { … }` à chaque requête, c'était une promesse et non une
 * vérification — renommer une colonne ne faisait rien dire à TypeScript, ça
 * cassait à l'exécution.
 */
import type { TypeTicket } from './modeles.js'

/** Un projet déclaré par l'utilisateur. Juste l'identité : le reste est relu sur le disque. */
export type LigneProjet = {
  chemin: string
  slug: string
  nom: string
  ajoute_le: string
}

/** Un relevé des connexions, pour l'historique. */
export type LigneReleve = {
  id: number
  fait_le: string
  projets: number
  serveurs: number
  en_clair: number
}

/**
 * Un ticket, du jour de sa capture à sa pull request. Il naît dans l'atelier et
 * n'arrive sur GitHub qu'à la fin, comme trace.
 */
export type LigneTicket = {
  id: string
  /** le chemin du projet sur le disque */
  projet: string
  slug: string
  type: TypeTicket
  titre: string
  /** brouillon → redaction → pret ; la suite viendra avec les phases */
  etat: EtatTicket
  /**
   * L'identifiant de la session Claude, imposé par l'atelier avant le
   * lancement. Il ouvre `claude --resume <id>` et nomme la transcription sous
   * ~/.claude/projects/<dossier>/<id>.jsonl.
   */
  session: string
  cree_le: string
  maj_le: string
}

export type EtatTicket = 'brouillon' | 'redaction' | 'pret'

/** Ce qu'on fournit pour poser un ticket : le reste est tenu par la base. */
export type TicketAPoser = Pick<LigneTicket, 'id' | 'projet' | 'slug' | 'type' | 'titre' | 'etat'>

export type LigneReglage = { cle: string; valeur: string }
