import { useEffect, useRef, useState } from 'react'
import { cn } from 'cn'
import type { Chapter } from '../../shared/readable'
import { PHASES, phaseColor } from '../../shared/phases'
import { passages } from '../../shared/passages'
import { formatDuration } from '../../shared/format'

const CELL = 9
const GAP = 4

/**
 * The ticket's phases in time, in Jarvis's cells (Theo, 2026-10-17: the graph « Jarvis friendly »):
 * a row per phase, a cell per slice of time, lit in the phase's colour while a passage ran — the
 * comings and goings show as lit runs on each row, the one at work pulsing at its end. The slice
 * grows with the ticket so the whole story fits the width; each row says its total time.
 */
export function PhaseCells({ chapters, now }: { chapters: Chapter[]; now: number }): React.JSX.Element | null {
  const ps = passages(chapters, now)
  const box = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(600)
  useEffect(() => {
    const el = box.current
    if (!el) return
    const o = new ResizeObserver(() => setWidth(el.clientWidth))
    o.observe(el)
    return () => o.disconnect()
  }, [])
  if (ps.length === 0) return null
  const t0 = Math.min(...ps.map((p) => p.start))
  const t1 = Math.max(now, ...ps.map((p) => p.end))
  const columns = Math.max(8, Math.floor((width + GAP) / (CELL + GAP)))
  const slice = Math.max(1, (t1 - t0) / columns)
  // Every phase has its row, those to come empty: the whole way shows from the start.
  const rows = PHASES
  return (
    <div className="flex items-start gap-4 px-6 py-3">
      <div className="flex w-44 shrink-0 flex-col" style={{ gap: GAP }}>
        {rows.map((r) => {
          const mine = ps.filter((p) => p.step === r.step)
          const total = mine.reduce((n, p) => n + p.duration, 0)
          const working = mine.some((p) => p.inProgress)
          return (
            <span key={r.step} className="flex items-center gap-1.5 text-[10px] leading-none whitespace-nowrap" style={{ height: CELL }}>
              <span className={cn('size-[6px] shrink-0', working && 'animate-pulse')} style={{ backgroundColor: phaseColor(r.step) }} />
              <span className={working ? 'text-foreground' : mine.length ? 'text-foreground/70' : 'text-muted-foreground/50'}>{r.label}</span>
              {mine.length > 1 && <span className="font-mono text-muted-foreground/70">⟳{mine.length}</span>}
              <span className="flex-1" />
              {total > 0 && <span className="font-mono text-muted-foreground/70 tabular-nums">{formatDuration(total)}</span>}
            </span>
          )
        })}
      </div>
      <div ref={box} className="flex min-w-0 flex-1 flex-col" style={{ gap: GAP }}>
        {rows.map((r) => {
          const mine = ps.filter((p) => p.step === r.step)
          return (
            <div key={r.step} className="flex" style={{ gap: GAP }}>
              {Array.from({ length: columns }, (_, c) => {
                const a = t0 + c * slice
                const b = a + slice
                const hit = mine.find((p) => p.start < b && p.end > a)
                const head = hit?.inProgress && b >= hit.end
                return (
                  <span
                    key={c}
                    title={hit ? `${hit.label} ${hit.round > 1 ? `#${hit.round}` : ''} · ${formatDuration(hit.duration)}` : undefined}
                    className={cn('shrink-0', head && 'animate-pulse')}
                    style={{
                      width: CELL,
                      height: CELL,
                      backgroundColor: hit ? phaseColor(r.step) : 'rgb(255 255 255 / 0.05)',
                      opacity: hit ? (hit.inProgress ? 0.95 : 0.6) : 1,
                    }}
                  />
                )
              })}
            </div>
          )
        })}
      </div>
    </div>
  )
}
