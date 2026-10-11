/**
 * The open ticket's actions, for the ⌘K palette.
 *
 * The ticket declares them on every render; the palette reads them when it
 * opens. No shared React state: a list that changes on every keystroke in the
 * ticket has no business re-rendering the closed palette.
 */
export type TicketAction = {
  id: string
  name: string
  /** a Lucide icon name, resolved by the palette */
  icon: 'lancer' | 'arreter' | 'repondre' | 'copier' | 'session' | 'propre' | 'vue' | 'fermer' | 'scinder' | 'disposition' | 'pr'
  shortcut?: string
  run: () => void
}

export type TicketContext = {
  /** "BAS-1", for the group header */
  ident: string
  /** the ticket's worktree, to open in an editor */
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
