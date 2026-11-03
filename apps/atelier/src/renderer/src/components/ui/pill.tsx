import { cn } from 'cn'
import { StateDot, type DotState } from './state-dot'
import type { Phase } from './row'

export type PillTone = 'neutral' | 'active' | 'attention' | 'success' | 'danger' | 'plain' | Phase

const TONE: Record<PillTone, string> = {
  neutral: 'border border-subtle text-subtle',
  active: 'border border-subtle text-default',
  attention: 'border border-subtle text-default',
  success: 'border border-subtle text-default',
  danger: 'border border-subtle text-default',
  // Not a state: a tag on the lifted ground (the quote waiting in the composer, a path).
  plain: 'bg-surface-higher text-default',
  // A ticket's phase at work, its word in the phase's colour (as its row's and its card's skin).
  plan: 'border border-subtle text-phase-plan',
  implement: 'border border-subtle text-phase-implement',
  review: 'border border-subtle text-phase-review',
  demo: 'border border-subtle text-phase-demo',
  release: 'border border-subtle text-phase-release',
}

/** Without its dot, a state's pill says its state in its ink. */
const INK: Partial<Record<PillTone, string>> = { active: 'text-accent-text', attention: 'text-warning-text', success: 'text-success-text', danger: 'text-danger-text' }

const DOT: Partial<Record<PillTone, DotState>> = { neutral: 'neutral', active: 'active', attention: 'attention', success: 'success', danger: 'danger' }

const SIZE = {
  sm: 'h-5 gap-1 px-2 text-xs',
  md: 'h-6 gap-1.5 px-2.5 text-xs',
} as const

/**
 * The kit's pill, as Linear's: a word in a hairline, round, the colour carried by the state's dot before it when `dot`
 * ('Waiting on you', 'In progress', a lane's name) — a state's pill without its dot keeps its tone's ink. 24 px; 20 px
 * `sm` beside a title.
 */
export function Pill({ tone = 'neutral', dot = false, size = 'md', className, children, ...props }: React.ComponentProps<'span'> & { tone?: PillTone; dot?: boolean; size?: keyof typeof SIZE }): React.JSX.Element {
  return (
    <span data-slot="pill" className={cn('inline-flex w-fit shrink-0 items-center rounded-full font-medium whitespace-nowrap [&>svg]:size-3.5 [&>svg]:shrink-0', SIZE[size], TONE[tone], !dot && INK[tone], className)} {...props}>
      {dot && DOT[tone] && <StateDot state={DOT[tone]} />}
      {children}
    </span>
  )
}

/**
 * A number on its own: `alert`, what waits on you, white on red and round, '99+' past 99, nothing at zero; `quiet`,
 * how many there are, grey and mono on the field's ground, nothing at zero unless `zero`. Both flat.
 */
export function Count({ n, tone = 'quiet', zero = false, className }: { n: number; tone?: 'alert' | 'quiet'; zero?: boolean; className?: string }): React.JSX.Element | null {
  if (n <= 0 && !(zero && tone === 'quiet')) return null
  if (tone === 'alert')
    return <span className={cn('grid h-4 min-w-4 shrink-0 place-items-center rounded-full bg-danger px-1 text-xs leading-none font-semibold text-strong tabular-nums', className)}>{n > 99 ? '99+' : n}</span>
  return <span className={cn('inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-md bg-input px-1.5 font-mono text-xs text-muted tabular-nums', className)}>{n}</span>
}
