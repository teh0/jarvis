// What the screens read again every few seconds, read only while someone can see it, and drawn again only when it changed.
import { useCallback, useEffect, useRef, useState, type DependencyList } from 'react'
import { useShown } from '@/lib/shown'

/** Two readings that say the same: the same value, or the same content (a Map or a Set by its entries). */
export function same(a: unknown, b: unknown): boolean {
  if (a === b) return true
  const plain = (_k: string, v: unknown): unknown => (v instanceof Map ? [...v] : v instanceof Set ? [...v] : v)
  try {
    return JSON.stringify(a, plain) === JSON.stringify(b, plain)
  } catch {
    return false
  }
}

/**
 * `useState` whose setter does nothing when given what it holds already, by content (`same`): a reading of the same
 * content draws nothing again (2026-11-26: the window redrew every conversation kept behind the one on screen every
 * second and a half, the polls handing new objects of the same content). Not `setX(x => same ? x : next)`: React keeps
 * each update it is handed until the component draws again, and a component that no longer draws would pile up one
 * reading per poll, for hours.
 */
export function useSteady<T>(initial: T | (() => T)): [T, (next: T) => void] {
  const [value, setValue] = useState(initial)
  const held = useRef(value)
  held.current = value
  const set = useCallback((next: T): void => {
    if (same(held.current, next)) return
    held.current = next
    setValue(() => next)
  }, [])
  return [value, set]
}

/**
 * `read` now, then every `every` ms while the window can be seen; a minimised or hidden window reads nothing, and
 * reads at once when it shows again. The returned function stops it.
 */
export function poll(read: () => void, every: number): () => void {
  let timer: ReturnType<typeof setInterval> | undefined
  const start = (): void => {
    if (timer === undefined) timer = setInterval(read, every)
  }
  const stop = (): void => {
    clearInterval(timer)
    timer = undefined
  }
  const changed = (): void => {
    if (document.visibilityState === 'hidden') return stop()
    if (timer === undefined) read()
    start()
  }
  read()
  if (document.visibilityState !== 'hidden') start()
  document.addEventListener('visibilitychange', changed)
  return () => {
    stop()
    document.removeEventListener('visibilitychange', changed)
  }
}

/**
 * `poll` for a component: again when `deps` change, and — inside a view kept behind the one on screen
 * (shell/keptViews.tsx) — not while it is behind: shown again, it reads at once. `on` false reads nothing. `read` is
 * given whether its answer still matters: one come back after the deps changed or the component left lands nowhere.
 */
export function usePoll(read: (alive: () => boolean) => void, every: number, deps: DependencyList, on = true): void {
  const shown = useShown()
  const latest = useRef(read)
  latest.current = read
  useEffect(() => {
    if (!on || !shown) return
    let alive = true
    const stop = poll(() => latest.current(() => alive), every)
    return () => {
      alive = false
      stop()
    }
  }, [...deps, on, shown, every]) // eslint-disable-line react-hooks/exhaustive-deps
}
