import { cn } from 'cn'
import { StateDot, type DotState } from './state-dot'
import type { Phase } from './row'

export type PillTone = 'neutral' | 'active' | 'attention' | 'success' | 'danger' | 'plain' | Phase

const TONE: Record<PillTone, string> = {
  neutral: 'bg-text-faint/18 text-subtle',
  active: 'bg-accent/18 text-accent-text',
  attention: 'bg-warning/18 text-warning-text',
  success: 'bg-success/18 text-success-text',
  danger: 'bg-danger/18 text-danger-text',
  // Not a state: a tag on the lifted ground (the quote waiting in the composer, a path).
  plain: 'bg-surface-higher text-default',
  // A ticket's phase at work, in the phase's colour (as its row's and its card's skin).
  plan: 'bg-phase-plan/18 text-phase-plan',
  implement: 'bg-phase-implement/18 text-phase-implement',
  review: 'bg-phase-review/18 text-phase-review',
  demo: 'bg-phase-demo/18 text-phase-demo',
  release: 'bg-phase-release/18 text-phase-release',
}

const DOT: Partial<Record<PillTone, DotState>> = { neutral: 'neutral', active: 'active', attention: 'attention', success: 'success', danger: 'danger' }

const SIZE = {
  sm: 'h-5 gap-1 px-2 text-small',
  md: 'h-6 gap-1.5 px-2.5 text-small',
} as const

/**
 * The kit's pill: a word on a faint ground of its tone, round, the state's dot before it when `dot` ('Waiting on you',
 * 'In progress', a lane's name), a small key in the logo's relief. 24 px; 20 px `sm` beside a title.
 */
export function Pill({ tone = 'neutral', dot = false, size = 'md', className, children, ...props }: React.ComponentProps<'span'> & { tone?: PillTone; dot?: boolean; size?: keyof typeof SIZE }): React.JSX.Element {
  return (
    <span data-slot="pill" className={cn('relief inline-flex w-fit shrink-0 items-center rounded-full font-medium whitespace-nowrap [&>svg]:size-3.5 [&>svg]:shrink-0', SIZE[size], TONE[tone], className)} {...props}>
      {dot && DOT[tone] && <StateDot state={DOT[tone]} />}
      {children}
    </span>
  )
}

/**
 * A number on its own: `alert`, what waits on you, white on red and round, '99+' past 99, nothing at zero; `quiet`,
 * how many there are, grey and mono in a carved well, nothing at zero unless `zero`. Both in the logo's relief.
 */
export function Count({ n, tone = 'quiet', zero = false, className }: { n: number; tone?: 'alert' | 'quiet'; zero?: boolean; className?: string }): React.JSX.Element | null {
  if (n <= 0 && !(zero && tone === 'quiet')) return null
  if (tone === 'alert')
    return <span className={cn('relief grid h-4 min-w-4 shrink-0 place-items-center rounded-full bg-danger px-1 text-small leading-none font-semibold text-strong tabular-nums', className)}>{n > 99 ? '99+' : n}</span>
  return <span className={cn('relief-sunken inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-md bg-input px-1.5 font-mono text-small text-muted tabular-nums', className)}>{n}</span>
}
