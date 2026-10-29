/**
 * The geometry and zones of the kit's gauge (gauge.tsx): angles in degrees, 0° straight up and clockwise, as a clock's hand.
 */

/** The point of a circle at an angle. */
export function pointAt(cx: number, cy: number, r: number, angle: number): { x: number; y: number } {
  const a = (angle * Math.PI) / 180
  return { x: cx + r * Math.sin(a), y: cy - r * Math.cos(a) }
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
