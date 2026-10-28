import { useEffect, useState } from 'react'
import { cn } from 'cn'
import { GAUGE_ZONES, cellAngles, litCells, pointAt, zoneAt, type Zone, type ZoneTone } from './arc'

const LIT: Record<ZoneTone, string> = { calm: 'bg-accent', warning: 'bg-warning', danger: 'bg-danger' }
/** One of the logo's cells, as every gauge draws it: lit in its tone and raised, else carved into the ground. */
const cell = (on: boolean, tone: ZoneTone, carved = 'bg-text-strong/8'): string => (on ? cn('relief', LIT[tone]) : cn('relief-sunken', carved))

/** Two sizes: the gauge that leads a card and its small neighbours. */
const SIZE = {
  lg: { box: 184, cells: 24, w: 11, h: 11, stagger: 18 },
  sm: { box: 100, cells: 14, w: 8, h: 8, stagger: 24 },
} as const

/**
 * The kit's gauge, in the logo's cells (Theo, 2026-10-28: a car's dial was too real, « raccrocher à notre DA »): small
 * rounded tiles along a 240° arc open at the bottom, the used share lit in the tone of its zone (calm cyan, amber, red)
 * and raised in the kit's relief, the rest carved into the ground. On mount the cells light one after the other, at
 * once for whoever turned motion off. `children`: what reads in its middle, the value in words.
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
  const r = c - s.h / 2 - 1
  const height = Math.ceil(c + r * Math.cos(Math.PI / 3) + s.h / 2 + 2)
  const tone = zoneAt(value, zones)
  const lit = litCells(value, s.cells)
  return (
    <div
      data-slot="gauge"
      data-tone={tone}
      role="meter"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(Math.max(0, Math.min(100, value)))}
      aria-label={label}
      className={cn('relative shrink-0', className)}
      style={{ width: s.box, height }}
    >
      {cellAngles(s.cells).map((angle, k) => {
        const p = pointAt(c, c, r, angle)
        const on = k < lit
        return (
          <i
            key={k}
            aria-hidden
            data-lit={(on && shown) || undefined}
            className={cn(
              'absolute block rounded-cell transition-[background-color,box-shadow] duration-200 ease-out motion-reduce:transition-none',
              cell(on && shown, tone),
            )}
            style={{
              width: s.w,
              height: s.h,
              left: p.x - s.w / 2,
              top: p.y - s.h / 2,
              transform: `rotate(${angle}deg)`,
              transitionDelay: on ? `${k * s.stagger}ms` : undefined,
            }}
          />
        )
      })}
      {children && (
        <div className="absolute inset-x-0 flex -translate-y-1/2 flex-col items-center text-center" style={{ top: c + (size === 'lg' ? 10 : 4) }}>
          {children}
        </div>
      )}
    </div>
  )
}

/**
 * The gauge laid in a line, for a bar (the user bar's AI): `cells` small tiles of the logo side by side, 8 px, 2 px
 * apart, the share lit in its tone and raised, the rest carved into the ground. `expired`: nothing to measure any more,
 * the carved cells tinted amber.
 */
export function CellMeter({ value, tone = 'calm', cells = 5, expired = false, className }: { value: number; tone?: ZoneTone; cells?: number; expired?: boolean; className?: string }): React.JSX.Element {
  const lit = litCells(value, cells)
  return (
    <span aria-hidden data-slot="cell-meter" data-tone={tone} className={cn('flex gap-0.5', className)}>
      {Array.from({ length: cells }, (_, k) => (
        <i key={k} data-lit={k < lit || undefined} className={cn('block size-2 rounded-cell transition-[background-color] duration-120', cell(k < lit, tone, expired ? 'bg-warning/35' : undefined))} />
      ))}
    </span>
  )
}
