import { useEffect, useState } from 'react'
import { cn } from 'cn'
import { SWEEP, angleOf, arcPath, pointAt, ticksOf, zoneAt, type Zone, type ZoneTone } from './arc'

const BAND: Record<ZoneTone, string> = { calm: 'stroke-text-strong/14', warning: 'stroke-warning/55', danger: 'stroke-danger/60' }
const FILL: Record<ZoneTone, string> = { calm: 'stroke-success/85', warning: 'stroke-warning/85', danger: 'stroke-danger/85' }
const DOT: Record<ZoneTone, string> = { calm: 'bg-success', warning: 'bg-warning', danger: 'bg-danger' }

/** Two sizes: the big dial of a dashboard and its small neighbours. */
const SIZE = {
  lg: { box: 200, zone: 3, band: 8, tick: 7, minor: true, step: 10, hub: 'size-5', pin: 'size-1.5' },
  sm: { box: 108, zone: 2, band: 5, tick: 4, minor: false, step: 25, hub: 'size-3', pin: 'size-1' },
} as const

const DEFAULT_ZONES: Zone[] = [
  { to: 80, tone: 'calm' },
  { to: 95, tone: 'warning' },
  { to: 100, tone: 'danger' },
]

/**
 * The kit's dial, as a car's speedometer: a 240° arc open at the bottom, its zones soft along it (calm, amber, red),
 * filled up to the value in the tone of the zone it is in, marks inside the arc, and a needle on a small plate in the
 * logo's relief. On mount the needle sweeps from 0 to its value with a spring that overshoots a little — at once for
 * whoever turned motion off. `children`: what reads under the hub, the value in words.
 */
export function Gauge({
  value,
  zones = DEFAULT_ZONES,
  size = 'lg',
  label,
  className,
  children,
}: {
  /** 0–100 */
  value: number
  zones?: Zone[]
  size?: keyof typeof SIZE
  /** what the dial measures, for screen readers */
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
  // The zones on a thin outer ring, the value on a thicker arc inside it.
  const outer = c - s.zone / 2 - 1
  const r = outer - s.zone / 2 - 3 - s.band / 2
  const height = Math.ceil(c + outer * Math.cos(Math.PI / 3) + s.zone / 2 + 2)
  const tone = zoneAt(value, zones)
  const v = Math.max(0, Math.min(100, value))
  const needle = r - s.band / 2 - s.tick - 3
  const inner = r - s.band / 2 - 3
  let from = 0
  const spring = 'transition-[transform,stroke-dasharray] duration-1000 ease-[cubic-bezier(0.34,1.4,0.5,1)] motion-reduce:transition-none'
  return (
    <div
      data-slot="gauge"
      data-tone={tone}
      role="meter"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(v)}
      aria-label={label}
      className={cn('relative shrink-0', className)}
      style={{ width: s.box, height }}
    >
      <svg width={s.box} height={height} viewBox={`0 0 ${s.box} ${height}`} aria-hidden className="block overflow-visible">
        <path d={arcPath(c, c, r, -SWEEP / 2, SWEEP / 2)} fill="none" strokeWidth={s.band} strokeLinecap="round" className="stroke-text-strong/8" />
        {zones.map((z) => {
          const d = arcPath(c, c, outer, angleOf(from) + (from > 0 ? 1 : 0), angleOf(z.to))
          from = z.to
          return <path key={z.to} data-zone={z.tone} d={d} fill="none" strokeWidth={s.zone} strokeLinecap="round" className={BAND[z.tone]} />
        })}
        <path
          data-slot="gauge-fill"
          d={arcPath(c, c, r, -SWEEP / 2, SWEEP / 2)}
          fill="none"
          strokeWidth={s.band}
          strokeLinecap="round"
          pathLength={100}
          strokeDasharray={`${shown ? Math.max(v, 0.01) : 0.01} 100`}
          className={cn(FILL[tone], spring)}
        />
        {ticksOf(s.step, s.minor).map((k) => {
          const a = pointAt(c, c, inner, angleOf(k.value))
          const b = pointAt(c, c, inner - (k.major ? s.tick : s.tick / 2), angleOf(k.value))
          return <line key={k.value} x1={a.x} y1={a.y} x2={b.x} y2={b.y} strokeWidth={k.major ? 1.5 : 1} strokeLinecap="round" className={k.major ? 'stroke-text-muted' : 'stroke-text-faint/60'} />
        })}
        <g data-slot="gauge-needle" className={spring} style={{ transform: `rotate(${shown ? angleOf(v) : angleOf(0)}deg)`, transformOrigin: `${c}px ${c}px` }}>
          <path d={`M ${c - 2.5} ${c} L ${c - 0.6} ${c - needle} L ${c + 0.6} ${c - needle} L ${c + 2.5} ${c} L ${c} ${c + needle * 0.14} Z`} className="fill-text-strong" />
        </g>
      </svg>
      <span aria-hidden className={cn('relief absolute grid -translate-1/2 place-items-center rounded-full bg-surface-highest', s.hub)} style={{ left: c, top: c }}>
        <i className={cn('rounded-full', s.pin, DOT[tone])} />
      </span>
      {children && (
        <div className="absolute inset-x-0 flex flex-col items-center text-center" style={{ top: c + (size === 'lg' ? 22 : 11) }}>
          {children}
        </div>
      )}
    </div>
  )
}
