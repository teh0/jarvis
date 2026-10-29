// The words I write, let out smoothly: how fast, and where they may stop (no React here; `writing.tsx` drives it).

/** The calm pace when little is waiting, in characters a second. */
export const MIN_CPS = 70
/**
 * What waits is let out within about this long. Long enough to spread a burst over the pause before the next one
 * (Theo, 2026-10-29: the writing still came in jolts — fast on each burst, then still), short enough to keep up.
 */
const CATCH_UP_MS = 700
/** How long the pace takes to follow what waits: it changes smoothly, never in a jump. */
const EASE_MS = 300

/** The pace what waits calls for, in characters a second. */
const wanted = (backlog: number): number => Math.max(MIN_CPS, (backlog * 1000) / CATCH_UP_MS)

/** The pace after `dt` ms, eased from `cps` towards what the `backlog` calls for. */
export function pace(cps: number, backlog: number, dt: number): number {
  const to = wanted(Math.max(0, backlog))
  return cps + (to - cps) * Math.min(1, dt / EASE_MS)
}

/** Where the reveal goes after `dt` ms, from `shown` towards the `target` characters arrived, at `cps` (else the pace the backlog calls for). */
export function advance(shown: number, target: number, dt: number, cps = wanted(target - shown)): number {
  if (target - shown <= 0) return target
  return Math.min(target, shown + (Math.max(MIN_CPS, cps) * dt) / 1000)
}

/** A line's marks left open: half a bold, a code, a link — raw marks would flash before turning into style. */
function open(line: string): boolean {
  const ticks = (line.match(/`/g) ?? []).length
  if (ticks % 2 === 1) return true
  // Outside code spans only: a `**` inside a code span is a character.
  const bare = line.replace(/`[^`]*`/g, '')
  if ((bare.match(/\*\*/g) ?? []).length % 2 === 1) return true
  if ((bare.match(/\[/g) ?? []).length !== (bare.match(/\]\([^)]*\)|\](?!\()/g) ?? []).length) return true
  if (/\]\([^)]*$/.test(bare)) return true
  return false
}

/**
 * Where the words shown may stop, at most `n` characters into `text`: between two words, with no bold, code or link
 * left half open on its line, a table only once its header and its rule are there; a code block grows line by line.
 * `whole`: all of it has arrived — the end is a place to stop. Never before `floor`, what is already shown.
 */
export function safeCut(text: string, n: number, whole = false, floor = 0): number {
  const end = Math.min(n, text.length)
  const fences = (s: string): number => (s.match(/^\s*```/gm) ?? []).length
  for (let cut = end; cut > floor; cut--) {
    const atEnd = cut === text.length && whole
    if (!atEnd && !/\s/.test(text[cut] ?? '') && !/\s/.test(text[cut - 1])) continue
    const prefix = text.slice(0, cut)
    // Inside a code block, everything is a character: a line at a time.
    if (fences(prefix) % 2 === 1) {
      if (prefix.endsWith('\n') || atEnd) return cut
      continue
    }
    const line = prefix.slice(prefix.lastIndexOf('\n') + 1)
    if (open(line)) continue
    // A table: its lines at the end of what is shown, kept once there are two whole ones (the header and its rule).
    const lines = prefix.split('\n')
    if (prefix.endsWith('\n')) lines.pop()
    const tail: string[] = []
    for (let k = lines.length - 1; k >= 0 && lines[k].trimStart().startsWith('|'); k--) tail.unshift(lines[k])
    if (tail.length > 0) {
      const complete = prefix.endsWith('\n') ? tail.length : tail.length - 1
      if (complete < 2) {
        const before = lines.slice(0, lines.length - tail.length).join('\n')
        return Math.max(floor, before.length + 1)
      }
      if (!prefix.endsWith('\n') && !atEnd) continue
    }
    return cut
  }
  return floor
}

/** How long words just let out take to reach full ink. */
export const FADE_MS = 240

/** A stretch of the text let out at one moment: its words fade in from then. */
export type Chunk = { start: number; end: number; at: number }

type Node = { type: string; tagName?: string; value?: string; children?: Node[]; properties?: Record<string, unknown>; position?: { start: { offset?: number }; end: { offset?: number } } }

/**
 * The words just let out, in a span each stretch whose ink follows its age (no animation that a re-render would
 * restart): read on the text's own positions in what was written, never inside code, a formula or a drawing.
 */
export function fadeWords({ chunks, now }: { chunks: Chunk[]; now: number }) {
  const split = (t: Node): Node[] => {
    const from = t.position?.start.offset
    const value = t.value ?? ''
    if (from === undefined || t.position?.end.offset !== from + value.length) return [t]
    const to = from + value.length
    const out: Node[] = []
    let at = from
    for (const c of chunks) {
      const a = Math.max(c.start, at)
      const b = Math.min(c.end, to)
      if (b <= a) continue
      if (a > at) out.push({ type: 'text', value: value.slice(at - from, a - from) })
      const ink = Math.min(1, Math.max(0, (now - c.at) / FADE_MS))
      out.push({ type: 'element', tagName: 'span', properties: { style: `opacity:${ink.toFixed(2)}` }, children: [{ type: 'text', value: value.slice(a - from, b - from) }] })
      at = b
    }
    if (out.length === 0) return [t]
    if (at < to) out.push({ type: 'text', value: value.slice(at - from) })
    return out
  }
  const walk = (node: Node): void => {
    if (!node.children || ['pre', 'code', 'svg', 'math'].includes(node.tagName ?? '')) return
    node.children = node.children.flatMap((child) => {
      if (child.type === 'text') return split(child)
      walk(child)
      return [child]
    })
  }
  return (tree: Node): void => walk(tree)
}
