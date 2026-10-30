import type { PaneView } from './parts'

/**
 * The views a mission's right panel went through, as a browser's history (Theo, 2026-10-30: back and forward arrows
 * between the tickets, the journal…): `stack` in the order seen, `at` the one shown. Opening a view after going back
 * drops the ones ahead, as a browser does.
 */
export type PaneHistory = { stack: PaneView[]; at: number }

/** How far back it goes: enough to retrace a session's steps, never a list that grows for hours. */
const DEPTH = 30

export const NO_HISTORY: PaneHistory = { stack: [], at: -1 }

/** The history once `view` is opened: on top of the one shown, those ahead dropped; the same view again changes nothing. */
export function visit(h: PaneHistory, view: PaneView): PaneHistory {
  if (h.stack[h.at] === view) return h
  const stack = [...h.stack.slice(0, h.at + 1), view].slice(-DEPTH)
  return { stack, at: stack.length - 1 }
}

/** The history one step back (`-1`) or forward (`1`); the same when there is none that way. */
export function step(h: PaneHistory, by: -1 | 1): PaneHistory {
  const at = h.at + by
  return at < 0 || at >= h.stack.length ? h : { ...h, at }
}

export const canStep = (h: PaneHistory, by: -1 | 1): boolean => step(h, by) !== h

/**
 * The step a key asks for: ⌘[ back and ⌘] forward, as Safari and Finder, read from the key's place (`code`) so a
 * French keyboard needs no ⌥⇧ — its ^ and $ keys; `undefined` for any other key.
 */
export function stepOfKey(e: Pick<KeyboardEvent, 'code' | 'metaKey' | 'ctrlKey' | 'altKey' | 'shiftKey'>): -1 | 1 | undefined {
  if (!e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return undefined
  return e.code === 'BracketLeft' ? -1 : e.code === 'BracketRight' ? 1 : undefined
}
