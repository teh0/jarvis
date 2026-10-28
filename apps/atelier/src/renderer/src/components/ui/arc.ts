/**
 * The geometry of the kit's cell gauge (gauge.tsx): angles in degrees, 0° straight up and clockwise, as a clock's hand.
 */

/** How far the gauge turns, from 0 to 100: 240°, its opening at the bottom. */
const SWEEP = 240

/** The point of a circle at an angle. */
export function pointAt(cx: number, cy: number, r: number, angle: number): { x: number; y: number } {
  const a = (angle * Math.PI) / 180
  return { x: cx + r * Math.sin(a), y: cy - r * Math.cos(a) }
}

/** The angles of `n` cells spread evenly along the sweep, the first at its start, the last at its end. */
export function cellAngles(n: number, sweep = SWEEP): number[] {
  if (n <= 1) return [0]
  return Array.from({ length: n }, (_, k) => -sweep / 2 + (sweep * k) / (n - 1))
}

/** How many of `n` cells a value of 0–100 lights: rounded, at least one for anything used, all of them at 100. */
export function litCells(value: number, n: number): number {
  const v = Math.max(0, Math.min(100, value))
  if (v <= 0) return 0
  return Math.max(1, Math.round((v / 100) * n))
}

export type ZoneTone = 'calm' | 'warning' | 'danger'
/** A stretch of the gauge, up to `to` included, in its tone. */
export type Zone = { to: number; tone: ZoneTone }

/** The gauges' zones, from what is used: calm up to 80 %, amber up to 95 %, then red (the Claude plan reads in them). */
export const GAUGE_ZONES: Zone[] = [
  { to: 80, tone: 'calm' },
  { to: 95, tone: 'warning' },
  { to: 100, tone: 'danger' },
]

/** The zone a value falls in: the first whose bound it does not pass, the last for an overflow. */
export function zoneAt(value: number, zones: Zone[]): ZoneTone {
  return (zones.find((z) => value <= z.to) ?? zones[zones.length - 1]).tone
}
