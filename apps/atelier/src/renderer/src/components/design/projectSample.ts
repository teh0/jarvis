import type { RunRow, TicketRow } from '../../../../shared/entities'
import { t } from '../../../../shared/i18n'
import type { Mission } from '../../lib/missions'

/**
 * A project's missions for the System page, in the rows a real list is read from (MissionView and the discussion's
 * state): five missions, one in each state the window groups them by — one that waits on you, one at work, one
 * talked, one at rest, one done —, so the page shows the window as it draws itself. Beside missionSample.ts.
 */
export function sampleProject(): { name: string; branch: string; missions: Mission[] } {
  const day = new Date()
  const at = (h: number, m: number): string => new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m).toISOString()
  const ago = (days: number, h = 10): string => new Date(day.getFullYear(), day.getMonth(), day.getDate() - days, h, 0).toISOString()
  const project = '/Users/theo/Sites/basta'
  const ticket = (mission: string, n: number, title: string, more: Partial<TicketRow>): TicketRow => ({
    id: `${mission}-t${n}`,
    project,
    slug: 'basta',
    type: 'feature',
    title,
    phase: 'ready',
    prs: [],
    branch: '',
    worktree: '',
    body: '',
    request: '',
    session: '',
    number: n,
    created_at: at(9, 0),
    updated_at: at(9, 0),
    mission,
    position: n,
    detail: 'precise',
    status: 'upcoming',
    step: '',
    ...more,
  })
  const run = (mission: string, ticket: string, description: string): RunRow => ({ id: `${mission}-r1`, session: mission, mission, ticket, parent: '', step: 'code', agent: 'implementer', description, started_at: at(13, 41), ended_at: null, outcome: '', summary: '' })
  const mission = (id: string, number: number, title: string, more: Partial<Mission>): Mission => ({
    id,
    project,
    number,
    session: id,
    title,
    status: 'running',
    goal: '',
    brief: '',
    decisions: '',
    learned: '',
    created_at: ago(3),
    updated_at: at(13, 50),
    go_at: ago(3),
    done_at: null,
    notes: '[]',
    folder: '',
    branch: '',
    tickets: [],
    runs: [],
    state: '',
    ...more,
  })
  const missions: Mission[] = [
    mission('m1', 1, t('system.projectSample.m1'), {
      updated_at: at(13, 21),
      tickets: [
        ticket('m1', 1, t('system.projectSample.m1'), { status: 'shipped', step: 'release' }),
        ticket('m1', 2, t('system.projectSample.m1'), { status: 'shipped', step: 'release' }),
        ticket('m1', 3, t('system.projectSample.m1'), { status: 'waiting', step: 'test', wait_kind: 'test', wait_text: t('system.projectSample.m1wait') }),
      ],
    }),
    mission('m2', 2, t('system.projectSample.m2'), {
      state: 'working',
      updated_at: at(13, 58),
      tickets: [ticket('m2', 1, t('system.projectSample.m2'), { status: 'shipped', step: 'release' }), ticket('m2', 2, t('system.projectSample.m2'), { status: 'running', step: 'code' }), ticket('m2', 3, t('system.projectSample.m2'), {})],
      runs: [run('m2', 'm2-t2', t('system.projectSample.m2run'))],
    }),
    mission('m3', 3, t('system.projectSample.m3'), { status: 'discussion', brief: t('system.projectSample.m3brief'), go_at: null, updated_at: at(11, 5) }),
    mission('m4', 4, t('system.projectSample.m4'), { status: 'paused', brief: t('system.projectSample.m4brief'), updated_at: ago(2, 17), tickets: [ticket('m4', 1, t('system.projectSample.m4'), {}), ticket('m4', 2, t('system.projectSample.m4'), {})] }),
    mission('m5', 5, t('system.projectSample.m5'), {
      status: 'done',
      done_at: ago(6, 18),
      updated_at: ago(6, 18),
      tickets: [ticket('m5', 1, t('system.projectSample.m5'), { status: 'shipped' }), ticket('m5', 2, t('system.projectSample.m5'), { status: 'shipped' }), ticket('m5', 3, t('system.projectSample.m5'), { status: 'shipped' })],
    }),
  ]
  return { name: 'Basta', branch: t('system.projectSample.branch'), missions }
}
