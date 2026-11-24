import type { HomeData } from '../../../../shared/home'

type Waiting = HomeData['waiting'][number]

/** One thing waiting on you, the same from one reading of the home to the next. */
const keyOf = (w: Waiting): string => `${w.mission}:${w.kind}:${w.detail}:${w.asks ?? ''}`

/**
 * What waiting is new since Jarvis opened, each told once (Theo, 2026-11-24: « je me fais spam de notif quand il y a
 * une question en attente »): `told` keeps everything said, never forgotten while Jarvis runs — a question that drops
 * out of the list a moment (its session restarting, a reading between two) comes back without a second chime. The
 * first reading tells nothing: what already waited when Jarvis opened.
 */
export function freshWaiting(told: Set<string> | null, waiting: Waiting[]): { told: Set<string>; fresh: Waiting[] } {
  if (told === null) return { told: new Set(waiting.map(keyOf)), fresh: [] }
  const fresh = waiting.filter((w) => !told.has(keyOf(w)))
  return { told: new Set([...told, ...fresh.map(keyOf)]), fresh }
}
