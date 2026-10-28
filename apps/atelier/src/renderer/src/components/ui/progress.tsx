import * as React from 'react'
import { cn } from 'cn'
import { Pressable } from './pressable'
import { Tooltip } from './tooltip'
import type { Phase } from './row'
import './skin.css'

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

type Share = {
  key: string
  value: number
  /** its owner's colour, `var(--chart-3)` */
  color: string
  /** what the kit's tooltip says over it */
  label: React.ReactNode
}

/**
 * The shares of a total on one slim line, 8 px: each its own small rounded tile in its colour, in the kit's relief, as
 * wide as its weight, 2 px apart; the kit's tooltip names the one hovered. A share of nothing is left out.
 */
export function ShareBar({ shares, className }: { shares: Share[]; className?: string }): React.JSX.Element {
  return (
    <span data-slot="share-bar" className={cn('flex h-2 gap-0.5', className)}>
      {shares
        .filter((s) => s.value > 0)
        .map((s) => (
          <Tooltip key={s.key} label={s.label} side="top">
            <i data-share={s.key} className="relief block h-full min-w-1 rounded-cell transition-opacity duration-120 hover:opacity-80" style={{ flexGrow: s.value, flexBasis: 0, backgroundColor: s.color }} />
          </Tooltip>
        ))}
    </span>
  )
}

/** A share's colour as a small tile, 8 px, as the bar draws it: the mark of its row in a legend. */
export function ShareSwatch({ color }: { color: string }): React.JSX.Element {
  return <i aria-hidden data-slot="share-swatch" className="relief block size-2 shrink-0 rounded-cell" style={{ backgroundColor: color }} />
}

/** held: its turn came and it waits on no one — a release grouped with others, later. */
export type StepState = 'done' | 'active' | 'attention' | 'held' | 'todo'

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
            s === 'held' && 'bg-text-faint',
            s === 'todo' && 'border border-strong bg-surface-highest',
          )}
        />
      ))}
    </span>
  )
}

const PHASE_FILL: Record<Phase, string> = { plan: 'bg-phase-plan/70', implement: 'bg-phase-implement/70', review: 'bg-phase-review/70', demo: 'bg-phase-demo/70', release: 'bg-phase-release/70' }

/**
 * A few stages as one line cut in equal segments, 6 px, 4 px apart, round: green passed, the one at work blue (or
 * in its `phases` colour, a band of light crossing it as a phase's skin, skin.css), amber still the one that waits
 * on you, a held one (a release grouped for later) a quiet grey, a faint track to come. No word under them: `labels` names each one in the kit's tooltip; with `onPick`
 * each is a button (its hit area 20 px high); `marked` sets the ones that go with what is open beside it on one soft plate
 * (a ticket's tab).
 */
export function Steps({
  steps,
  phases,
  labels,
  onPick,
  marked,
  className,
}: {
  steps: StepState[]
  phases?: (Phase | undefined)[]
  labels?: string[]
  onPick?: (k: number) => void
  marked?: boolean[]
  className?: string
}): React.JSX.Element {
  const bar = (s: StepState, k: number): React.JSX.Element => {
    const phase = s === 'active' ? phases?.[k] : undefined
    return (
      <i
        aria-hidden
        data-state={s}
        data-skin={phase}
        className={cn(
          'block h-1.5 w-full rounded-full transition-colors duration-120',
          s === 'done' && 'bg-success',
          s === 'active' && (phase ? cn('skin-sweep skin-strong', PHASE_FILL[phase]) : 'bg-accent'),
          s === 'attention' && 'bg-warning',
          s === 'held' && 'bg-text-faint/45',
          s === 'todo' && 'bg-text-strong/12',
        )}
      />
    )
  }
  if (!onPick && !labels)
    return (
      <span aria-hidden data-slot="steps" className={cn('flex gap-1', className)}>
        {steps.map((s, k) => <span key={k} className="flex flex-1">{bar(s, k)}</span>)}
      </span>
    )
  return (
    <span data-slot="steps" className={cn('flex gap-1', className)}>
      {steps.map((s, k) => {
        const cell = onPick ? (
          <Pressable
            aria-label={labels?.[k]}
            data-marked={marked?.[k] || undefined}
            onClick={() => onPick(k)}
            className={cn(
              // The marked ones share one soft plate, as the tab they go with: joined across the gap, round at its ends.
              '-mx-0.5 flex h-5 flex-1 items-center px-0.5 outline-none transition-colors duration-120 hover:[&>i]:opacity-80 focus-visible:ring-2 focus-visible:ring-accent/50',
              marked?.[k] ? 'bg-text-strong/6' : 'rounded-full',
              marked?.[k] && !marked?.[k - 1] && 'rounded-l-full',
              marked?.[k] && !marked?.[k + 1] && 'rounded-r-full',
            )}
          >
            {bar(s, k)}
          </Pressable>
        ) : (
          <span className="flex h-5 flex-1 items-center">{bar(s, k)}</span>
        )
        return labels?.[k] ? <Tooltip key={k} label={labels[k]} side="top">{cell}</Tooltip> : <React.Fragment key={k}>{cell}</React.Fragment>
      })}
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
