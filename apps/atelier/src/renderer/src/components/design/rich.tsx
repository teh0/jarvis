import { useEffect, useId, useMemo, useRef, useState } from 'react'
import type { Components, Options } from 'react-markdown'
import remarkMath from 'remark-math'
import rehypeKatex from 'rehype-katex'
import 'katex/dist/katex.min.css'
import { cn } from 'cn'
import { t } from '../../../../shared/i18n'
import { CodeBlock, CopyButton, codeComponents } from './code'
import { Code, InfoIcon, Maximize2, TriangleAlert, Idea, ChartBar } from './icons'

/**
 * What the AI draws in its Markdown, as ChatGPT and Claude do (Theo, 2026-10-26: « il affiche des graphs, des
 * schémas ») — no tool, a block in its text that the screen draws: a ```mermaid diagram, a ```chart of numbers,
 * $math$, a callout (`> [!NOTE]`). It streams with the reply, stays in the transcript and the export, and reads as
 * text in a terminal. Until a block parses (a diagram still being written), it shows as code.
 */

// ── The frame every drawing shares ─────────────────────────────────────────

/** A drawing's frame: the code block's — its kind and title over it, its actions under the pointer. */
function Figure({
  kind,
  title,
  actions,
  children,
}: {
  kind: string
  title?: string
  actions: React.ReactNode
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <figure className="rich-figure not-prose">
      <div className="flex h-8 items-center gap-2 border-b border-[var(--bureau-filet)] pr-1.5 pl-3">
        <span className="shrink-0 font-mono text-caption text-[var(--bureau-ink-faint)]">{kind}</span>
        {title && <span className="min-w-0 truncate text-small font-medium text-[var(--strong-foreground)]">{title}</span>}
        <span className="flex-1" />
        <span className="rich-actions flex items-center gap-0.5">{actions}</span>
      </div>
      {children}
    </figure>
  )
}

/** A small ghost toggle in a figure's head (« Code », « Tableau »). */
function HeadButton({ on, onClick, icon: Icon, label }: { on?: boolean; onClick: () => void; icon: typeof Code; label: string }): React.JSX.Element {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={cn('flex h-6 items-center gap-1.5 px-1.5 font-sans text-small transition-colors duration-120 hover:bg-[var(--bureau-survol)] hover:text-[var(--strong-foreground)]', on ? 'text-[var(--strong-foreground)]' : 'text-[var(--bureau-ink-muted)]')}
    >
      <Icon className="size-3.5" />
      <span>{label}</span>
    </button>
  )
}

/** A drawing in full, over everything: a click or Escape closes it. */
function Enlarged({ onClose, children }: { onClose: () => void; children: React.ReactNode }): React.JSX.Element {
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape') return
      e.stopPropagation()
      onClose()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [onClose])
  return (
    <div className="anim-apparait fixed inset-0 z-50 flex cursor-zoom-out items-center justify-center bg-[var(--bureau-visionneuse)]/85 p-12" onClick={onClose}>
      <div className="rich-enlarged max-h-full max-w-full overflow-auto rounded-card border border-[var(--bureau-filet)] bg-[var(--bureau-fenetre)] p-8">{children}</div>
    </div>
  )
}

// ── A diagram (Mermaid) ────────────────────────────────────────────────────

let mermaid: Promise<typeof import('mermaid').default> | null = null

/** A CSS colour as hex, through a pixel: Mermaid computes shades and reads no oklch. */
function hexOf(css: string): string {
  const c = document.createElement('canvas')
  c.width = c.height = 1
  const g = c.getContext('2d')
  if (!g) return '#888888'
  g.fillStyle = css
  g.fillRect(0, 0, 1, 1)
  const [r, gr, b] = g.getImageData(0, 0, 1, 1).data
  return `#${[r, gr, b].map((x) => x.toString(16).padStart(2, '0')).join('')}`
}

/** Mermaid, loaded once, in the window's colours: boxes on the raised surface, lines in the muted ink, Geist. */
function mermaidReady(): Promise<typeof import('mermaid').default> {
  mermaid ??= import('mermaid').then(({ default: m }) => {
    const v = (name: string): string => hexOf(getComputedStyle(document.body).getPropertyValue(name).trim() || '#888')
    const ink = v('--strong-foreground')
    const reading = v('--reading-foreground')
    const muted = v('--bureau-ink-muted')
    const box = v('--bureau-bubble')
    const rule = v('--bureau-filet-fort')
    const panel = v('--bureau-panneau')
    const floor = v('--bureau-fenetre')
    const font = getComputedStyle(document.body).getPropertyValue('--font-sans').trim() || 'system-ui'
    m.initialize({
      startOnLoad: false,
      securityLevel: 'strict',
      theme: 'base',
      fontFamily: font,
      flowchart: { curve: 'basis', padding: 14 },
      themeVariables: {
        darkMode: true,
        background: floor,
        fontFamily: font,
        fontSize: '14px',
        primaryColor: box,
        primaryTextColor: ink,
        primaryBorderColor: rule,
        secondaryColor: panel,
        secondaryTextColor: reading,
        secondaryBorderColor: rule,
        tertiaryColor: panel,
        tertiaryTextColor: reading,
        tertiaryBorderColor: rule,
        lineColor: muted,
        textColor: reading,
        mainBkg: box,
        nodeBorder: rule,
        clusterBkg: panel,
        clusterBorder: rule,
        titleColor: ink,
        edgeLabelBackground: floor,
        noteBkgColor: panel,
        noteTextColor: reading,
        noteBorderColor: rule,
        actorBkg: box,
        actorBorder: rule,
        actorTextColor: ink,
        actorLineColor: muted,
        signalColor: muted,
        signalTextColor: reading,
        labelBoxBkgColor: box,
        labelBoxBorderColor: rule,
        labelTextColor: ink,
        loopTextColor: reading,
        activationBkgColor: panel,
        activationBorderColor: rule,
        sequenceNumberColor: floor,
      },
    })
    return m
  })
  return mermaid
}

let drawn = 0

/** A ```mermaid block: drawn once it parses (a beat after the last change, so a diagram being written isn't redrawn on each word). */
export function Diagram({ code }: { code: string }): React.JSX.Element {
  const [svg, setSvg] = useState('')
  const [failed, setFailed] = useState(false)
  const [source, setSource] = useState(false)
  const [big, setBig] = useState(false)
  const base = useId().replace(/[^a-zA-Z0-9]/g, '')
  useEffect(() => {
    let alive = true
    const wait = setTimeout(() => {
      void mermaidReady()
        .then(async (m) => {
          if (!(await m.parse(code, { suppressErrors: true }))) throw new Error('parse')
          const { svg } = await m.render(`mmd${base}${++drawn}`, code)
          if (alive) {
            setSvg(svg)
            setFailed(false)
          }
        })
        .catch(() => {
          if (alive) setFailed(true)
          // Mermaid leaves its error drawing in the body.
          document.querySelectorAll('body > [id^="dmmd"]').forEach((n) => n.remove())
        })
    }, 250)
    return () => {
      alive = false
      clearTimeout(wait)
    }
  }, [code, base])
  if (!svg) return <CodeBlock code={code} lang={failed ? 'mermaid' : ''} />
  // Fitted to the column, but never under 80 % of its size: a wide diagram scrolls sideways rather than shrinking
  // its words to 8 px (first real run, a left-to-right flow of six boxes).
  const natural = Number(/viewBox="[\d.-]+ [\d.-]+ ([\d.]+)/.exec(svg)?.[1] ?? 0)
  const drawing = <div className="rich-diagram" style={natural ? ({ '--natural': `${Math.round(natural * 0.8)}px` } as React.CSSProperties) : undefined} dangerouslySetInnerHTML={{ __html: svg }} />
  return (
    <Figure
      kind={t('rich.diagram')}
      actions={
        <>
          <HeadButton on={source} onClick={() => setSource((x) => !x)} icon={Code} label={t('rich.code')} />
          <HeadButton onClick={() => setBig(true)} icon={Maximize2} label={t('rich.enlarge')} />
          <CopyButton text={code} label={false} />
        </>
      }
    >
      {source ? <CodeBlock code={code} lang="" /> : <div className="overflow-x-auto px-4 py-5">{drawing}</div>}
      {big && <Enlarged onClose={() => setBig(false)}>{drawing}</Enlarged>}
    </Figure>
  )
}

// ── A chart (```chart, JSON) ───────────────────────────────────────────────

/** What the AI writes in a ```chart block. */
export type ChartSpec = {
  type?: 'bar' | 'line' | 'area'
  title?: string
  /** the categories or the moments, along the bottom */
  x: (string | number)[]
  /** at most 8; one is enough */
  series: { name: string; data: (number | null)[] }[]
  /** after each value: « % », « ms », « € » */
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
  // Counts (all whole) never get « 0,5 » of a commit: their step is at least 1.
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

/** A ```chart block: bars, a line or an area, its legend when it has two series, its values under the pointer, its table on demand. */
export function Chart({ source, bare = false, height: H = 240, gutter }: { source: string; /** the plot alone, without its frame (a page's own chart) */ bare?: boolean; height?: number; /** the axis labels' width, fixed so that stacked charts line up their days */ gutter?: number }): React.JSX.Element {
  const spec = useMemo(() => chartOf(source), [source])
  const box = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(560)
  const [at, setAt] = useState<number | null>(null)
  const [table, setTable] = useState(false)
  useEffect(() => {
    const el = box.current
    if (!el) return
    const seen = new ResizeObserver(([e]) => setWidth(Math.max(240, Math.floor(e.contentRect.width))))
    seen.observe(el)
    return () => seen.disconnect()
  }, [spec === null])
  if (!spec) return <CodeBlock code={source} lang="json" />
  const { x, series, unit } = spec
  const values = series.flatMap((s) => s.data.filter((d): d is number => d !== null))
  const ticks = ticksOf(Math.min(...values, 0), Math.max(...values, 0), values.every(Number.isInteger))
  const lo = ticks[0]
  const hi = ticks[ticks.length - 1]
  const left = gutter ?? 12 + 7 * Math.max(...ticks.map((v) => fmt(v, '', true).length))
  const w = width - left - PAD.right
  const h = H - PAD.top - PAD.bottom
  const y = (v: number): number => PAD.top + h - ((v - lo) / (hi - lo || 1)) * h
  const band = w / x.length
  const cx = (i: number): number => left + band * i + band / 2
  const color = (k: number): string => `var(--viz-${k + 1})`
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
                <line x1={left} x2={left + w} y1={y(v)} y2={y(v)} stroke={v === 0 ? 'var(--bureau-filet-fort)' : 'var(--bureau-filet)'} strokeWidth={1} shapeRendering="crispEdges" />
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
            {at !== null && spec.type === 'bar' && <rect x={left + band * at} y={PAD.top} width={band} height={h} rx={4} fill="var(--bureau-survol)" />}
            {at !== null && spec.type !== 'bar' && <line x1={cx(at)} x2={cx(at)} y1={PAD.top} y2={PAD.top + h} stroke="var(--bureau-filet-fort)" strokeWidth={1} shapeRendering="crispEdges" />}
            {spec.type === 'bar'
              ? series.map((s, k) =>
                  s.data.map((v, i) => {
                    // Nothing that day: no bar, the baseline says it.
                    if (v === null || v === 0) return null
                    const bx = cx(i) - groupW / 2 + k * (barW + 2)
                    return <rect key={`${k}-${i}`} x={bx} y={Math.min(y(v), y(0))} width={barW} height={Math.max(1, Math.abs(y(v) - y(0)))} rx={Math.min(3, barW / 2)} fill={color(k)} />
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
                      {last >= 0 && <circle cx={cx(last)} cy={y(s.data[last] as number)} r={4} fill={color(k)} stroke="var(--bureau-fenetre)" strokeWidth={2} />}
                      {at !== null && s.data[at] !== null && <circle cx={cx(at)} cy={y(s.data[at] as number)} r={4} fill={color(k)} stroke="var(--bureau-fenetre)" strokeWidth={2} />}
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
              className="pointer-events-none absolute top-2 z-10 flex min-w-[140px] flex-col gap-1 rounded-control border border-[var(--bureau-filet-fort)] bg-[var(--bureau-cadre)] px-3 py-2 text-small shadow-[var(--bureau-ombre-flottant)]"
              style={cx(at) > width / 2 ? { right: width - cx(at) + 12 } : { left: cx(at) + 12 }}
            >
              <span className="font-medium text-[var(--strong-foreground)]">{x[at]}</span>
              {series.map((s, k) => (
                <span key={k} className="flex items-center gap-2 text-[var(--reading-foreground)]">
                  <i aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: color(k) }} />
                  {series.length > 1 && <span className="min-w-0 flex-1 truncate text-[var(--bureau-ink-muted)]">{s.name}</span>}
                  <span className="ml-auto font-mono tabular-nums">{s.data[at] === null ? '—' : fmt(s.data[at] as number, unit)}</span>
                </span>
              ))}
            </div>
          )}
        </div>
  )
  if (bare) return plot
  return (
    <Figure
      kind={t('rich.chart')}
      title={spec.title}
      actions={
        <>
          <HeadButton on={table} onClick={() => setTable((v) => !v)} icon={ChartBar} label={t('rich.table')} />
          <CopyButton text={source} label={false} />
        </>
      }
    >
      {series.length > 1 && (
        <div className="flex flex-wrap gap-x-4 gap-y-1 px-4 pt-3 text-small text-[var(--bureau-ink-muted)]">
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
        <line x1={sx(0)} x2={sx(0)} y1={0} y2={height} stroke="var(--bureau-filet-fort)" strokeWidth={1} shapeRendering="crispEdges" />
        {x.map((label, i) => {
          const top = i * rowH
          const name = String(label)
          return (
            <g key={i} onMouseEnter={() => setAt(i)}>
              <rect x={0} y={top} width={width} height={rowH} rx={4} fill={at === i ? 'var(--bureau-survol)' : 'transparent'} />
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
                    <rect x={x0} y={by} width={len} height={thick} rx={Math.min(3, thick / 2)} fill={`var(--viz-${k + 1})`} />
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
        <div className="pointer-events-none absolute z-10 flex min-w-[140px] flex-col gap-1 rounded-control border border-[var(--bureau-filet-fort)] bg-[var(--bureau-cadre)] px-3 py-2 text-small shadow-[var(--bureau-ombre-flottant)]" style={{ top: at * rowH + rowH + 8, right: 12 }}>
          <span className="font-medium text-[var(--strong-foreground)]">{x[at]}</span>
          {series.map((s, k) => (
            <span key={k} className="flex items-center gap-2 text-[var(--reading-foreground)]">
              <i aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: `var(--viz-${k + 1})` }} />
              <span className="min-w-0 flex-1 truncate text-[var(--bureau-ink-muted)]">{s.name}</span>
              <span className="ml-auto font-mono tabular-nums">{s.data[at] === null ? '—' : fmt(s.data[at] as number, unit)}</span>
            </span>
          ))}
        </div>
      )}
    </>
  )
}

// ── Callouts (`> [!NOTE]`, GitHub's) ──────────────────────────────────────

const CALLOUT = /^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*/i
type Tone = 'note' | 'tip' | 'important' | 'warning' | 'caution'

type MdNode = { type: string; value?: string; children?: MdNode[]; data?: { hProperties?: Record<string, string> } }

/** A quote that opens on `[!NOTE]` (and its kin) becomes a callout: the marker leaves the text, its tone goes on the quote. */
function remarkCallouts() {
  const walk = (n: MdNode): void => {
    if (n.type === 'blockquote') {
      const p = n.children?.[0]
      const first = p?.type === 'paragraph' ? p.children?.[0] : undefined
      const m = first?.type === 'text' && first.value ? CALLOUT.exec(first.value) : null
      if (m && first) {
        first.value = (first.value ?? '').slice(m[0].length)
        n.data = { ...n.data, hProperties: { ...n.data?.hProperties, 'data-callout': m[1].toLowerCase() } }
      }
    }
    n.children?.forEach(walk)
  }
  return (tree: MdNode): void => walk(tree)
}

const TONE_ICON: Record<Tone, typeof InfoIcon> = { note: InfoIcon, tip: Idea, important: InfoIcon, warning: TriangleAlert, caution: TriangleAlert }

// ── What Markdown readers plug in ──────────────────────────────────────────

export const richRemark: NonNullable<Options['remarkPlugins']> = [[remarkMath, { singleDollarTextMath: true }], remarkCallouts]
export const richRehype: NonNullable<Options['rehypePlugins']> = [[rehypeKatex, { throwOnError: false, strict: false }]]

/** The code blocks as code, a diagram or a chart; a callout as one. Spread over `codeComponents`' place. */
export const richComponents: Components = {
  pre: (props) => {
    const el = props.node?.children[0] as { properties?: { className?: string[] }; children?: { value?: string }[] } | undefined
    const lang = (el?.properties?.className ?? []).find((c) => c.startsWith('language-'))?.slice(9) ?? ''
    const text = (el?.children ?? []).map((c) => c.value ?? '').join('').replace(/\n$/, '')
    if (lang === 'mermaid') return <Diagram code={text} />
    if (lang === 'chart') return <Chart source={text} />
    const Pre = codeComponents.pre as (p: typeof props) => React.JSX.Element
    return <Pre {...props} />
  },
  blockquote: ({ children, ...rest }) => {
    const tone = (rest as Record<string, unknown>)['data-callout'] as Tone | undefined
    if (!tone) return <blockquote>{children}</blockquote>
    const Icon = TONE_ICON[tone]
    return (
      <div className="rich-callout not-prose" data-tone={tone}>
        <span className="rich-callout-head">
          <Icon className="size-3.5" />
          {t(`rich.callout.${tone}`)}
        </span>
        <div className="rich-callout-body">{children}</div>
      </div>
    )
  },
}
