import { cn } from 'cn'

export type DotState = 'neutral' | 'idle' | 'todo' | 'active' | 'attention' | 'success' | 'danger'

const STATE: Record<DotState, string> = {
  neutral: 'bg-text-faint',
  // Not started yet: barely there.
  idle: 'bg-text-strong/12',
  todo: 'border border-text-faint',
  active: 'bg-accent',
  attention: 'bg-warning',
  success: 'bg-success',
  danger: 'bg-danger',
}

const SIZE = { sm: 'size-1.5', md: 'size-2', lg: 'size-2.5' } as const

/**
 * The kit's state dot: blue at work, amber waiting on you, green done, red failed, grey otherwise. 6 px in a row of
 * text, 8 px beside a title, 10 px leading a big row. `pulse` while something runs, `ping` for a halo that widens
 * slowly round a face at work (still under reduced motion). Its colour settles in 120 ms when a state ends.
 */
export function StateDot({ state, size = 'sm', pulse = false, className }: { state: DotState; size?: keyof typeof SIZE; pulse?: boolean | 'ping'; className?: string }): React.JSX.Element {
  const dot = (
    <i
      aria-hidden
      data-state={state}
      className={cn('block shrink-0 rounded-full transition-colors duration-120', SIZE[size], STATE[state], pulse === true && 'animate-pulse motion-reduce:animate-none', pulse !== 'ping' && className)}
    />
  )
  if (pulse !== 'ping') return dot
  return (
    <span aria-hidden className={cn('relative grid shrink-0 place-items-center', className)}>
      <i className={cn('absolute animate-ping rounded-full opacity-40 [animation-duration:2.4s] motion-reduce:hidden', SIZE[size], STATE[state])} />
      {dot}
    </span>
  )
}
