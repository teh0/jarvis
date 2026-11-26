import { titleKey } from './discussionTitle.mjs'
import { shortDate } from './format'

/** A discussion as a list shows it. */
type Listed = { session: string; project: string; title: string; created_at: string }

const dayOf = (d: Date): string => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
// Made once: `toLocaleTimeString` builds its formatter at each call (shortDate's, the same).
const TIME = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' })
const timeOf = (d: Date): string => TIME.format(d)

/**
 * What tells apart discussions of a project that show the same title (older ones, named before Jarvis refused
 * twins): when each began — its day (« 3 nov. »), its time when another twin began the same day (« 14:05 » today,
 * « 3 nov. 14:05 » before). By session; a discussion whose title is its own gets none.
 */
export function twinSuffixes(list: readonly Listed[], now = new Date()): Map<string, string> {
  const groups = new Map<string, Listed[]>()
  for (const d of list) {
    const key = titleKey(d.title)
    if (!key) continue
    const k = `${d.project}\n${key}`
    groups.set(k, [...(groups.get(k) ?? []), d])
  }
  const out = new Map<string, string>()
  for (const twins of groups.values()) {
    if (twins.length < 2) continue
    for (const d of twins) {
      const at = new Date(d.created_at)
      if (Number.isNaN(at.getTime())) continue
      const sameDay = twins.some((x) => x !== d && dayOf(new Date(x.created_at)) === dayOf(at))
      out.set(d.session, !sameDay ? shortDate(at) : dayOf(at) === dayOf(now) ? timeOf(at) : `${shortDate(at)} ${timeOf(at)}`)
    }
  }
  return out
}
