import type { MissionView } from '../../../shared/entities'
import type { DiscussionState } from '../../../shared/discussion'
import { missionTicketTag } from '../../../shared/missionNumber'
import { ticketsAsking } from '../../../shared/asks'
import { t } from '../../../shared/i18n'
import { plainText } from '../../../shared/format'
import { missionLead } from '@/components/mission/notes'

export type Mission = MissionView & { state: DiscussionState }

/** The groups of a project's missions, in the order the window lists them: what asks of you first, what moves, what is talked, what rests, what is done. */
export type Group = 'waiting' | 'working' | 'discussion' | 'paused' | 'done'
export const GROUPS: Group[] = ['waiting', 'working', 'discussion', 'paused', 'done']

/** Where a mission sits on the page: what it asks of you first, then what moves, then what is still talked, then what rests, then what is done. */
export function groupOf(m: Mission): Group {
  // Paused, the person said stop: nothing of it waits on them until they say go again (main/index.ts, home:read).
  if (m.status === 'paused') return 'paused'
  if (m.state === 'asks' || ticketsAsking(m).length > 0) return 'waiting'
  if (m.status === 'done') return 'done'
  if (m.state === 'working' || m.status === 'running') return 'working'
  return 'discussion'
}

/** How many things a mission asks of you, as its row counts them: what Home says waits, its own ask at least; a paused one, nothing. */
export const missionWaits = (m: Mission, waitingOn: (session: string) => number): number =>
  m.status === 'paused' ? 0 : Math.max(waitingOn(m.session), groupOf(m) === 'waiting' ? 1 : 0)

/** A mission's tickets shipped out of those it holds, the dropped ones aside: its ring's share. */
export function shippedOf(m: Mission): { shipped: number; total: number } {
  const kept = m.tickets.filter((x) => x.status !== 'dropped')
  return { shipped: kept.filter((x) => x.status === 'shipped').length, total: kept.length }
}

/**
 * What a mission is on right now, in a line: the ticket it is on — the one waiting on you, else the one at work — by
 * its tag and title and the step it is at; without one, its brief (a mission still talked, or resting). Done: nothing.
 */
export function missionNow(m: Mission, group: Group): string {
  if (group === 'done') return ''
  const run = m.runs.filter((r) => !r.ended_at && !r.parent).at(-1)
  const ticket = group === 'waiting' ? ticketsAsking(m)[0] : group === 'working' ? (run ? m.tickets.find((y) => y.id === run.ticket) : m.tickets.find((y) => y.status === 'running')) : undefined
  const on = ticket ? [`${missionTicketTag(m, ticket.id)} ${ticket.title}`.trim(), ticket.step ? t(`mission.step.${ticket.step}` as Parameters<typeof t>[0]) : ''].filter(Boolean).join(' · ') : ''
  return on || plainText(missionLead(m))
}

/**
 * A mission's line in its list, after its title: what it is on (`missionNow`), then its tickets shipped out of all;
 * done, what shipped; a mission without tickets yet, its brief.
 */
export function missionDetail(m: Mission, group: Group): string {
  const { shipped, total } = shippedOf(m)
  if (group === 'done') return t('lists.mission.shipped', { shipped, total })
  const now = missionNow(m, group)
  if (total === 0) return now
  const brief = plainText(missionLead(m))
  return [now === brief ? '' : now, t('lists.mission.tickets', { shipped, total })].filter(Boolean).join(' · ')
}
