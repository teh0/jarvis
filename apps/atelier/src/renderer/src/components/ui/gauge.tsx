import { useEffect, useState } from 'react'
import { cn } from 'cn'
import { GAUGE_ZONES, pointAt, zoneAt, type Zone, type ZoneTone } from './arc'
import './gauge.css'

/** Each zone's ink: the stroke and the fill draw in it (calm cyan, amber, red). */
const INK: Record<ZoneTone, string> = { calm: 'text-accent', warning: 'text-warning', danger: 'text-danger' }

/** Two sizes: the gauge that leads a card and its small neighbours; `line`, the stroke's width. */
const SIZE = {
  lg: { box: 184, line: 10 },
  sm: { box: 100, line: 6 },
} as const

/** How far the arc turns: 240°, its opening at the bottom (0° straight up). */
const SWEEP = 240

/**
 * The kit's gauge (Theo, 2026-10-29: the cells « pas très joli en fin de compte », the fine line chosen): one smooth
 * stroke along a 240° arc open at the bottom, rounded at its ends, the used share drawn over a faint track in the tone of
 * its zone with a soft glow of it. On mount the share grows from nothing, at once for whoever turned motion off.
 * `children`: what reads in its middle, the value in words.
 */
export function Gauge({
  value,
  zones = GAUGE_ZONES,
  size = 'lg',
  label,
  className,
  children,
}: {
  /** 0–100 */
  value: number
  zones?: Zone[]
  size?: keyof typeof SIZE
  /** what the gauge measures, for screen readers */
  label?: string
  className?: string
  children?: React.ReactNode
}): React.JSX.Element {
  const s = SIZE[size]
  const [shown, setShown] = useState(false)
  useEffect(() => {
    const frame = requestAnimationFrame(() => setShown(true))
    return () => cancelAnimationFrame(frame)
  }, [])
  const c = s.box / 2
  const r = c - s.line / 2 - 2
  const height = Math.ceil(c + r * Math.cos(Math.PI / 3) + s.line / 2 + 2)
  const from = pointAt(c, c, r, -SWEEP / 2)
  const to = pointAt(c, c, r, SWEEP / 2)
  const arc = `M${from.x} ${from.y}A${r} ${r} 0 1 1 ${to.x} ${to.y}`
  const tone = zoneAt(value, zones)
  const share = Math.max(0, Math.min(100, value))
  return (
    <div
      data-slot="gauge"
      data-tone={tone}
      role="meter"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(share)}
      aria-label={label}
      className={cn('relative shrink-0', INK[tone], className)}
      style={{ width: s.box, height }}
    >
      <svg aria-hidden width={s.box} height={height} viewBox={`0 0 ${s.box} ${height}`} className="absolute inset-0 overflow-visible">
        <path d={arc} pathLength={100} fill="none" strokeWidth={s.line} strokeLinecap="round" className="stroke-text-strong/10" />
        {share > 0 && (
          <path
            data-slot="gauge-share"
            d={arc}
            pathLength={100}
            fill="none"
            stroke="currentColor"
            strokeWidth={s.line}
            strokeLinecap="round"
            strokeDasharray={`${shown ? share : 0} 100`}
            className="gauge-glow transition-[stroke-dasharray] duration-600 ease-out motion-reduce:transition-none"
          />
        )}
      </svg>
      {children && (
        <div className="absolute inset-x-0 flex -translate-y-1/2 flex-col items-center text-center" style={{ top: c + (size === 'lg' ? 10 : 4) }}>
          {children}
        </div>
      )}
    </div>
  )
}

/**
 * The gauge laid in a line, for a bar (the user bar's AI): a 4 px track with rounded ends, the share filled in its tone
 * with the same soft glow — growing from nothing as it comes, then filling or emptying smoothly as the share moves.
 * `expired`: nothing to measure any more, the track tinted amber.
 */
export function Meter({ value, tone = 'calm', expired = false, className }: { value: number; tone?: ZoneTone; expired?: boolean; className?: string }): React.JSX.Element {
  const share = Math.max(0, Math.min(100, value))
  return (
    <span aria-hidden data-slot="meter" data-tone={tone} className={cn('block h-1 w-14 overflow-hidden rounded-full', expired ? 'bg-warning/35' : 'bg-text-strong/10', INK[tone], className)}>
      <span className="gauge-glow meter-fill block h-full rounded-full bg-current transition-[width] duration-600 ease-out motion-reduce:transition-none" style={{ width: `${share}%` }} />
    </span>
  )
}
