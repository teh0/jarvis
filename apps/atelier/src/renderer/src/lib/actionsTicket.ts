/**
 * Les actions du ticket ouvert, pour la palette ⌘K.
 *
 * Le ticket les déclare à chaque rendu ; la palette les lit au moment où on
 * l'ouvre. Pas d'état React partagé : une liste qui change à chaque frappe
 * dans le ticket n'a pas à refaire le rendu de la palette fermée.
 */
export type ActionTicket = {
  id: string
  nom: string
  /** le nom d'une icône Lucide, résolu par la palette */
  icone: 'lancer' | 'arreter' | 'repondre' | 'copier' | 'session' | 'propre' | 'vue' | 'fermer' | 'scinder' | 'disposition' | 'pr'
  raccourci?: string
  faire: () => void
}

export type ContexteTicket = {
  /** « BAS-1 », pour l'en-tête du groupe */
  ident: string
  /** le dossier du ticket, à ouvrir dans un éditeur */
  dossier: string
  actions: ActionTicket[]
}

let fournisseur: (() => ContexteTicket) | null = null

export function declarerTicket(f: (() => ContexteTicket) | null): void {
  fournisseur = f
}

export function ticketOuvert(): ContexteTicket | null {
  return fournisseur ? fournisseur() : null
}
