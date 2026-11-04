import type { MissionView, RunRow, TicketRow } from '../../../../shared/entities'
import type { MissionReleases, ReleaseStage, ShipmentWithTickets } from '../../../../shared/releases'
import type { TrailEvent } from '../../../../shared/trail'
import { t } from '../../../../shared/i18n'
import type { Ctx } from '@/components/mission/types'

/**
 * A sample mission, in the rows a real one is read from (shared/entities.ts): its map, five tickets
 * across every state, the agents it ran, what they changed, where it shipped — so the page shows the pieces of a
 * mission's window as they draw themselves, never a drawing of them. Its conversation, run for run: conversationSample.ts.
 */
export function sampleMission(): { mission: MissionView; ctx: Ctx; events: TrailEvent[]; files: { path: string; plus: number; minus: number; at: number }[]; releases: MissionReleases; plan: string } {
  const day = new Date()
  const at = (h: number, m: number, s = 0): string => new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m, s).toISOString()
  const project = '/Users/theo/Sites/basta'
  const folder = t('system.missionSample.folder')
  const ticket = (n: number, id: string, title: string, more: Partial<TicketRow>): TicketRow => ({
    id,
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
    created_at: at(9, 40),
    updated_at: at(13, 50),
    mission: 'm-preview',
    position: n,
    detail: 'precise',
    status: 'upcoming',
    step: '',
    ...more,
  })
  const tickets: TicketRow[] = [
    ticket(1, 't1', t('system.missionSample.t1'), { status: 'shipped', step: 'release', branch: 'feat/forfait', updated_at: at(11, 12), demo: { state: 'passed', ok: 3, total: 3 } }),
    ticket(2, 't2', t('system.missionSample.t2'), { status: 'running', step: 'code', plan: t('system.missionSample.plan'), branch: 'feat/jauge', updated_at: at(13, 58) }),
    ticket(3, 't3', t('system.missionSample.t3'), { body: t('system.missionSample.t3body'), status: 'waiting', step: 'test', wait_kind: 'test', wait_text: t('system.missionSample.t3wait'), plan: t('system.missionSample.plan'), branch: 'feat/carte-survol', updated_at: at(13, 21), demo: { state: 'passed', ok: 4, total: 4 } }),
    ticket(5, 't5', t('system.missionSample.t5'), { status: 'running', step: 'review', plan: t('system.missionSample.plan'), branch: 'feat/pourcentage', updated_at: at(13, 49) }),
    ticket(4, 't4', t('system.missionSample.t4'), { status: 'upcoming', detail: 'rough', updated_at: at(9, 40) }),
    // Built, reviewed and played, held for the release at the mission's end: it waits on no one.
    ticket(6, 't6', t('system.missionSample.t6'), { status: 'ready', step: 'release', wait_text: t('system.missionSample.t6ready'), plan: t('system.missionSample.plan'), branch: 'feat/gauge-colour', updated_at: at(12, 5), demo: { state: 'passed', ok: 2, total: 2 } }),
  ]
  const run = (id: string, more: Partial<RunRow>): RunRow => ({ id, session: 'preview', mission: 'm-preview', ticket: '', parent: '', step: '', agent: '', description: '', started_at: at(13, 0), ended_at: at(13, 10), outcome: 'done', summary: '', ...more })
  // The day, run by run: #1 in the morning — its review fails, its code goes again —, #3 at noon, then #5 and #2 at once.
  const runs: RunRow[] = [
    run('r8', { ticket: 't1', step: 'plan', agent: 'planner', description: t('system.missionSample.run8'), started_at: at(9, 53), ended_at: at(10, 2) }),
    run('r5', { ticket: 't1', step: 'code', agent: 'implementer', description: t('system.missionSample.run5'), started_at: at(10, 4), ended_at: at(10, 40) }),
    run('r4', { ticket: 't1', step: 'review', agent: 'reviewer', description: t('system.missionSample.run2'), started_at: at(10, 48), ended_at: at(10, 55), outcome: 'failed' }),
    run('r9', { ticket: 't1', step: 'code', agent: 'implementer', description: t('system.missionSample.run9'), started_at: at(10, 56), ended_at: at(11, 1) }),
    run('r10', { ticket: 't1', step: 'review', agent: 'reviewer', description: t('system.missionSample.run10'), started_at: at(11, 2), ended_at: at(11, 5) }),
    run('r11', { ticket: 't1', step: 'demo', agent: 'demo', description: t('system.missionSample.run11'), started_at: at(11, 5), ended_at: at(11, 10) }),
    run('r3', { ticket: 't3', step: 'plan', agent: 'planner', description: t('system.missionSample.run3'), started_at: at(12, 20), ended_at: at(12, 31) }),
    run('r12', { ticket: 't3', step: 'code', agent: 'implementer', description: t('system.missionSample.run12'), started_at: at(12, 32), ended_at: at(12, 50) }),
    run('r13', { ticket: 't3', step: 'review', agent: 'reviewer', description: t('system.missionSample.run13'), started_at: at(12, 52), ended_at: at(12, 59) }),
    run('r2', { ticket: 't3', step: 'demo', agent: 'demo', description: t('system.missionSample.run4'), started_at: at(13, 2), ended_at: at(13, 21) }),
    run('r7', { ticket: 't5', step: 'code', agent: 'implementer', description: t('system.missionSample.run7'), started_at: at(13, 22), ended_at: at(13, 47) }),
    run('r14', { ticket: 't2', step: 'plan', agent: 'planner', description: t('system.missionSample.run14'), started_at: at(13, 25), ended_at: at(13, 38) }),
    run('r1', { ticket: 't2', step: 'code', agent: 'implementer', description: t('system.missionSample.run1'), started_at: at(13, 41), ended_at: null, outcome: '' }),
    run('r6', { ticket: 't5', step: 'review', agent: 'reviewer', description: t('system.missionSample.run6'), started_at: at(13, 49), ended_at: null, outcome: '' }),
  ]
  const notes = [
    { kind: 'decision', text: t('system.missionSample.decision1'), at: at(12, 44) },
    { kind: 'learned', text: t('system.missionSample.learned1'), at: at(11, 30) },
    { kind: 'followup', text: t('system.missionSample.followup1'), at: at(10, 58) },
  ]
  const mission: MissionView = {
    id: 'm-preview',
    project,
    number: 3,
    session: 'preview',
    title: t('system.missionSample.title'),
    status: 'running',
    goal: '',
    brief: t('system.missionSample.brief'),
    decisions: '',
    learned: '',
    created_at: at(9, 38),
    updated_at: at(13, 58),
    go_at: at(9, 52),
    done_at: null,
    notes: JSON.stringify(notes),
    folder,
    branch: t('system.missionSample.branch'),
    tickets,
    runs,
  }
  const ctx: Ctx = { chatKey: '', project, projectName: 'Basta', cwd: folder, openInside: () => undefined }
  const events: TrailEvent[] = [
    { at: Date.parse(at(13, 52)), kind: 'command', file: '', agent: '', call: '', id: 'c1', command: 'pnpm test -- aiGauge', description: t('system.missionSample.run1now'), state: 'done', output: ' Tests  3 passed (3)' },
    { at: Date.parse(at(13, 55)), kind: 'edit', file: `${folder}/apps/atelier/src/renderer/src/components/bureau/aiGauge.tsx`, agent: '', call: '' },
  ]
  const files = [
    { path: 'apps/atelier/src/renderer/src/components/bureau/aiGauge.tsx', plus: 62, minus: 8, at: Date.parse(at(13, 55)) },
    { path: 'apps/atelier/src/renderer/src/components/bureau/aiGauge.test.tsx', plus: 58, minus: 0, at: Date.parse(at(13, 48)) },
    { path: 'apps/atelier/src/preload/index.ts', plus: 4, minus: 1, at: 0 },
  ]
  const stage = (key: string, label: string, position: number, gate: ReleaseStage['gate'] = 'auto'): ReleaseStage => ({ project, part: t('system.missionSample.partApp'), position, key, label, gate, irreversible: 0, retired: 0, updated_at: at(11, 0) })
  const stages = [stage('main', t('system.missionSample.stageMain'), 1), stage('staging', t('system.missionSample.stageStaging'), 2), stage('prod', t('system.missionSample.stageProd'), 3, 'person')]
  const shipment = (id: string, key: string, more: Partial<ShipmentWithTickets>): ShipmentWithTickets => ({ id, project, part: t('system.missionSample.partApp'), stage: key, state: 'done', ref: 'a41f2c9', rollout: null, proof: '', links: [], retries: null, session: 'preview', run: null, started_at: at(11, 0), updated_at: at(11, 4), ended_at: at(11, 4), tickets: ['t1'], ...more })
  const shipments = [
    shipment('s2', 'prod', { ref: 'build 412', state: 'done', proof: t('system.missionSample.proof2'), updated_at: at(11, 12), ended_at: at(11, 12), links: [{ kind: 'deploy', label: 'Vercel', url: 'https://vercel.com' }] }),
    shipment('s1', 'staging', { proof: t('system.missionSample.proof1'), links: [{ kind: 'ci', label: 'CI', url: 'https://github.com/theo/basta/actions/runs/412' }] }),
    shipment('s0', 'main', { proof: t('system.missionSample.proof0'), started_at: at(10, 56), updated_at: at(10, 58), ended_at: at(10, 58), links: [{ kind: 'pr', label: 'PR #214', url: 'https://github.com/theo/basta/pull/214' }] }),
  ]
  const releases: MissionReleases = {
    stages,
    shipments,
    cells: [
      { ticket: 't1', part: t('system.missionSample.partApp'), cells: [{ stage: 'main', state: 'done', shipment: 's0', rollout: null, ref: 'a41f2c9' }, { stage: 'staging', state: 'done', shipment: 's1', rollout: null, ref: 'a41f2c9' }, { stage: 'prod', state: 'done', shipment: 's2', rollout: null, ref: 'build 412' }], reached: 'prod', atLast: true },
      { ticket: 't3', part: t('system.missionSample.partApp'), cells: [{ stage: 'main', state: 'todo', shipment: null, rollout: null, ref: '' }, { stage: 'staging', state: 'todo', shipment: null, rollout: null, ref: '' }, { stage: 'prod', state: 'todo', shipment: null, rollout: null, ref: '' }], reached: null, atLast: false },
    ],
    summary: { waitingPerson: 0, waitingExternal: 0, running: 0, failed: 0, shipped: ['t1'] },
  }
  return { mission, ctx, events, files, releases, plan: t('system.missionSample.plan') }
}
