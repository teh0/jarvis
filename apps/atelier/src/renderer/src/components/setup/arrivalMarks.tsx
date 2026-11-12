import { cn } from 'cn'
import './arrival.css'

/** A check that draws its stroke, `delay` ms after it shows (arrival.css); drawn whole under reduced motion. */
export function ArrivalTick({ delay = 0, className }: { delay?: number; className?: string }): React.JSX.Element {
  return (
    <svg viewBox="0 0 16 16" aria-hidden className={cn('arrival-tick size-3.5 shrink-0 text-success', className)} style={{ '--d': `${delay}ms` } as React.CSSProperties}>
      <path d="M3 8.5l3.2 3.2L13 4.8" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/** A step at work: a quarter of a ring turning on its faint track; still under reduced motion. */
export function StepSpinner({ className }: { className?: string }): React.JSX.Element {
  return (
    <svg viewBox="0 0 16 16" aria-hidden className={cn('size-3.5 shrink-0 text-strong', className)}>
      <circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" strokeOpacity="0.18" strokeWidth="1.8" />
      <path className="arrival-spin" d="M8 2a6 6 0 0 1 6 6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  )
}
