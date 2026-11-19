// Where the design canvas's frames stand when the session gives no x/y (docs/design/canvas.md). Pure, so it is tested.
import type { CanvasFrame, CanvasSection } from './canvas.js'

/**
 * The world's spacing, in CSS px of the canvas: between frames, rows, the room a section's title takes above its frames,
 * between sections side by side and one under the other, the widest a section's row may go. Wide, because titles keep
 * their size on screen: zoomed out, they need the room.
 */
export const GAP = { frame: 80, row: 160, title: 480, column: 480, section: 800, row_width: 6000 }

/** A frame before it is placed, with the x/y the session gave it, if any (from its section's corner under the title). */
export type Draft = Omit<CanvasFrame, 'x' | 'y'> & { at?: { x: number; y: number } }
export type DraftSection = { title: string; note?: string; wired?: boolean; at?: { x: number; y: number }; frames: Draft[] }

type Laid = { width: number; height: number; frames: CanvasFrame[] }

/** One section from its own corner: its frames in rows that wrap past `wrap`, tops aligned, under its title. */
function laySection(s: DraftSection, wrap: number): Laid {
  const top = s.title ? GAP.title : 0
  let x = 0
  let y = 0
  let rowHeight = 0
  const frames = s.frames.map(({ at, ...f }): CanvasFrame => {
    if (at) return { ...f, x: at.x, y: top + at.y }
    if (x > 0 && x + f.width > wrap) {
      x = 0
      y += rowHeight + GAP.row
      rowHeight = 0
    }
    const placed = { ...f, x, y: top + y }
    x += f.width + GAP.frame
    rowHeight = Math.max(rowHeight, f.height)
    return placed
  })
  return { width: Math.max(600, ...frames.map((f) => f.x + f.width)), height: Math.max(top, ...frames.map((f) => f.y + f.height)), frames }
}

/** Sections in reading order, side by side until a row would pass `limit`, each row as tall as its tallest; their corners and the whole box. */
function shelves(boxes: Laid[], limit: number): { at: { x: number; y: number }[]; width: number; height: number } {
  const at: { x: number; y: number }[] = []
  let x = 0
  let y = 0
  let rowHeight = 0
  let width = 0
  for (const b of boxes) {
    if (x > 0 && x + b.width > limit) {
      y += rowHeight + GAP.section
      x = 0
      rowHeight = 0
    }
    at.push({ x, y })
    width = Math.max(width, x + b.width)
    x += b.width + GAP.column
    rowHeight = Math.max(rowHeight, b.height)
  }
  return { at, width, height: y + rowHeight }
}

/**
 * Where everything stands, filling a view of `aspect` (its width over its height): each section's frames wrap at one
 * width, and the sections go side by side in their order, a row ending past a width. Of every such pair of widths,
 * the one whose whole is closest to the view's shape with the least room left empty. A section or a frame with its own x/y
 * stands there instead: a section from the canvas's origin, a frame from its section's corner under the title.
 */
export function layout(sections: DraftSection[], aspect = 1.6): CanvasSection[] {
  const flowing = sections.filter((s) => !s.at)
  const widest = Math.max(600, ...flowing.flatMap((s) => s.frames.map((f) => f.width)))
  const wraps = [...new Set([widest, ...Array.from({ length: 40 }, (_, i) => widest + i * 300).filter((w) => w <= GAP.row_width), GAP.row_width])]
  let best: { score: number; laid: Laid[]; at: { x: number; y: number }[] } | null = null
  for (const wrap of flowing.length ? wraps : []) {
    const laid = flowing.map((s) => laySection(s, wrap))
    const used = laid.reduce((n, b) => n + b.width * b.height, 0)
    // Each row limit worth trying: the width of the first sections side by side, one more each time, from each start.
    const limits = new Set<number>()
    for (let a = 0; a < laid.length; a++) for (let b = a, w = -GAP.column; b < laid.length; b++) limits.add((w += laid[b].width + GAP.column))
    for (const limit of limits) {
      const g = shelves(laid, limit)
      const score = Math.abs(Math.log(g.width / g.height / aspect)) + 1.5 * (1 - used / (g.width * g.height))
      if (!best || score < best.score) best = { score, laid, at: g.at }
    }
  }
  let i = 0
  return sections.map((s) => {
    const own = s.at ? { laid: laySection(s, GAP.row_width), at: s.at } : { laid: best!.laid[i], at: best!.at[i++] }
    const { laid, at } = own
    return { title: s.title, note: s.note, ...(s.wired !== undefined && { wired: s.wired }), x: at.x, y: at.y, width: laid.width, height: laid.height, frames: laid.frames.map((f) => ({ ...f, x: f.x + at.x, y: f.y + at.y })) }
  })
}
