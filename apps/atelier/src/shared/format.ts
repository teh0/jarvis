/**
 * Les formats de l'atelier : une donnée s'écrit toujours de la même façon,
 * quel que soit l'écran. Voir docs/design/langage.md, « Formats ».
 *
 * Tout ce qui vient de la machine — identifiant, durée, compteur — est court
 * et se lit d'un coup d'œil, comme chez Linear (ENG-123), GitHub (RelativeTime)
 * et Geist (chiffres tabulaires).
 */

/**
 * Le préfixe d'un projet, en trois lettres capitales : « basta » → « BAS »,
 * « les-ignobles-ia » → « LII ». Trois mots ou plus donnent leurs initiales ;
 * sinon on prend le début du nom. Il est dérivé, pas stocké : renommer un
 * projet renomme ses tickets, mais leur numéro reste.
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

/** L'identifiant court d'un ticket : « BAS-12 ». Sans numéro, rien. */
export function shortId(projectName: string, ticketNumber: number | null | undefined): string {
  if (!ticketNumber) return ''
  return `${prefixOf(projectName)}-${ticketNumber}`
}

const MIN = 60_000
const HOUR = 60 * MIN
const DAY = 24 * HOUR

/**
 * Un temps relatif court, façon `RelativeTime` de Primer en format micro :
 * « à l'instant », « 4 min », « 2 h », « 3 j ». Au-delà de 30 jours, la date
 * absolue (« 12 sept. ») : un écart si grand ne se compte plus.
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

/** La date complète, pour l'info-bulle d'un temps relatif. */
export function fullDate(date: string | number | Date): string {
  const d = new Date(date)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' })
}

/**
 * Une durée, comme une étape de GitHub Actions : « 53 s », « 2 min 13 s »,
 * « 1 h 04 ». Les secondes disparaissent au-delà d'une heure : on ne les lit
 * plus.
 */
export function formatDuration(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000))
  if (s < 60) return `${s} s`
  const m = Math.floor(s / 60)
  if (m < 60) return s % 60 === 0 ? `${m} min` : `${m} min ${s % 60} s`
  const h = Math.floor(m / 60)
  return `${h} h ${String(m % 60).padStart(2, '0')}`
}

/** Un nombre de jetons : « 812 », « 42 k », « 1,2 M ». */
export function formatTokens(n: number): string {
  if (n < 1000) return String(n)
  if (n < 1_000_000) return `${Math.round(n / 1000)} k`
  return `${(n / 1_000_000).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} M`
}

/** Un diff : « +81 −3 », avec le vrai signe moins. */
export function diff(additions: number, deletions: number): string {
  return `+${additions} −${deletions}`
}
