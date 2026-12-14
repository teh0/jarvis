import { useSyncExternalStore } from 'react'

/**
 * The conversations kept in the sidebar's « Favoris » (Theo, 2026-12-09), by their session, the first marked first: read
 * once for every row that shows them, and again whenever main says they changed — from this window or another.
 */
const kept = { list: [] as string[], hearers: new Set<() => void>(), off: null as (() => void) | null }
const read = (): void =>
  void window.atelier.favorites
    .list()
    .then((list) => {
      kept.list = list
      kept.hearers.forEach((f) => f())
    })
    .catch(() => undefined)
function hear(f: () => void): () => void {
  kept.hearers.add(f)
  if (!kept.off && typeof window.atelier?.favorites?.list === 'function') {
    read()
    kept.off = window.atelier.favorites.onChange(read)
  }
  return () => {
    kept.hearers.delete(f)
    if (kept.hearers.size === 0) kept.off?.(), (kept.off = null)
  }
}

/** The favorite sessions, in the order they were marked. */
export const useFavorites = (): string[] => useSyncExternalStore(hear, () => kept.list)

/** A conversation marked a favorite or no longer: shown at once, then as main has it. */
export function setFavorite(session: string, on: boolean): void {
  kept.list = on ? [...kept.list.filter((s) => s !== session), session] : kept.list.filter((s) => s !== session)
  kept.hearers.forEach((f) => f())
  void window.atelier.favorites.set(session, on).catch(read)
}
