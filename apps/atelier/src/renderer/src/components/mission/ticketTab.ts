import type { TicketRow } from '../../../../shared/entities'

/** What a ticket's modal shows under its tabs: the ticket, its plan, its demo, its release. */
export type TicketTab = 'ticket' | 'plan' | 'demo' | 'release'

/**
 * The tab a ticket opens on, from where it stands (Theo, 2026-10-27): not started, the ticket; while it's planned,
 * coded and reviewed, the plan being carried out (the ticket while there is none yet); its demo and your test, the
 * demo; its release and once shipped, the release. A question it waits on you for opens where its step is.
 */
export function ticketTab(x: Pick<TicketRow, 'status' | 'step' | 'wait_kind' | 'plan'>): TicketTab {
  const status = x.status || 'upcoming'
  if (status === 'upcoming' || status === 'dropped') return 'ticket'
  if (status === 'shipped') return 'release'
  if (status === 'waiting' && x.wait_kind === 'test') return 'demo'
  if (status === 'waiting' && x.wait_kind === 'release') return 'release'
  switch (x.step) {
    case 'plan':
    case 'code':
    case 'review':
      return x.plan?.trim() ? 'plan' : 'ticket'
    case 'demo':
    case 'test':
      return 'demo'
    case 'release':
      return 'release'
    default:
      return 'ticket'
  }
}
