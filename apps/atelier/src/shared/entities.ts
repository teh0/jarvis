/**
 * Les rows de la base, déclarées une fois.
 *
 * Elles vivent ici plutôt que dans `main/base.ts` parce que plusieurs
 * traversent le pont vers l'interface. Et surtout : tant qu'un type était
 * écrit en `as { … }` à chaque requête, c'était une promesse et non une
 * vérification — renommer une column ne faisait rien dire à TypeScript, ça
 * cassait à l'exécution.
 */
import type { TicketType } from './templates.js'

/** Un project déclaré par l'user. Juste l'identité : le buffer est relu sur le disque. */
export type ProjectRow = {
  path: string
  slug: string
  name: string
  ajoute_le: string
}

/** Un relevé des connexions, pour l'historique. */
export type SurveyRow = {
  id: number
  fait_le: string
  projects: number
  servers: number
  en_clair: number
}

/**
 * Un ticket, du jour de sa capture à sa pull request. Il naît dans l'atelier et
 * n'arrive sur GitHub qu'à la onExit, comme trace.
 */
export type TicketRow = {
  id: string
  /** le path du project sur le disque */
  project: string
  slug: string
  type: TicketType
  title: string
  /** draft → redaction → pret ; la suite viendra avec les phases */
  state: TicketState
  /**
   * L'identifiant de la session Claude, imposé par l'atelier avant le
   * lancement. Il open `claude --resume <id>` et nomme la transcription sous
   * ~/.claude/projects/<dossier>/<id>.jsonl.
   */
  session: string
  cree_le: string
  maj_le: string
}

export type TicketState = 'draft' | 'redaction' | 'pret'

/** Ce qu'on fournit pour persist un ticket : le buffer est tenu par la base. */
export type TicketInput = Pick<TicketRow, 'id' | 'project' | 'slug' | 'type' | 'title' | 'state'>

export type SettingRow = { key: string; value: string }
