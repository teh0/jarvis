import { cn } from 'cn'
import { StateDot } from '@/components/ui/state-dot'
import './onboarding.css'

/** A check that draws its stroke, `delay` ms after it shows (onboarding.css); drawn whole under reduced motion. */
export function OnboardingTick({ delay = 0, className }: { delay?: number; className?: string }): React.JSX.Element {
  return (
    <svg viewBox="0 0 16 16" aria-hidden className={cn('onboarding-tick size-3.5 shrink-0 text-success', className)} style={{ '--d': `${delay}ms` } as React.CSSProperties}>
      <path d="M3 8.5l3.2 3.2L13 4.8" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/**
 * A row's state, small and quiet at its right: what it is in grey (a version, 'Connected'), the check drawing itself
 * once it is so; a dot while I look; the amber dot and its word when it waits on you.
 */
export function OnboardingStatus({ state, label, mono = false, delay = 0 }: { state: 'done' | 'checking' | 'waiting'; label?: string; /** a fact of the machine: a version */ mono?: boolean; delay?: number }): React.JSX.Element {
  return (
    <span className={cn('flex shrink-0 items-center gap-2 text-xs', state === 'waiting' ? 'text-warning-text' : 'text-muted')}>
      {label && <span className={mono ? 'font-mono' : undefined}>{label}</span>}
      {state === 'done' ? (
        <OnboardingTick delay={delay} />
      ) : (
        <StateDot state={state === 'checking' ? 'active' : 'attention'} pulse={state === 'checking'} />
      )}
    </span>
  )
}
