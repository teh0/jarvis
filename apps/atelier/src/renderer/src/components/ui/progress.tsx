import { cn } from 'cn'

export type ProgressTone = 'default' | 'active' | 'attention' | 'success' | 'danger'

const FILL: Record<ProgressTone, string> = { default: 'bg-text-default', active: 'bg-accent', attention: 'bg-warning', success: 'bg-success', danger: 'bg-danger' }

const TRACK = {
  normal: 'bg-text-strong/12',
  // Nothing to measure yet.
  empty: 'bg-text-strong/4',
  // Nothing to measure any more: the reading has expired.
  expired: 'bg-warning/45',
} as const

/**
 * The kit's progress: a thin round line, 6 px, its fill in the default ink or a state's colour, sliding in 120 ms.
 * `value` fills one share (0–100); `parts` stacks several, each in its tone (a demo's steps passed, at work, failed).
 */
export function Progress({
  value = 0,
  tone = 'default',
  parts,
  track = 'normal',
  className,
}: {
  value?: number
  tone?: ProgressTone
  parts?: { value: number; tone: ProgressTone }[]
  track?: keyof typeof TRACK
  className?: string
}): React.JSX.Element {
  const clamp = (n: number): number => Math.max(0, Math.min(100, n))
  return (
    <span aria-hidden data-slot="progress" className={cn('flex h-1.5 overflow-hidden rounded-full', TRACK[track], className)}>
      {parts
        ? parts.map((p, k) => (p.value > 0 ? <i key={k} className={cn('block h-full shrink-0', FILL[p.tone])} style={{ width: `${clamp(p.value)}%` }} /> : null))
        : <i className={cn('block h-full shrink-0 rounded-full transition-[width] duration-120', FILL[tone])} style={{ width: `${clamp(value)}%` }} />}
    </span>
  )
}

export type StepState = 'done' | 'active' | 'attention' | 'todo'

/**
 * A sequence's stages as milestones on a progress line (a plan's tasks): a small dot at the middle of each one's share —
 * green passed, cyan with a soft ring the one at work, hollow to come —, the line filled green over what is done and cyan
 * up to the stage at work. `labels`: each dot's name, on hovering.
 */
export function Milestones({ steps, labels, className }: { steps: StepState[]; labels?: string[]; className?: string }): React.JSX.Element {
  const n = steps.length
  const done = steps.filter((s) => s === 'done').length
  const at = steps.findIndex((s) => s === 'active' || s === 'attention')
  const share = (k: number): number => (n > 0 ? (k / n) * 100 : 0)
  const parts: { value: number; tone: ProgressTone }[] = done === n ? [{ value: 100, tone: 'success' }] : [{ value: share(done), tone: 'success' }, { value: at >= 0 ? Math.max(0, share(at + 0.5) - share(done)) : 0, tone: 'active' }]
  return (
    <span data-slot="milestones" className={cn('relative flex h-3 items-center', className)}>
      <Progress parts={parts} className="h-1 w-full" />
      {steps.map((s, k) => (
        <i
          key={k}
          data-state={s}
          title={labels?.[k]}
          style={{ left: `${share(k + 0.5)}%` }}
          className={cn(
            'absolute top-1/2 size-2.5 -translate-1/2 rounded-full transition-colors duration-120',
            s === 'done' && 'bg-success',
            s === 'active' && 'size-3 bg-accent ring-3 ring-accent/25',
            s === 'attention' && 'size-3 bg-warning ring-3 ring-warning/25',
            s === 'todo' && 'border border-strong bg-surface-highest',
          )}
        />
      ))}
    </span>
  )
}

/** A few stages as one line cut in segments: green passed, blue or amber the one at work, hollow to come. */
export function Steps({ steps, className }: { steps: StepState[]; className?: string }): React.JSX.Element {
  return (
    <span aria-hidden data-slot="steps" className={cn('flex gap-0.5', className)}>
      {steps.map((s, k) => (
        <i
          key={k}
          data-state={s}
          className={cn(
            'h-1.5 flex-1 rounded-md transition-colors duration-120',
            s === 'done' && 'bg-success',
            s === 'active' && 'bg-accent',
            s === 'attention' && 'bg-warning',
            s === 'todo' && 'border border-text-faint opacity-60',
          )}
        />
      ))}
    </span>
  )
}

const STROKE: Record<ProgressTone, string> = { default: 'stroke-text-muted', active: 'stroke-accent', attention: 'stroke-warning', success: 'stroke-success', danger: 'stroke-danger' }
// The track takes the state's colour, faint, so the state reads even before the first share.
const RING_TRACK: Record<ProgressTone, string> = { default: 'stroke-text-strong/15', active: 'stroke-accent/30', attention: 'stroke-warning/30', success: 'stroke-success/30', danger: 'stroke-danger/30' }

/**
 * Progress as a small ring, for a row's mark (a mission in the side column: its tickets shipped out of all): a faint
 * track in its tone, the share drawn clockwise from the top over it; only the track while there is nothing to count.
 */
export function ProgressRing({ value, total, tone = 'default', size = 16, label, className }: { value: number; total: number; tone?: ProgressTone; size?: number; label?: string; className?: string }): React.JSX.Element {
  const share = total > 0 ? Math.max(0, Math.min(1, value / total)) * 100 : 0
  return (
    <svg data-slot="progress-ring" width={size} height={size} viewBox="0 0 16 16" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} className={cn('shrink-0 -rotate-90', className)}>
      <circle cx="8" cy="8" r="6" fill="none" strokeWidth="2" className={RING_TRACK[tone]} />
      {share > 0 && <circle cx="8" cy="8" r="6" fill="none" strokeWidth="2" strokeLinecap="round" pathLength={100} strokeDasharray={`${share} 100`} className={cn('transition-[stroke-dasharray] duration-120', STROKE[tone])} />}
    </svg>
  )
}
