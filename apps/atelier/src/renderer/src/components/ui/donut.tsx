import { cn } from 'cn'
import { arcPath, slices } from './arc'
import { Tooltip } from './tooltip'

export type DonutSlice = {
  key: string
  value: number
  /** a role's colour, `var(--chart-3)` */
  color: string
  /** what the kit's tooltip says over it */
  label: React.ReactNode
}

/**
 * The kit's ring of shares: each slice in its colour, clockwise from the top by weight, a hair of the ground between
 * two. `active` (a slice's key) stands out — a little thicker, the others dimmed — whether it is hovered here or in a
 * legend beside it (`onActive`); the kit's tooltip names the hovered one. `children`: what reads in the hole.
 */
export function Donut({
  data,
  size = 112,
  thickness = 12,
  active = null,
  onActive,
  className,
  children,
}: {
  data: DonutSlice[]
  size?: number
  thickness?: number
  active?: string | null
  onActive?: (key: string | null) => void
  className?: string
  children?: React.ReactNode
}): React.JSX.Element {
  const c = size / 2
  const r = c - thickness / 2 - 2
  const cut = slices(data.map((d) => d.value), 2)
  return (
    <div data-slot="donut" className={cn('relative shrink-0', className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="block">
        <circle cx={c} cy={c} r={r} fill="none" strokeWidth={thickness} className="stroke-text-strong/6" />
        {cut.map(({ index, from, to }) => {
          if (to <= from) return null
          const d = data[index]
          const on = active === d.key
          const whole = to - from >= 360
          const shape = whole ? <circle cx={c} cy={c} r={r} /> : <path d={arcPath(c, c, r, from, to)} />
          return (
            <Tooltip key={d.key} label={d.label} side="top">
              <g
                data-slice={d.key}
                data-active={on || undefined}
                onPointerEnter={() => onActive?.(d.key)}
                onPointerLeave={() => onActive?.(null)}
                fill="none"
                stroke={d.color}
                strokeWidth={on ? thickness + 4 : thickness}
                className={cn('cursor-default transition-[opacity,stroke-width] duration-120', active && !on && 'opacity-35')}
              >
                {shape}
              </g>
            </Tooltip>
          )
        })}
      </svg>
      {children && <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>}
    </div>
  )
}
