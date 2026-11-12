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

/** What happens now, in one line: the question, the agent at work and its ticket, the brief while talked or at rest, or what shipped. */
export function nowOf(m: Mission, group: Group): string {
  if (group === 'waiting') {
    const x = ticketsAsking(m)[0]
    if (x?.wait_text) return `${missionTicketTag(m, x.id)} · ${x.wait_text}`
    return t('missions.now.asks')
  }
  if (group === 'working') {
    const run = m.runs.filter((r) => !r.ended_at && !r.parent).at(-1)
    const x = run ? m.tickets.find((y) => y.id === run.ticket) : m.tickets.find((y) => y.status === 'running')
    if (x) return `${missionTicketTag(m, x.id)} · ${x.step ? t(`mission.step.${x.step}` as Parameters<typeof t>[0]) : ''}${run?.description ? ` · ${run.description}` : ''}`
    return m.state === 'working' ? t('missions.now.thinking') : t('missions.now.between')
  }
  if (group === 'done') return t('missions.now.done', { count: m.tickets.filter((x) => x.status === 'shipped').length })
  return missionLead(m)
}

/** A mission's tickets shipped out of those it holds, the dropped ones aside: its ring's share. */
export function shippedOf(m: Mission): { shipped: number; total: number } {
  const kept = m.tickets.filter((x) => x.status !== 'dropped')
  return { shipped: kept.filter((x) => x.status === 'shipped').length, total: kept.length }
}

/**
 * A mission's line in its list, after its title: the ticket it is on — the one waiting on you, else the one at work —
 * by its tag and title and the step it is at, then its tickets shipped out of all; done, what shipped; a mission
 * without tickets yet, its brief.
 */
export function missionDetail(m: Mission, group: Group): string {
  const { shipped, total } = shippedOf(m)
  if (group === 'done') return t('lists.mission.shipped', { shipped, total })
  const run = m.runs.filter((r) => !r.ended_at && !r.parent).at(-1)
  const ticket = group === 'waiting' ? ticketsAsking(m)[0] : group === 'working' ? (run ? m.tickets.find((y) => y.id === run.ticket) : m.tickets.find((y) => y.status === 'running')) : undefined
  const on = ticket ? [`${missionTicketTag(m, ticket.id)} ${ticket.title}`.trim(), ticket.step ? t(`mission.step.${ticket.step}` as Parameters<typeof t>[0]) : ''].filter(Boolean).join(' · ') : ''
  if (total === 0) return on || plainText(missionLead(m))
  return [on, t('lists.mission.tickets', { shipped, total })].filter(Boolean).join(' · ')
}
