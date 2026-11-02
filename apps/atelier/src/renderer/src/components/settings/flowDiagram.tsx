import { cn } from 'cn'
import type { Step } from '../../../../shared/flow'
import { Canvas } from '@/components/settings/canvas'
import { Layers } from '@/components/ui/icons'
import { Pressable } from '@/components/ui/pressable'
import { t } from '../../../../shared/i18n'

/**
 * One level of a workflow drawn as an organigram (docs/manifeste-des-workflows.md), read left to right:
 * each step in the column of its longest way from the start, a choice as a diamond, a repeated step
 * marked ×N, a composed one marked by its layers (double-click to go in). A way back runs under the drawing.
 */
const W = 184
const H = 68
const GX = 72
const GY = 28
const BACK = 36

export type Laid = { step: Step; x: number; y: number }
export type Edge = { from: Laid; to: Laid; label: string; back: boolean }

/** A step that only decides: nothing done, no skill, ways out named. Drawn as a diamond. */
export const isChoice = (s: Step): boolean => s.steps.length === 0 && s.uses.length === 0 && s.next.length > 1 && s.next.every((n) => n.label)

/** Columns by the longest way from the first step (ways back aside), rows in the file's order. */
export function layoutLevel(steps: Step[]): { nodes: Laid[]; edges: Edge[]; width: number; height: number } {
  const ids = steps.map((s) => s.id)
  const by = new Map(steps.map((s) => [s.id, s]))
  const back = new Set<string>()
  const state = new Map<string, 1 | 2>()
  const visit = (id: string): void => {
    state.set(id, 1)
    for (const n of by.get(id)?.next ?? []) {
      if (!by.has(n.to)) continue
      if (state.get(n.to) === 1) back.add(`${id}>${n.to}`)
      else if (!state.has(n.to)) visit(n.to)
    }
    state.set(id, 2)
  }
  ids.forEach((id) => state.has(id) || visit(id))
  const rank = new Map<string, number>()
  const indeg = new Map(ids.map((id) => [id, 0]))
  for (const s of steps) for (const n of s.next) if (by.has(n.to) && !back.has(`${s.id}>${n.to}`)) indeg.set(n.to, (indeg.get(n.to) ?? 0) + 1)
  const queue = ids.filter((id) => !indeg.get(id))
  queue.forEach((id) => rank.set(id, 0))
  while (queue.length) {
    const id = queue.shift()!
    for (const n of by.get(id)?.next ?? []) {
      if (!by.has(n.to) || back.has(`${id}>${n.to}`)) continue
      rank.set(n.to, Math.max(rank.get(n.to) ?? 0, (rank.get(id) ?? 0) + 1))
      indeg.set(n.to, (indeg.get(n.to) ?? 1) - 1)
      if (!indeg.get(n.to)) queue.push(n.to)
    }
  }
  const cols: string[][] = []
  for (const id of ids) (cols[rank.get(id) ?? 0] ??= []).push(id)
  const tallest = Math.max(1, ...cols.map((c) => c?.length ?? 0))
  const colH = (n: number): number => n * H + (n - 1) * GY
  const nodes = new Map<string, Laid>()
  cols.forEach((col, c) => {
    const top = (colH(tallest) - colH(col.length)) / 2
    col.forEach((id, r) => nodes.set(id, { step: by.get(id)!, x: c * (W + GX), y: top + r * (H + GY) }))
  })
  const edges: Edge[] = []
  for (const s of steps)
    for (const n of s.next) {
      const from = nodes.get(s.id)
      const to = nodes.get(n.to)
      if (from && to) edges.push({ from, to, label: n.label, back: back.has(`${s.id}>${n.to}`) || to.x <= from.x })
    }
  const backs = edges.filter((e) => e.back).length
  return { nodes: [...nodes.values()], edges, width: cols.length * (W + GX) - GX, height: colH(tallest) + (backs ? BACK * (backs + 1) : 0) }
}

function path(e: Edge, i: number, bottom: number): { d: string; lx: number; ly: number } {
  if (!e.back) {
    const x1 = e.from.x + W
    const y1 = e.from.y + H / 2
    const x2 = e.to.x
    const y2 = e.to.y + H / 2
    const dx = (x2 - x1) / 2
    return { d: `M${x1} ${y1} C${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2 - 6} ${y2}`, lx: (x1 + x2) / 2, ly: (y1 + y2) / 2 }
  }
  // A way back: down from the step, along under the drawing, up into the step it returns to.
  const x1 = e.from.x + W / 2 + 12
  const x2 = e.to.x + W / 2 - 12
  const y = bottom + BACK * (i + 1)
  return { d: `M${x1} ${e.from.y + H} L${x1} ${y} L${x2} ${y} L${x2} ${e.to.y + H + 6}`, lx: (x1 + x2) / 2, ly: y }
}

/** Who does the step, in a word: the agent's name, Jarvis, or a human. */
export function actor(s: Step): string {
  if (s.by === 'human') return t('settings.skills.human')
  if (s.by === 'jarvis') return t('settings.skills.jarvis')
  return s.by ?? ''
}

export function FlowDiagram({
  steps,
  selected,
  onSelect,
  onEnter,
}: {
  steps: Step[]
  selected: string | null
  onSelect: (id: string) => void
  onEnter: (id: string) => void
}): React.JSX.Element {
  const { nodes, edges, width, height } = layoutLevel(steps)
  const bottom = Math.max(...nodes.map((n) => n.y + H))
  let backs = 0
  const drawn = edges.map((e) => ({ e, ...path(e, e.back ? backs++ : 0, bottom) }))
  return (
    <Canvas width={width} height={height} className="min-h-0 flex-1">
      <div className="relative" style={{ width, height }}>
        <svg width={width} height={height} className="absolute inset-0 overflow-visible" aria-hidden>
          <defs>
            <marker id="flow-arrow" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="7" markerHeight="7" orient="auto">
              <path d="M0 0 L10 5 L0 10 z" className="fill-text-faint" />
            </marker>
          </defs>
          {drawn.map(({ e, d }) => (
            <path
              key={`${e.from.step.id}>${e.to.step.id}`}
              d={d}
              fill="none"
              strokeWidth={1.25}
              markerEnd="url(#flow-arrow)"
              className={cn('stroke-text-faint', e.back && '[stroke-dasharray:4_4]')}
            />
          ))}
        </svg>
        {drawn
          .filter(({ e }) => e.label)
          .map(({ e, lx, ly }) => (
            <span
              key={`l:${e.from.step.id}>${e.to.step.id}`}
              style={{ left: lx, top: ly }}
              className="absolute -translate-x-1/2 -translate-y-1/2 rounded-xs bg-base-low px-1.5 font-mono text-xs whitespace-nowrap text-muted"
            >
              {e.label}
            </span>
          ))}
        {nodes.map(({ step: s, x, y }) => {
          const choice = isChoice(s)
          const on = selected === s.id
          const human = s.by === 'human'
          return (
            <Pressable
              key={s.id}
              onClick={() => onSelect(s.id)}
              onDoubleClick={() => s.steps.length > 0 && onEnter(s.id)}
              title={s.steps.length > 0 ? t('settings.skills.composite') : undefined}
              style={{ left: x, top: y, width: W, height: H }}
              className="group absolute flex flex-col items-center justify-center px-6 text-center"
            >
              {choice ? (
                // A choice: a diamond, the square turned a quarter round inside the step's box.
                <span
                  style={{ width: H * 0.78, height: H * 0.78 }}
                  className={cn(
                    'absolute rotate-45 rounded-xs border transition-colors duration-120 group-hover:border-strong',
                    human ? 'border-warning/40 bg-warning/10' : 'border-subtle bg-surface-high',
                    on && 'border-active bg-surface-highest',
                  )}
                />
              ) : (
                <span
                  className={cn(
                    'absolute inset-0 rounded-sm border transition-colors duration-120 group-hover:border-strong',
                    human ? 'border-warning/40 bg-warning/10' : 'border-subtle bg-surface-high',
                    on && 'border-active bg-surface-highest',
                  )}
                />
              )}
              <span className={cn('relative line-clamp-2 text-sm leading-tight font-medium text-default', choice && 'text-xs')}>{s.title}</span>
              {!choice && s.by && <span className={cn('relative mt-1 truncate font-mono text-xs', human ? 'text-warning-text' : 'text-muted')}>{actor(s)}</span>}
              {s.each && <span className="absolute top-1 right-1.5 font-mono text-xs text-faint" title={t('settings.skills.repeated')}>{t('settings.skills.repeatMark')}</span>}
              {s.when && <span className="absolute top-1 left-1.5 font-mono text-xs text-faint" title={s.when}>{t('settings.skills.whenMark')}</span>}
              {s.steps.length > 0 && <Layers className="absolute right-1.5 bottom-1.5 size-3.5 text-faint" aria-hidden />}
            </Pressable>
          )
        })}
      </div>
    </Canvas>
  )
}
