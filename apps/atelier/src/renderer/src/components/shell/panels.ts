// Each conversation's right-hand panel: the page, the device or the thread beside it is its own, never another's.
import { useRef, useState } from 'react'
import type { Panel, Place } from '@/components/shell/place'

/**
 * Whose panel a place shows: a conversation's own (its session), a fresh discussion's until it becomes one, or the one
 * every other place shares (''). Two projects worked on side by side each keep theirs (Theo, 2026-12-11: « le simulateur
 * qui fait la démo du projet A s'affiche dans la conv du projet B »).
 */
export const ownerOf = (p: Place): string => (p.kind === 'channel' ? p.session : p.kind === 'new' ? `new:${p.project}:${p.n}` : '')

/** Pages and devices kept alive behind the one on screen: their session goes on driving them, a stream doesn't start again. */
const LIVE = 6
const live = (p: Panel): boolean => p.kind === 'page' || (p.kind === 'device' && p.url !== '')

type Held = { id: number; panel: Panel }
export type Panels = {
  /** the panel of the place on screen */
  panel: Panel | null
  /** what the place on screen shows beside it */
  set: (p: Panel | null) => void
  /** what a conversation shows beside it, on screen or not */
  setFor: (owner: string, p: Panel | null) => void
  /** a fresh discussion that became a conversation: its panel goes with it */
  carry: (from: string, to: string) => void
  /** the panels to draw, in a steady order (a webview moved in the page loads again): the one on screen, and the live ones behind */
  drawn: { owner: string; id: number; panel: Panel; on: boolean }[]
}

export function usePanels(owner: string): Panels {
  const [held, setHeld] = useState<Record<string, Held>>({})
  const next = useRef(1)
  // When each was last on screen or given something: the oldest live ones past LIVE are no longer drawn.
  const seen = useRef(new Map<string, number>())
  seen.current.set(owner, Date.now())
  const setFor = (who: string, p: Panel | null): void => {
    seen.current.set(who, Date.now())
    setHeld((all) => {
      const { [who]: was, ...rest } = all
      if (!p) return rest
      // In place, keeping its id: the same webview goes on, its title or its address changed.
      return was ? { ...all, [who]: { id: was.id, panel: p } } : { ...all, [who]: { id: next.current++, panel: p } }
    })
  }
  const carry = (from: string, to: string): void =>
    setHeld((all) => {
      const { [from]: was, ...rest } = all
      return was && !all[to] ? { ...rest, [to]: was } : all
    })
  const behind = Object.entries(held)
    .filter(([who, h]) => who !== owner && live(h.panel))
    .sort(([a], [b]) => (seen.current.get(b) ?? 0) - (seen.current.get(a) ?? 0))
    .slice(0, LIVE)
    .map(([who]) => who)
  const drawn = Object.entries(held)
    .filter(([who]) => who === owner || behind.includes(who))
    .map(([who, h]) => ({ owner: who, id: h.id, panel: h.panel, on: who === owner }))
  return { panel: held[owner]?.panel ?? null, set: (p) => setFor(owner, p), setFor, carry, drawn }
}
