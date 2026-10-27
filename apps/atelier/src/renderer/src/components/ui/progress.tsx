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
