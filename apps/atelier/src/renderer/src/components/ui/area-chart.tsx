import * as React from "react"
import { cn } from "cn"
import { Tooltip } from "@/components/ui/tooltip"
import "./appear.css"

/** One day of an area chart: its value, its initial under the axis, what its bubble says, and an optional count marked above its point. */
export type AreaPoint = { value: number; tick: string; tip: React.ReactNode; mark?: number }

/** The air around the plot, in px: room above the highest point for its mark, on the sides for the first and last dots. */
const PAD = { top: 28, side: 8, bottom: 4 }

/**
 * A smooth curve through the points, monotone (Fritsch–Carlson): it never swings above a day's peak nor under the
 * floor between two days, as a plain spline would.
 */
export function smoothPath(xs: number[], ys: number[]): string {
  const n = xs.length
  if (n === 0) return ""
  if (n === 1) return `M${xs[0]},${ys[0]}`
  const d = xs.slice(1).map((x, i) => (ys[i + 1] - ys[i]) / (x - xs[i]))
  const m = xs.map((_, i) => (i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2))
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) {
      m[i] = 0
      m[i + 1] = 0
      continue
    }
    const a = m[i] / d[i]
    const b = m[i + 1] / d[i]
    const s = a * a + b * b
    if (s > 9) {
      const k = 3 / Math.sqrt(s)
      m[i] = k * a * d[i]
      m[i + 1] = k * b * d[i]
    }
  }
  let path = `M${xs[0].toFixed(1)},${ys[0].toFixed(1)}`
  for (let i = 0; i < n - 1; i++) {
    const h = (xs[i + 1] - xs[i]) / 3
    path += `C${(xs[i] + h).toFixed(1)},${(ys[i] + m[i] * h).toFixed(1)} ${(xs[i + 1] - h).toFixed(1)},${(ys[i + 1] - m[i + 1] * h).toFixed(1)} ${xs[i + 1].toFixed(1)},${ys[i + 1].toFixed(1)}`
  }
  return path
}

/**
 * The kit's area chart, as the old desktop's 'Consommation' Theo liked: a smooth line in the accent over a soft area
 * fading to nothing, a small dot a day, the last day's larger and ringed, two faint guides and the floor, no numbers
 * up the side; each day's initial under it in small grey type, the last in the default ink. A day with a `mark` (tickets
 * shipped) carries its count in a small green pill above its point. Under the pointer, a day's guide, its dot, and its
 * bubble (the kit Tooltip) saying `tip`. `appear`: the line draws itself from the left as the chart comes, each day's dot
 * as it reaches it, then the area (appear.css).
 */
function AreaChart({ points, height = 120, label, appear = false, className }: { points: AreaPoint[]; height?: number; label: string; appear?: boolean; className?: string }): React.JSX.Element {
  const box = React.useRef<HTMLDivElement>(null)
  const [width, setWidth] = React.useState(560)
  const [at, setAt] = React.useState<number | null>(null)
  const gradient = React.useId()
  React.useEffect(() => {
    const el = box.current
    if (!el) return
    const seen = new ResizeObserver(([e]) => setWidth(Math.max(160, Math.floor(e.contentRect.width))))
    seen.observe(el)
    return () => seen.disconnect()
  }, [])
  const n = points.length
  const most = Math.max(1, ...points.map((p) => p.value))
  const floor = height - PAD.bottom
  const x = (k: number): number => PAD.side + (n > 1 ? (k * (width - 2 * PAD.side)) / (n - 1) : (width - 2 * PAD.side) / 2)
  const y = (v: number): number => floor - (v / most) * (floor - PAD.top)
  const xs = points.map((_, k) => x(k))
  const ys = points.map((p) => y(p.value))
  const line = smoothPath(xs, ys)
  const area = n > 0 ? `${line}L${xs[n - 1].toFixed(1)},${floor}L${xs[0].toFixed(1)},${floor}Z` : ""
  const band = n > 1 ? (width - 2 * PAD.side) / (n - 1) : width
  return (
    <div data-slot="area-chart" data-appear={appear || undefined} className={cn("flex flex-col gap-2", className)}>
      <div ref={box} className="relative" onMouseLeave={() => setAt(null)}>
        <svg width={width} height={height} role="img" aria-label={label} className="block overflow-visible text-accent">
          <defs>
            <linearGradient id={gradient} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="currentColor" stopOpacity={0.28} />
              <stop offset="100%" stopColor="currentColor" stopOpacity={0} />
            </linearGradient>
          </defs>
          {[1 / 3, 2 / 3].map((f) => (
            <line key={f} x1={0} x2={width} y1={y(most * f)} y2={y(most * f)} className="stroke-border-subtle" strokeDasharray="2 4" />
          ))}
          <line x1={0} x2={width} y1={floor} y2={floor} className="stroke-border-muted" shapeRendering="crispEdges" />
          {at !== null && <line x1={xs[at]} x2={xs[at]} y1={PAD.top - 8} y2={floor} className="stroke-border-strong" shapeRendering="crispEdges" />}
          <path d={area} fill={`url(#${CSS.escape(gradient)})`} className="area-fill" />
          <path d={line} pathLength={1} fill="none" className="area-line stroke-accent" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          {points.map((p, k) => {
            const last = k === n - 1
            const big = last || at === k
            return (
              <g key={k} style={{ "--k": k } as React.CSSProperties}>
                <circle cx={xs[k]} cy={ys[k]} r={big ? 4 : 2.5} stroke={big ? "var(--bg-surface-high)" : undefined} strokeWidth={big ? 2 : 0} className={cn("area-dot fill-accent", !big && "opacity-70")} />
                {!!p.mark && (
                  <g data-mark={p.mark} className="area-mark">
                    <rect x={xs[k] - 9} y={ys[k] - 24} width={18} height={16} rx={8} className="fill-success/18" />
                    <text x={xs[k]} y={ys[k] - 16} dy="0.34em" textAnchor="middle" className="fill-success-text text-xs font-medium tabular-nums">
                      {p.mark}
                    </text>
                  </g>
                )}
              </g>
            )
          })}
          {points.map((p, k) => (
            <Tooltip key={k} label={p.tip} side="top">
              <rect data-day={k} x={xs[k] - band / 2} y={0} width={band} height={height} fill="transparent" onMouseEnter={() => setAt(k)} />
            </Tooltip>
          ))}
        </svg>
      </div>
      <div className="relative h-4">
        {points.map((p, k) => (
          <span key={k} style={{ left: xs[k] }} className={cn("absolute top-0 -translate-x-1/2 text-xs", k === n - 1 || at === k ? "text-default" : "text-faint")}>
            {p.tick}
          </span>
        ))}
      </div>
    </div>
  )
}

export { AreaChart }
