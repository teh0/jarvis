/**
 * The atelier's formats: a piece of data is always written the same way,
 * whatever the screen. See docs/design/langage.md, "Formats".
 *
 * Everything that comes from the machine — id, duration, counter — is short
 * and reads at a glance, as in Linear (ENG-123), GitHub (RelativeTime) and
 * Geist (tabular figures).
 */

/**
 * A project's prefix, in three capital letters: "basta" → "BAS",
 * "les-ignobles-ia" → "LII". Three or more words give their initials;
 * otherwise we take the start of the name. It is derived, not stored: renaming
 * a project renames its tickets, but their number stays.
 */
export function prefixOf(name: string): string {
  const words = name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
  if (words.length === 0) return 'TCK'
  const raw = words.length >= 3 ? words.slice(0, 3).map((m) => m[0]).join('') : words.join('')
  return raw.slice(0, 3).toUpperCase()
}

/** A ticket's short id: "BAS-12". Without a number, nothing. */
export function shortId(projectName: string, ticketNumber: number | null | undefined): string {
  if (!ticketNumber) return ''
  return `${prefixOf(projectName)}-${ticketNumber}`
}

const MIN = 60_000
const HOUR = 60 * MIN
const DAY = 24 * HOUR

/**
 * A short relative time, like Primer's `RelativeTime` in micro format:
 * "à l'instant", "4 min", "2 h", "3 j". Beyond 30 days, the absolute date
 * ("12 sept."): a gap that large is no longer counted.
 */
export function relativeTime(date: string | number | Date, now = Date.now()): string {
  const t = new Date(date).getTime()
  if (Number.isNaN(t)) return ''
  const elapsed = Math.max(0, now - t)
  if (elapsed < MIN) return "à l'instant"
  if (elapsed < HOUR) return `${Math.floor(elapsed / MIN)} min`
  if (elapsed < DAY) return `${Math.floor(elapsed / HOUR)} h`
  if (elapsed < 30 * DAY) return `${Math.floor(elapsed / DAY)} j`
  return new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })
}

/** The full date, for a relative time's tooltip. */
export function fullDate(date: string | number | Date): string {
  const d = new Date(date)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' })
}

/**
 * A duration, like a GitHub Actions step: "53 s", "2 min 13 s", "1 h 04".
 * Seconds drop off beyond an hour: nobody reads them anymore.
 */
export function formatDuration(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000))
  if (s < 60) return `${s} s`
  const m = Math.floor(s / 60)
  if (m < 60) return s % 60 === 0 ? `${m} min` : `${m} min ${s % 60} s`
  const h = Math.floor(m / 60)
  return `${h} h ${String(m % 60).padStart(2, '0')}`
}

/** A token count: "812", "42 k", "1,2 M". */
export function formatTokens(n: number): string {
  if (n < 1000) return String(n)
  if (n < 1_000_000) return `${Math.round(n / 1000)} k`
  return `${(n / 1_000_000).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} M`
}

/** A diff: "+81 −3", with the real minus sign. */
export function diff(additions: number, deletions: number): string {
  return `+${additions} −${deletions}`
}
