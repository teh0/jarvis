import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { stillMotion } from '@/components/ui/scene'

/** How long a card takes to slide from where it was to where it lands. */
const SLIDE_MS = 460

/**
 * Cards that change place slide there instead of jumping (FLIP): each `[data-flip]` of `box`, by its value, remembered
 * where it stood; when `key` changes — a ticket moved from one group to another —, each one that moved starts from its
 * old place and slides to its new one. Nothing on the first look, nothing under reduced motion.
 */
export function useFlip(box: React.RefObject<HTMLElement | null>, key: string): void {
  const was = useRef<{ key: string; at: Map<string, { left: number; top: number }> } | null>(null)
  // Where each card stands in its list, read after every render (the list scrolls, a line grows, the window is resized):
  // a move starts from the last place seen.
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const origin = el.getBoundingClientRect()
    const cards = [...el.querySelectorAll<HTMLElement>('[data-flip]')]
    const placeOf = (c: HTMLElement): { left: number; top: number } => {
      const r = c.getBoundingClientRect()
      return { left: r.left - origin.left + el.scrollLeft, top: r.top - origin.top + el.scrollTop }
    }
    const at = new Map(cards.map((c) => [c.dataset.flip ?? '', placeOf(c)] as const))
    const before = was.current
    was.current = { key, at }
    if (!before || before.key === key || stillMotion()) return
    for (const c of cards) {
      const from = before.at.get(c.dataset.flip ?? '')
      const to = at.get(c.dataset.flip ?? '')
      if (!from || !to || !c.animate) continue
      const dx = from.left - to.left
      const dy = from.top - to.top
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue
      c.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: SLIDE_MS, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' })
    }
  })
}

/**
 * The ids whose group just changed from one look to the next (a ticket to do → in progress → ready → shipped): what
 * lands is lit once where it lands, so a move is seen and not only found. None on the first look.
 */
export function useLanded<G>(groups: ReadonlyMap<string, G>, ms = 1600): Set<string> {
  const seen = useRef<ReadonlyMap<string, G> | null>(null)
  const [landed, setLanded] = useState<Set<string>>(new Set())
  const key = [...groups].map(([id, g]) => `${id}:${String(g)}`).join(',')
  useEffect(() => {
    const was = seen.current
    seen.current = groups
    if (!was) return
    const moved = [...groups].filter(([id, g]) => was.has(id) && was.get(id) !== g).map(([id]) => id)
    if (moved.length === 0) return
    setLanded(new Set(moved))
    const timer = setTimeout(() => setLanded(new Set()), ms)
    return () => clearTimeout(timer)
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
  return landed
}

/** Whether `on` has just turned true while on screen (an agent's work ended, a step passed): true for `ms`, then false. */
export function useJustTurned(on: boolean, ms = 1200): boolean {
  const was = useRef(on)
  const [just, setJust] = useState(false)
  useEffect(() => {
    const turned = on && !was.current
    was.current = on
    if (!turned) return
    setJust(true)
    const timer = setTimeout(() => setJust(false), ms)
    return () => clearTimeout(timer)
  }, [on, ms])
  return just
}
