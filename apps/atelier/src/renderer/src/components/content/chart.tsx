// A chart drawn in a message from its JSON spec: columns, lines, or bars across.
import { useEffect, useMemo, useRef, useState } from 'react'
import { cn } from 'cn'
import { t } from '../../../../shared/i18n'
import { CodeBlock, CopyButton } from '@/components/content/code'
import { ChartBar } from '@/components/ui/icons'
import { Figure, HeadButton } from '@/components/content/figure'
import { KeepButton, keyOf, type KeptMedia } from '@/components/content/keep'

// ── A chart (```chart, JSON) ───────────────────────────────────────────────

/** What the AI writes in a ```chart block. */
export type ChartSpec = {
  type?: 'bar' | 'line' | 'area'
  title?: string
  /** the categories or the moments, along the bottom */
  x: (string | number)[]
  /** at most 8; one is enough */
  series: { name: string; data: (number | null)[] }[]
  /** after each value: '%', 'ms', '€' */
  unit?: string
}

/** The spec, or null when the block isn't one (yet). */
export function chartOf(source: string): ChartSpec | null {
  try {
    const v = JSON.parse(source) as Partial<ChartSpec>
    if (!Array.isArray(v.x) || !Array.isArray(v.series) || v.series.length === 0) return null
    const series = v.series
      .filter((s) => s && Array.isArray(s.data))
      .slice(0, 8)
      .map((s) => ({ name: String(s.name ?? ''), data: s.data.map((d) => (typeof d === 'number' && Number.isFinite(d) ? d : null)) }))
    if (series.length === 0) return null
    const type = v.type === 'line' || v.type === 'area' ? v.type : 'bar'
    return { type, title: typeof v.title === 'string' ? v.title : undefined, x: v.x.map((x) => (typeof x === 'number' ? x : String(x))), series, unit: typeof v.unit === 'string' ? v.unit : undefined }
  } catch {
    return null
  }
}

/** Round ticks over [lo, hi]: 0 included, steps of 1, 2 or 5 × 10ⁿ, about five of them. */
export function ticksOf(lo: number, hi: number, whole = false): number[] {
  const min = Math.min(0, lo)
  const max = Math.max(0, hi)
  if (max === min) return [0, 1]
  const raw = (max - min) / 5
  const mag = 10 ** Math.floor(Math.log10(raw))
  // Counts (all whole) never get '0.5' of a commit: their step is at least 1.
  const step = Math.max(whole ? 1 : 0, ([1, 2, 5, 10].find((m) => m * mag >= raw) ?? 10) * mag)
  const out: number[] = []
  for (let v = Math.floor(min / step) * step; v <= max + step * 1e-9; v += step) out.push(Number(v.toPrecision(12)))
  if (out[out.length - 1] < max) out.push(Number((out[out.length - 1] + step).toPrecision(12)))
  return out
}

const NUM = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 })
const COMPACT = new Intl.NumberFormat('fr-FR', { notation: 'compact', maximumFractionDigits: 1 })
const fmt = (n: number, unit = '', compact = false): string => `${(compact && Math.abs(n) >= 10_000 ? COMPACT : NUM).format(n)}${unit ? (unit === '%' ? ' %' : ` ${unit}`) : ''}`

const PAD = { top: 12, right: 16, bottom: 28 }

/** A series' colour: the chart roles, in their order (tokens.css). */
const seriesColor = (k: number): string => `var(--chart-${k + 1})`

/** A column standing on its baseline: its free end rounded (3 px at most), square where it meets the axis. */
function column(x: number, top: number, w: number, h: number, below: boolean): string {
  const r = Math.min(3, w / 2, h)
  const bottom = top + h
  return below
    ? `M${x},${top}H${x + w}V${bottom - r}Q${x + w},${bottom} ${x + w - r},${bottom}H${x + r}Q${x},${bottom} ${x},${bottom - r}Z`
    : `M${x},${bottom}V${top + r}Q${x},${top} ${x + r},${top}H${x + w - r}Q${x + w},${top} ${x + w},${top + r}V${bottom}Z`
}

/** A ```chart block: bars, a line or an area, its legend when it has two series, its values under the pointer, its table on demand. */
export function Chart({ source, bare = false, height: H = 240 }: { source: string; /** the plot alone, without its frame (a page's own chart) */ bare?: boolean; height?: number }): React.JSX.Element {
  const spec = useMemo(() => chartOf(source), [source])
  const box = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(560)
  const [at, setAt] = useState<number | null>(null)
  const [table, setTable] = useState(false)
  useEffect(() => {
    const el = box.current
    if (!el) return
    // A message's chart keeps room for its labels; a plot alone fits wherever it is put (a gallery's thumbnail).
    const seen = new ResizeObserver(([e]) => setWidth(Math.max(bare ? 120 : 240, Math.floor(e.contentRect.width))))
    seen.observe(el)
    return () => seen.disconnect()
  }, [spec === null, bare])
  if (!spec) return <CodeBlock code={source} lang="json" />
  const { x, series, unit } = spec
  const values = series.flatMap((s) => s.data.filter((d): d is number => d !== null))
  const ticks = ticksOf(Math.min(...values, 0), Math.max(...values, 0), values.every(Number.isInteger))
  const lo = ticks[0]
  const hi = ticks[ticks.length - 1]
  const left = 12 + 7 * Math.max(...ticks.map((v) => fmt(v, '', true).length))
  const w = width - left - PAD.right
  const h = H - PAD.top - PAD.bottom
  const y = (v: number): number => PAD.top + h - ((v - lo) / (hi - lo || 1)) * h
  const band = w / x.length
  const cx = (i: number): number => left + band * i + band / 2
  const color = seriesColor
  // Bars: at most 24 px each, 2 px of the window between neighbours, the band's leftover is air (dataviz, marks).
  const barW = Math.max(3, Math.min(24, (band * 0.72 - 2 * (series.length - 1)) / series.length))
  const groupW = barW * series.length + 2 * (series.length - 1)
  const labelEvery = Math.max(1, Math.ceil((x.length * 64) / w))
  // Long names (files, people, pages) don't fit under their bars: the bars lie down, the names read whole on the left.
  // Short ones (days, months) stay standing, one label in a few when they crowd.
  const across = spec.type === 'bar' && Math.max(...x.map((l) => String(l).length)) > 10
  const path = (data: (number | null)[]): string =>
    data.reduce<string>((d, v, i) => (v === null ? d : `${d}${d === '' || data[i - 1] === null ? 'M' : 'L'}${cx(i).toFixed(1)},${y(v).toFixed(1)}`), '')
  const plot = (
        <div ref={box} className="relative px-1 pt-2 pb-1" onMouseLeave={() => setAt(null)}>
          {across ? <BarsAcross spec={spec} width={width} at={at} setAt={setAt} lo={lo} hi={hi} /> : (
          <svg width={width} height={H} role="img" aria-label={spec.title ?? t('rich.chart')} className="block">
            {ticks.map((v) => (
              <g key={v}>
                <line x1={left} x2={left + w} y1={y(v)} y2={y(v)} stroke={v === 0 ? 'var(--border-strong)' : 'var(--border-subtle)'} strokeWidth={1} shapeRendering="crispEdges" />
                <text x={left - 8} y={y(v)} dy="0.32em" textAnchor="end" className="rich-axis">
                  {fmt(v, '', true)}
                </text>
              </g>
            ))}
            {x.map((label, i) =>
              i % labelEvery === 0 ? (
                <text key={i} x={cx(i)} y={H - 8} textAnchor="middle" className="rich-axis">
                  {String(label).length > 12 ? `${String(label).slice(0, 11)}…` : label}
                </text>
              ) : null,
            )}
            {at !== null && spec.type === 'bar' && <rect x={left + band * at} y={PAD.top} width={band} height={h} rx={4} fill="var(--interactive-hover)" />}
            {at !== null && spec.type !== 'bar' && <line x1={cx(at)} x2={cx(at)} y1={PAD.top} y2={PAD.top + h} stroke="var(--border-strong)" strokeWidth={1} shapeRendering="crispEdges" />}
            {spec.type === 'bar'
              ? series.map((s, k) =>
                  s.data.map((v, i) => {
                    // Nothing that day: no bar, the baseline says it.
                    if (v === null || v === 0) return null
                    const bx = cx(i) - groupW / 2 + k * (barW + 2)
                    return <path key={`${k}-${i}`} d={column(bx, Math.min(y(v), y(0)), barW, Math.max(1, Math.abs(y(v) - y(0))), v < 0)} fill={color(k)} />
                  }),
                )
              : series.map((s, k) => {
                  const d = path(s.data)
                  const last = s.data.reduce<number>((l, v, i) => (v === null ? l : i), -1)
                  const first = s.data.findIndex((v) => v !== null)
                  return (
                    <g key={k}>
                      {spec.type === 'area' && first >= 0 && <path d={`${d}L${cx(last)},${y(Math.max(lo, 0))}L${cx(first)},${y(Math.max(lo, 0))}Z`} fill={color(k)} opacity={0.12} />}
                      <path d={d} fill="none" stroke={color(k)} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
                      {last >= 0 && <circle cx={cx(last)} cy={y(s.data[last] as number)} r={4} fill={color(k)} stroke="var(--bg-surface-high)" strokeWidth={2} />}
                      {at !== null && s.data[at] !== null && <circle cx={cx(at)} cy={y(s.data[at] as number)} r={4} fill={color(k)} stroke="var(--bg-surface-high)" strokeWidth={2} />}
                    </g>
                  )
                })}
            {x.map((_, i) => (
              <rect key={i} x={left + band * i} y={0} width={band} height={H} fill="transparent" onMouseEnter={() => setAt(i)} />
            ))}
          </svg>
          )}
          {at !== null && !across && (
            <div
              className="pointer-events-none absolute top-2 z-10 flex min-w-35 flex-col gap-1 rounded-control border border-strong bg-base-lowest px-3 py-2 text-xs shadow-float"
              style={cx(at) > width / 2 ? { right: width - cx(at) + 12 } : { left: cx(at) + 12 }}
            >
              <span className="font-medium text-default">{x[at]}</span>
              {series.map((s, k) => (
                <span key={k} className="flex items-center gap-2 text-default">
                  <i aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: color(k) }} />
                  {series.length > 1 && <span className="min-w-0 flex-1 truncate text-muted">{s.name}</span>}
                  <span className="ml-auto font-mono tabular-nums">{s.data[at] === null ? '—' : fmt(s.data[at] as number, unit)}</span>
                </span>
              ))}
            </div>
          )}
        </div>
  )
  if (bare) return plot
  const media: KeptMedia = { kind: 'chart', title: spec.title || t('gallery.kind.chart'), source }
  const anchor = keyOf(media)
  return (
    <Figure
      kind={t('rich.chart')}
      title={spec.title}
      media={anchor}
      actions={
        <>
          <HeadButton on={table} onClick={() => setTable((v) => !v)} icon={ChartBar} label={t('rich.table')} />
          <KeepButton media={media} anchor={anchor} head />
          <CopyButton text={source} label={false} />
        </>
      }
    >
      {series.length > 1 && (
        <div className="flex flex-wrap gap-x-4 gap-y-1 px-4 pt-3 text-xs text-muted">
          {series.map((s, k) => (
            <span key={k} className="flex items-center gap-1.5">
              <i aria-hidden className={cn('shrink-0 rounded-full', spec.type === 'bar' ? 'size-2' : 'h-0.5 w-3')} style={{ background: color(k) }} />
              {s.name}
            </span>
          ))}
        </div>
      )}
      {table ? (
        <div className="overflow-x-auto px-4 py-3">
          <table>
            <thead>
              <tr>
                <th />
                {series.map((s, k) => (
                  <th key={k}>{s.name || t('rich.value')}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {x.map((label, i) => (
                <tr key={i}>
                  <td>{label}</td>
                  {series.map((s, k) => (
                    <td key={k} data-number="">
                      {s.data[i] === null || s.data[i] === undefined ? '—' : fmt(s.data[i] as number, unit)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        plot
      )}
    </Figure>
  )
}

/**
 * Bars lying down, one row per name: the name on the left (whole up to 40 % of the width), the bar from zero, its value
 * at its tip when there is one series; under the pointer, the row lights and says each value.
 */
function BarsAcross({ spec, width, at, setAt, lo, hi }: { spec: ChartSpec; width: number; at: number | null; setAt: (i: number) => void; lo: number; hi: number }): React.JSX.Element {
  const { x, series, unit } = spec
  const one = series.length === 1
  const longest = Math.max(...x.map((l) => String(l).length))
  const labelW = Math.min(Math.round(width * 0.4), 16 + longest * 7)
  const values = series.flatMap((s) => s.data.filter((d): d is number => d !== null))
  const valueW = one ? 16 + 7 * Math.max(...values.map((v) => fmt(v, unit).length)) : 12
  const thick = one ? 16 : 10
  const rowH = one ? 28 : thick * series.length + 2 * (series.length - 1) + 14
  const height = x.length * rowH + 4
  const sx = (v: number): number => labelW + ((v - lo) / (hi - lo || 1)) * (width - labelW - valueW)
  const fit = Math.max(4, Math.floor((labelW - 16) / 7))
  return (
    <>
      <svg width={width} height={height} role="img" aria-label={spec.title ?? t('rich.chart')} className="block">
        <line x1={sx(0)} x2={sx(0)} y1={0} y2={height} stroke="var(--border-strong)" strokeWidth={1} shapeRendering="crispEdges" />
        {x.map((label, i) => {
          const top = i * rowH
          const name = String(label)
          return (
            <g key={i} onMouseEnter={() => setAt(i)}>
              <rect x={0} y={top} width={width} height={rowH} rx={4} fill={at === i ? 'var(--interactive-hover)' : 'transparent'} />
              <text x={labelW - 12} y={top + rowH / 2} dy="0.32em" textAnchor="end" className="rich-label">
                {name.length > fit ? `…${name.slice(name.length - fit + 1)}` : name}
                <title>{name}</title>
              </text>
              {series.map((s, k) => {
                const v = s.data[i]
                if (v === null || v === undefined) return null
                const by = top + (rowH - (thick * series.length + 2 * (series.length - 1))) / 2 + k * (thick + 2)
                const x0 = Math.min(sx(0), sx(v))
                const len = Math.max(1, Math.abs(sx(v) - sx(0)))
                return (
                  <g key={k}>
                    <rect x={x0} y={by} width={len} height={thick} rx={Math.min(3, thick / 2)} fill={seriesColor(k)} />
                    {one && (
                      <text x={x0 + len + 6} y={by + thick / 2} dy="0.32em" className="rich-axis">
                        {fmt(v, unit)}
                      </text>
                    )}
                  </g>
                )
              })}
            </g>
          )
        })}
      </svg>
      {at !== null && !one && (
        <div className="pointer-events-none absolute z-10 flex min-w-35 flex-col gap-1 rounded-control border border-strong bg-base-lowest px-3 py-2 text-xs shadow-float" style={{ top: at * rowH + rowH + 8, right: 12 }}>
          <span className="font-medium text-default">{x[at]}</span>
          {series.map((s, k) => (
            <span key={k} className="flex items-center gap-2 text-default">
              <i aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: seriesColor(k) }} />
              <span className="min-w-0 flex-1 truncate text-muted">{s.name}</span>
              <span className="ml-auto font-mono tabular-nums">{s.data[at] === null ? '—' : fmt(s.data[at] as number, unit)}</span>
            </span>
          ))}
        </div>
      )}
    </>
  )
}
