/**
 * Where the sun is (the forest of the home page, Theo 2026-10-14): its height above the horizon and
 * its direction, for a place and a moment — NOAA's simplified formulas, a fraction of a degree off,
 * enough to light an island like the sky outside.
 */

const rad = Math.PI / 180

/** The sun at `date` seen from `lat`, `lon` (degrees): elevation (−90…90, below 0 it's night) and azimuth (0 north, 90 east). */
export function sunPosition(date: Date, lat: number, lon: number): { elevation: number; azimuth: number } {
  const jd = date.getTime() / 86_400_000 + 2440587.5
  const n = jd - 2451545.0
  const L = (280.46 + 0.9856474 * n) % 360
  const g = ((357.528 + 0.9856003 * n) % 360) * rad
  const lambda = (L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * rad
  const epsilon = (23.439 - 0.0000004 * n) * rad
  const ra = Math.atan2(Math.cos(epsilon) * Math.sin(lambda), Math.cos(lambda))
  const dec = Math.asin(Math.sin(epsilon) * Math.sin(lambda))
  const gmst = (18.697374558 + 24.06570982441908 * n) % 24
  const lst = (gmst * 15 + lon) * rad
  const ha = lst - ra
  const phi = lat * rad
  const elevation = Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(ha))
  const azimuth = Math.atan2(-Math.sin(ha), Math.tan(dec) * Math.cos(phi) - Math.sin(phi) * Math.cos(ha))
  return { elevation: elevation / rad, azimuth: ((azimuth / rad) + 360) % 360 }
}

/** Where a time zone roughly is: enough to place the sun when no city was set. Paris otherwise. */
export function placeOfTimeZone(tz: string): { lat: number; lon: number; name: string } {
  const known: Record<string, { lat: number; lon: number; name: string }> = {
    'Europe/Paris': { lat: 48.86, lon: 2.35, name: 'Paris' },
    'Europe/London': { lat: 51.51, lon: -0.13, name: 'Londres' },
    'Europe/Brussels': { lat: 50.85, lon: 4.35, name: 'Bruxelles' },
    'Europe/Zurich': { lat: 47.37, lon: 8.54, name: 'Zurich' },
    'America/Montreal': { lat: 45.5, lon: -73.57, name: 'Montréal' },
    'America/Toronto': { lat: 43.65, lon: -79.38, name: 'Toronto' },
    'America/New_York': { lat: 40.71, lon: -74.01, name: 'New York' },
  }
  return known[tz] ?? known['Europe/Paris']
}
