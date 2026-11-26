/**
 * The atelier's formats: a piece of data is always written the same way,
 * whatever the screen. See docs/design/langage.md, "Formats".
 *
 * Everything that comes from the machine — id, duration, counter — is short
 * and reads at a glance, as in Linear (ENG-123), GitHub (RelativeTime) and
 * Geist (tabular figures).
 */
import { t } from './i18n/index.js'

/**
 * A project's prefix, in three capital letters: "basta" → "BAS",
 * "acme-web-app" → "AWA". Three or more words give their initials;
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

/** A ticket's global id as written in a text (« LAR-5 », « APP-30 »), its number captured. */
export const TICKET_KEY = /\b[A-Z]{2,8}-(\d+)\b/

const MIN = 60_000
const HOUR = 60 * MIN
const DAY = 24 * HOUR

/**
 * A short relative time, like Primer's `RelativeTime` in micro format:
 * "à l'instant", "4 min", "2 h", "3 j". Beyond 30 days, the absolute date
 * ("12 sept."): a gap that large is no longer counted.
 */
export function relativeTime(date: string | number | Date, now = Date.now()): string {
  const time = new Date(date).getTime()
  if (Number.isNaN(time)) return ''
  const elapsed = Math.max(0, now - time)
  if (elapsed < MIN) return t('format.justNow')
  if (elapsed < HOUR) return t('format.minutes', { minutes: Math.floor(elapsed / MIN) })
  if (elapsed < DAY) return t('format.hours', { hours: Math.floor(elapsed / HOUR) })
  if (elapsed < 30 * DAY) return t('format.days', { days: Math.floor(elapsed / DAY) })
  return shortDate(time)
}

/** `21 oct.`: a date in a line of facts (a project's last shipment, when a token expired). '' when unreadable. */
export function shortDate(date: string | number | Date): string {
  const d = new Date(date)
  if (Number.isNaN(d.getTime())) return ''
  return SHORT_DATE.format(d)
}
// Made once: `toLocaleDateString` builds its formatter at each call, and a list of discussions asks it hundreds of times.
const SHORT_DATE = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' })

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
  if (s < 60) return t('format.seconds', { seconds: s })
  const m = Math.floor(s / 60)
  if (m < 60) return s % 60 === 0 ? t('format.minutes', { minutes: m }) : t('format.minutesSeconds', { minutes: m, seconds: s % 60 })
  const h = Math.floor(m / 60)
  return t('format.hoursMinutes', { hours: h, minutes: String(m % 60).padStart(2, '0') })
}

/** A token count: "812", "42 k", "1,2 M". */
export function formatTokens(n: number): string {
  if (n < 1000) return String(n)
  if (n < 1_000_000) return t('format.thousands', { n: Math.round(n / 1000) })
  return t('format.millions', { n: (n / 1_000_000).toLocaleString('fr-FR', { maximumFractionDigits: 1 }) })
}

/** A diff: "+81 −3", with the real minus sign. */
export function diff(additions: number, deletions: number): string {
  return `+${additions} −${deletions}`
}

/**
 * Where a folder stands against GitHub, in words: what is modified, to push, to pull. Three
 * different things — a folder behind GitHub has nothing to push (Theo, 2026-10-14: Basta showed
 * "18 à pousser" while it was 18 commits behind).
 */
export function gitMoves(git: { dirty: number; ahead: number; behind: number }): string {
  return [
    git.dirty > 0 && t('projects.changed', { count: git.dirty }),
    git.ahead > 0 && t('projects.toPush', { count: git.ahead }),
    git.behind > 0 && t('projects.toPull', { count: git.behind }),
  ]
    .filter(Boolean)
    .join(' · ')
}

/** A sentence's first letter in capital: 'lance les tests' → 'Lance les tests'. */
export const capitalize = (x: string): string => x.charAt(0).toUpperCase() + x.slice(1)

/** A text cut to `max` characters, an ellipsis after the last word kept: a channel's name inside a sentence. */
export const clip = (x: string, max: number): string => (x.length > max ? `${x.slice(0, max).trimEnd()}…` : x)

/** A line of Markdown read as words: emphasis, code and links dropped, their text kept (a summary on one line). */
export function plainText(md: string): string {
  return md
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/(\*\*|__)(.+?)\1/g, '$2')
    .replace(/(\*|_)(.+?)\1/g, '$2')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/\s+/g, ' ')
    .trim()
}

/** `8,2 Go`, `340 Mo` (French units): a folder's room, as people say it. */
export const gigabytes = (bytes: number): string =>
  bytes >= 1024 ** 3
    ? `${(bytes / 1024 ** 3).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} Go`
    : `${Math.max(1, Math.round(bytes / 1024 ** 2))} Mo`
