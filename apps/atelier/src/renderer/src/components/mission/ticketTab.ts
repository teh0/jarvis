import { TICKET_STEPS, type TicketRow } from '../../../../shared/entities'
import type { StepState } from '@/components/ui/progress'
import type { Phase } from '@/components/ui/row'

/** What a ticket's modal shows under its tabs: the ticket, its plan, its demo, its release. */
export type TicketTab = 'ticket' | 'plan' | 'demo' | 'release'

/**
 * The tab a ticket opens on, from where it stands (Theo, 2026-10-27): not started, the ticket; while it's planned,
 * coded and reviewed, the plan being carried out (the ticket while there is none yet); its demo and your test, the
 * demo; its release and once shipped, the release; ready (held for a grouped release), its demo, the proof. A question it waits on you for opens where its step is.
 */
export function ticketTab(x: Pick<TicketRow, 'status' | 'step' | 'wait_kind' | 'plan'>): TicketTab {
  const status = x.status || 'upcoming'
  if (status === 'upcoming' || status === 'dropped') return 'ticket'
  if (status === 'shipped') return 'release'
  if (status === 'ready') return 'demo'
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

/**
 * A ticket's six steps as its segmented bar draws them: the ones before its step passed, its step at work — amber only
 * when it asks the user (`asks`, shared/asks.ts) —, the rest to come. Ready, every step passed but the release, held
 * for the grouped release; a wait that asks nothing is held the same way, never amber.
 */
export function ticketSteps(x: Pick<TicketRow, 'status' | 'step'>, asks: boolean): StepState[] {
  const status = x.status || 'upcoming'
  if (status === 'shipped') return TICKET_STEPS.map(() => 'done')
  if (status === 'ready') return TICKET_STEPS.map((s) => (s === 'release' ? 'held' : 'done'))
  const at = x.step ? TICKET_STEPS.indexOf(x.step) : -1
  if (status === 'upcoming' || (status === 'dropped' && at < 0)) return TICKET_STEPS.map(() => 'todo')
  const now: StepState = status === 'waiting' ? (asks ? 'attention' : 'held') : status === 'running' ? 'active' : 'todo'
  return TICKET_STEPS.map((_, k) => (k < at ? 'done' : k === at ? now : 'todo'))
}

/** A ticket's step as the phase that colours it (its skin, its segment at work); your test reads as the demo's. */
export const STEP_PHASE: Partial<Record<string, Phase>> = { plan: 'plan', code: 'implement', review: 'review', demo: 'demo', test: 'demo', release: 'release' }
