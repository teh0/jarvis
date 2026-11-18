// The end page's way to main, in one line: each step of putting the setup in the project, as it stands.
import { cn } from 'cn'
import { rowsOf, type ApplyRow, type ApplyStepId, type ApplyStepState } from '../../../../shared/applySteps'
import { SETUP_BRANCH } from '../../../../shared/discussion'
import { t } from '../../../../shared/i18n'
import { TriangleAlert } from '@/components/ui/icons'
import type { Apply } from '@/components/setup/useApply'
import { ArrivalTick, StepSpinner } from '@/components/setup/arrivalMarks'

/**
 * Where the end page's card stands: reading what goes, work left uncommitted, the form of a new repository, the pull
 * request to open, under way, stopped on a failure, the PR opened, merged on GitHub, main up to date on the Mac — or,
 * a new repository or kept on the Mac, done.
 */
export type HeroStage = 'reading' | 'dirty' | 'publish' | 'pr' | 'running' | 'failed' | 'opened' | 'merged' | 'updated' | 'done'

/** A step of the trail: its words, short, and where it stands. */
type Node = { id: string; label: string; state: ApplyStepState }

/** A step's key in the messages: the push of a pull request sends a branch, a new repository's sends the code. */
const keyOf = (a: Apply, row: ApplyRow): ApplyStepId | 'pushBranch' => (row.id === 'push' && (a.way ?? (a.preview?.remote ? 'pr' : 'publish')) === 'pr' ? 'pushBranch' : row.id)

/**
 * The steps from the setup's branch to the project's main: those of the way taken (all to do before it starts, all done
 * once its PR is known), then — a pull request — merged on GitHub, then main brought up to date on the Mac.
 */
export function trailOf(a: Apply, stage: HeroStage, updating: boolean): Node[] {
  const way = a.way ?? (a.preview?.remote ? 'pr' : 'publish')
  const known = stage === 'opened' || stage === 'merged' || stage === 'updated' || stage === 'done'
  const rows = a.rows.length > 0 ? a.rows : rowsOf(way)
  const base = a.preview?.base || 'main'
  const nodes: Node[] = rows.map((row) => ({ id: row.id, label: t(`setupEnd.trail.${keyOf(a, row)}`, { base }), state: known ? 'done' : row.state }))
  if (way !== 'pr') return nodes
  const merged = stage === 'merged' || stage === 'updated'
  return [
    ...nodes,
    { id: 'merged', label: t('setupEnd.trail.merged'), state: merged ? 'done' : 'todo' },
    { id: 'updated', label: t('setupEnd.trail.updated', { base }), state: stage === 'updated' ? 'done' : updating ? 'running' : 'todo' },
  ]
}

/** A step's mark: drawn tick, turning ring, the warning on a failure, a hollow dot to come. */
function TrailMark({ state, delay }: { state: ApplyStepState; delay: number }): React.JSX.Element {
  if (state === 'done') return <ArrivalTick delay={delay} />
  if (state === 'running') return <StepSpinner />
  if (state === 'failed') return <TriangleAlert className="size-3.5 text-danger-text" />
  return <span className="size-2 rounded-full border border-strong" aria-hidden />
}

/**
 * The trail in one line: a step its mark and its words, joined by a hairline that darkens once the step before it is
 * done; a step under the other when the page is narrow. Read as a list, live.
 */
export function ApplyTrail({ nodes }: { nodes: Node[] }): React.JSX.Element {
  return (
    <ol className="flex flex-col items-start gap-2 @min-2xl:flex-row @min-2xl:flex-wrap @min-2xl:items-center" aria-live="polite" aria-label={t('setupEnd.trail.label')}>
      {nodes.map((n, k) => (
        <li key={n.id} className="flex items-center gap-2">
          {k > 0 && <span aria-hidden className={cn('hidden h-px w-6 shrink-0 @min-2xl:block', nodes[k - 1].state === 'done' ? 'bg-text-muted' : 'bg-border-normal')} />}
          <span className="flex size-4 shrink-0 items-center justify-center">
            <TrailMark state={n.state} delay={120 + k * 120} />
          </span>
          <span className={cn('text-sm whitespace-nowrap', n.state === 'todo' ? 'text-faint' : n.state === 'failed' ? 'text-danger-text' : n.state === 'running' ? 'text-strong' : 'text-default')}>{n.label}</span>
        </li>
      ))}
    </ol>
  )
}

/** What the step at work is doing, or why the one that failed stopped — git's or GitHub's words under it. */
export function ApplyStatus({ a }: { a: Apply }): React.JSX.Element | null {
  const row = a.rows.find((r) => r.state === 'running' || r.state === 'failed')
  if (!row && !a.failure) return null
  const words = row ? t(`setupEnd.step.${keyOf(a, row)}.${row.state === 'failed' ? 'failed' : 'running'}`, { base: a.preview?.base || 'main', repo: `${a.owner}/${a.name}`, branch: SETUP_BRANCH }) : ''
  return (
    <div className="flex min-w-0 flex-col gap-1" role="status">
      {words && <span className={cn('text-sm', row?.state === 'failed' ? 'text-danger-text' : 'text-muted')}>{words}</span>}
      {row?.state === 'failed' && row.reason && <span className="font-mono text-xs break-words whitespace-pre-wrap text-muted">{row.reason}</span>}
      {a.failure && <span className="text-sm text-danger-text">{a.failure}</span>}
    </div>
  )
}
