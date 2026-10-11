/**
 * Les actions du ticket ouvert, pour la palette ⌘K.
 *
 * Le ticket les déclare à chaque rendu ; la palette les lit au moment où on
 * l'ouvre. Pas d'état React partagé : une liste qui change à chaque frappe
 * dans le ticket n'a pas à refaire le rendu de la palette fermée.
 */
export type TicketAction = {
  id: string
  name: string
  /** le nom d'une icône Lucide, résolu par la palette */
  icon: 'lancer' | 'arreter' | 'repondre' | 'copier' | 'session' | 'propre' | 'vue' | 'fermer' | 'scinder' | 'disposition' | 'pr'
  shortcut?: string
  run: () => void
}

export type TicketContext = {
  /** « BAS-1 », pour l'en-tête du groupe */
  ident: string
  /** le dossier du ticket, à ouvrir dans un éditeur */
  worktree: string
  actions: TicketAction[]
}

let provider: (() => TicketContext) | null = null

export function registerTicket(f: (() => TicketContext) | null): void {
  provider = f
}

export function currentTicket(): TicketContext | null {
  return provider ? provider() : null
}
