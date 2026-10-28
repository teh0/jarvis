/**
 * The geometry of the kit's round pieces — the dial (gauge.tsx) and the ring of shares (donut.tsx): angles in degrees,
 * 0° straight up and clockwise, as a clock's hand.
 */

/** How far the dial turns, from 0 to 100: a speedometer's 240°, its opening at the bottom. */
export const SWEEP = 240

/** A value of 0–100 as the dial's angle: −120° at 0, 0° at 50, +120° at 100; what overflows stays on the dial. */
export function angleOf(value: number, sweep = SWEEP): number {
  const v = Math.max(0, Math.min(100, value))
  return -sweep / 2 + (sweep * v) / 100
}

/** The point of a circle at an angle. */
export function pointAt(cx: number, cy: number, r: number, angle: number): { x: number; y: number } {
  const a = (angle * Math.PI) / 180
  return { x: cx + r * Math.sin(a), y: cy - r * Math.cos(a) }
}

const n = (x: number): number => +x.toFixed(3)

/** An SVG arc from one angle to another, clockwise. */
export function arcPath(cx: number, cy: number, r: number, from: number, to: number): string {
  const a = pointAt(cx, cy, r, from)
  const b = pointAt(cx, cy, r, to)
  return `M ${n(a.x)} ${n(a.y)} A ${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${n(b.x)} ${n(b.y)}`
}

/** The dial's marks: a major one every `step`, a minor one halfway between two when `minor`. */
export function ticksOf(step: number, minor = true): { value: number; major: boolean }[] {
  const out: { value: number; major: boolean }[] = []
  for (let v = 0; v <= 100; v += step / 2) {
    const major = Math.abs(v % step) < 1e-9
    if (major || minor) out.push({ value: v, major })
  }
  return out
}

export type ZoneTone = 'calm' | 'warning' | 'danger'
/** A stretch of the dial, up to `to` included, in its tone. */
export type Zone = { to: number; tone: ZoneTone }

/** The zone a value falls in: the first whose bound it does not pass, the last for an overflow. */
export function zoneAt(value: number, zones: Zone[]): ZoneTone {
  return (zones.find((z) => value <= z.to) ?? zones[zones.length - 1]).tone
}

/**
 * Shares of a ring, clockwise from the top, by weight, `gap` degrees between two; a lone share closes the ring, a
 * tiny one keeps half a degree. A share of nothing is an empty slice (from = to).
 */
export function slices(values: number[], gap: number): { index: number; from: number; to: number }[] {
  const total = values.reduce((s, v) => s + Math.max(0, v), 0)
  const shown = values.filter((v) => v > 0).length
  let at = 0
  return values.map((v, index) => {
    if (v <= 0 || total <= 0) return { index, from: at, to: at }
    if (shown === 1) return { index, from: 0, to: 360 }
    const from = at
    at += (360 * v) / total
    if (at - from - gap >= 0.5) return { index, from: from + gap / 2, to: at - gap / 2 }
    const mid = (from + at) / 2
    return { index, from: mid - 0.25, to: mid + 0.25 }
  })
}
