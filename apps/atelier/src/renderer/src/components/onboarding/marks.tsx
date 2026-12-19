import { useRef } from 'react'
import { cn } from 'cn'
import { t } from '../../../../shared/i18n'
import { StateDot } from '@/components/ui/state-dot'
import { JarvisMark } from '@/components/ui/jarvis-mark'
import { CardLight, useCardLight } from '@/components/ui/scene'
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
 * A state, small and quiet: what it is in grey (a version, 'Connected'), the check drawing itself once it is so; a dot
 * while I look; the amber dot and its word when it waits on you — the one colour of a page, where you act.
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
 * A service step's picture, at the page's top in the mascot's place: my face — its eyes on the pointer — and the
 * service's mark, joined by a dotted line whose dots drift towards it while it waits; connected, a line draws itself
 * over them and the mark's tile takes the check (onboarding.css).
 */
export function OnboardingLink({ brand, on }: { brand: React.ReactNode; on: boolean }): React.JSX.Element {
  return (
    <div aria-hidden className="onboarding-link flex items-center gap-2" data-on={on ? '' : undefined}>
      <JarvisMark size={40} className="scene-mascot" />
      <svg viewBox="0 0 88 8" className="h-2 w-22 text-faint">
        <line className="onboarding-link-dots" x1="4" y1="4" x2="84" y2="4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeDasharray="0 8" />
        <line className="onboarding-link-fill text-success" x1="4" y1="4" x2="84" y2="4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
      <span className="onboarding-link-tile relative flex size-10 items-center justify-center rounded-card border border-subtle bg-base-low [&>img]:h-5 [&>svg]:h-5 [&>svg]:w-auto">
        {brand}
        {on && (
          <span className="absolute -right-1.5 -bottom-1.5 flex size-5 items-center justify-center rounded-full border border-subtle bg-pane">
            <OnboardingTick delay={900} className="size-3" />
          </span>
        )}
      </span>
    </div>
  )
}

/** Where an account stands: being looked at, connected, or waiting on you. */
export type CardState = 'checking' | 'on' | 'off'

/**
 * An account, as a living card of the scene (its light under the pointer, its rim, its tilt): its picture, its name, a
 * grey line, and where it stands at its right. Each time what it shows changes (`face`) — the answer coming in, the
 * sign-in going through — its face turns over to the new one, as a card flipped. What to do waits under a rule.
 * On a work page (the settings): `flat`, its light and rim without tilt nor lift; `calm`, the face it opens on is just
 * there — only an answer coming later turns it over, the check still drawing itself; `actions` before its state, which keeps the card's right edge;
 * `flush`, what is under the rule laid as rows, edge to edge.
 */
export function AccountCard({
  face,
  before,
  name,
  detail,
  state,
  status,
  aside,
  actions,
  children,
  index = 0,
  flat = false,
  calm = false,
  flush = false,
}: {
  /** what the card shows, as a key: a change turns the card over */
  face: string
  before: React.ReactNode
  name: React.ReactNode
  detail?: React.ReactNode
  state: CardState
  /** the state's word, when it isn't 'Connected' */
  status?: string
  /** in the state's place, what the card holds at its right: a switch */
  aside?: React.ReactNode
  /** beside its state: what one does with the account ('Use', 'Reconnect') */
  actions?: React.ReactNode
  children?: React.ReactNode
  index?: number
  flat?: boolean
  calm?: boolean
  flush?: boolean
}): React.JSX.Element {
  const light = useCardLight<HTMLDivElement>()
  const first = useRef(face)
  const turn = !calm || face !== first.current
  // Its rise on the slot, its tilt on the card: two transforms that never fight.
  return (
    <div className="scene-rise" style={{ '--i': index } as React.CSSProperties}>
    <div ref={light.face} onPointerMove={light.onPointerMove} onPointerLeave={light.onPointerLeave} className="scene-card onboarding-card" data-state={state} data-flat={flat || undefined}>
      <CardLight />
      <div key={face} className={cn('onboarding-face relative flex min-h-18 items-center gap-4 px-5 py-4', turn && 'onboarding-flip')}>
        <span className="flex size-10 shrink-0 items-center justify-center [&>img]:h-6 [&>svg]:h-6 [&>svg]:w-auto">{before}</span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="truncate text-md font-medium text-strong">{name}</span>
          {/* A line cut at the card's edge; several lines (a warning and what to do) wrap, never cut mid-sentence. */}
          {detail && <span className={cn('text-xs text-muted', typeof detail === 'string' ? 'truncate' : 'min-w-0 text-pretty')}>{detail}</span>}
        </span>
        {actions && <span className="flex shrink-0 items-center gap-2">{actions}</span>}
        {aside ?? (state === 'on' ? (
          <span className="flex shrink-0 items-center gap-2 text-sm text-default">
            {status ?? t('gitHubAccount.connected')}
            <OnboardingTick delay={260} className="size-4" />
          </span>
        ) : (
          <OnboardingStatus state={state === 'checking' ? 'checking' : 'waiting'} label={status} />
        ))}
      </div>
      {children && (
        <div className={cn('relative flex flex-col border-t border-subtle', flush ? 'divide-y divide-subtle [&>[data-slot=row]]:rounded-none' : 'items-start gap-2 px-5 py-4')}>{children}</div>
      )}
    </div>
    </div>
  )
}
