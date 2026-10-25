import type { MissionView } from '../../../shared/entities'
import type { DiscussionState } from '../../../shared/discussion'
import { shortId } from '../../../shared/format'
import { t } from '../../../shared/i18n'
import { missionLead } from '../MissionDashboard'

export type Mission = MissionView & { state: DiscussionState }

/** The groups of a project's missions, in the order the window lists them: what asks of you first, what moves, what is talked, what rests, what is done. */
export type Group = 'waiting' | 'working' | 'discussion' | 'paused' | 'done'
export const GROUPS: Group[] = ['waiting', 'working', 'discussion', 'paused', 'done']

/** Where a mission sits on the page: what it asks of you first, then what moves, then what is still talked, then what rests, then what is done. */
export function groupOf(m: Mission): Group {
  if (m.state === 'asks' || m.tickets.some((x) => x.status === 'waiting')) return 'waiting'
  if (m.status === 'done') return 'done'
  if (m.state === 'working' || m.status === 'running') return 'working'
  if (m.status === 'paused') return 'paused'
  return 'discussion'
}

/** What happens now, in one line: the question, the agent at work and its ticket, the brief while talked or at rest, or what shipped. */
export function nowOf(m: Mission, group: Group, projectName: string): string {
  if (group === 'waiting') {
    const x = m.tickets.find((y) => y.status === 'waiting')
    if (x?.wait_text) return `${shortId(projectName, x.number)} · ${x.wait_text}`
    return t('missions.now.asks')
  }
  if (group === 'working') {
    const run = m.runs.filter((r) => !r.ended_at && !r.parent).at(-1)
    const x = run ? m.tickets.find((y) => y.id === run.ticket) : m.tickets.find((y) => y.status === 'running')
    if (x) return `${shortId(projectName, x.number)} · ${x.step ? t(`mission.step.${x.step}` as Parameters<typeof t>[0]) : ''}${run?.description ? ` · ${run.description}` : ''}`
    return m.state === 'working' ? t('missions.now.thinking') : t('missions.now.between')
  }
  if (group === 'done') return t('missions.now.done', { count: m.tickets.filter((x) => x.status === 'shipped').length })
  return missionLead(m)
}

/** How many of a mission's tickets shipped, out of those kept: `n/m`. */
export function shippedOf(m: Pick<MissionView, 'tickets'>): { shipped: number; total: number } {
  const kept = m.tickets.filter((x) => x.status !== 'dropped')
  return { shipped: kept.filter((x) => x.status === 'shipped').length, total: kept.length }
}
