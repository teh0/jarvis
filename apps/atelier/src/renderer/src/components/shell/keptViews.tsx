// The conversations of the open tabs, kept alive behind the one on screen: going from one to another shows it, never builds it again.
import { useRef, useState } from 'react'
import { cn } from 'cn'
import { samePlace } from '@/components/shell/placeView'
import type { Place } from '@/components/shell/place'
import { Shown } from '@/lib/shown'

/** How many conversations stay alive behind the one on screen, the least recently seen let go first. */
const KEPT = 6

/**
 * The view on screen, and behind it the conversations of the open tabs last seen (Theo, 2026-11-06: « quand je passe d'une
 * discussion à l'autre, la page se reconstruit », a question's card gone and back): each stays mounted where it was —
 * its thread, its scroll, its card, its draft —, hidden and inert, and shows again at once. Any other place is drawn as
 * before. A kept view never moves in the tree, so its scroll holds.
 */
export function KeptViews({ place, tabs, render }: { place: Place; tabs: Place[]; render: (p: Place) => React.ReactNode }): React.JSX.Element {
  const alive = place.kind === 'channel'
  const seen = useRef(new Map<string, number>())
  const [kept, setKept] = useState<Place[]>([])
  const key = JSON.stringify(place)
  // Kept in the order first seen; the oldest seen leaves past the cap, and so does a tab closed.
  let next = kept.filter((p) => samePlace(p, place) || tabs.some((x) => samePlace(x, p)))
  if (alive) {
    seen.current.set(key, Date.now())
    if (!next.some((p) => samePlace(p, place))) next = [...next, place]
    while (next.length > KEPT) {
      const oldest = next.reduce((a, b) => ((seen.current.get(JSON.stringify(a)) ?? 0) <= (seen.current.get(JSON.stringify(b)) ?? 0) ? a : b))
      next = next.filter((p) => p !== oldest)
    }
  }
  if (next.length !== kept.length || next.some((p, i) => p !== kept[i])) setKept(next)
  return (
    <>
      {!alive && render(place)}
      {next.map((p) => {
        const on = samePlace(p, place)
        return (
          // Behind, its animations wait too (an agent's face blinks in each message): nothing moves where no one looks.
          <div key={JSON.stringify(p)} inert={!on} aria-hidden={!on || undefined} className={cn('flex min-h-0 min-w-0 flex-1 flex-col', !on && 'pointer-events-none invisible absolute inset-0 [&_*]:[animation-play-state:paused]!')}>
            <Shown.Provider value={on}>
              <Still on={on}>{render(p)}</Still>
            </Shown.Provider>
          </div>
        )
      })}
    </>
  )
}

/**
 * A view behind the one on screen, as it was last drawn: what the shell reads every few seconds doesn't draw it again
 * while no one sees it (2026-11-26: six conversations of thousands of lines redrawn behind the one on screen, a quarter
 * of a core at rest). Its own state still moves it; shown again, it is drawn from what is now.
 */
function Still({ on, children }: { on: boolean; children: React.ReactNode }): React.ReactNode {
  const drawn = useRef(children)
  if (on) drawn.current = children
  return drawn.current
}
