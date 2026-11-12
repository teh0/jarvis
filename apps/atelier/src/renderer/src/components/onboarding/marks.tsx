import { cn } from 'cn'
import { StateDot } from '@/components/ui/state-dot'
import { JarvisMark } from '@/components/ui/jarvis-mark'
import figmaLogo from '@/assets/brands/figma.svg'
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

/** Figma's mark in its five colours, as Figma draws it (its brand page): the one-colour icons lose what makes it Figma. */
export function FigmaLogo({ className }: { className?: string }): React.JSX.Element {
  return <img src={figmaLogo} alt="" aria-hidden className={cn('h-5 w-auto shrink-0', className)} />
}

/**
 * A service step's picture: my face and the service's mark, joined by a dotted line whose dots drift towards it while
 * it waits; connected, a line draws itself over them, and the mark's tile takes the check (onboarding.css).
 */
export function OnboardingLink({ brand, on }: { brand: React.ReactNode; on: boolean }): React.JSX.Element {
  return (
    <div aria-hidden className="onboarding-link flex items-center gap-2" data-on={on ? '' : undefined}>
      <JarvisMark size={44} />
      <svg viewBox="0 0 88 8" className="h-2 w-22 text-faint">
        <line className="onboarding-link-dots" x1="4" y1="4" x2="84" y2="4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeDasharray="0 8" />
        <line className="onboarding-link-fill text-success" x1="4" y1="4" x2="84" y2="4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
      <span className="relative flex size-11 items-center justify-center rounded-card border border-subtle bg-base-low [&>img]:h-6 [&>svg]:h-6 [&>svg]:w-auto">
        {brand}
        {on && (
          <span className="absolute -right-1.5 -bottom-1.5 flex size-5 items-center justify-center rounded-full border border-subtle bg-pane">
            <OnboardingTick delay={420} className="size-3" />
          </span>
        )}
      </span>
    </div>
  )
}
