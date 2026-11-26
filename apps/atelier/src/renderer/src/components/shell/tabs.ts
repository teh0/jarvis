// The tabs of the bar at the window's foot (taskbar.tsx), as a code editor's (Theo, 2026-11-12: « beaucoup d'onglets
// restent, ça pollue pour rien »): only things get one, the last opened is a preview until you act in it, the forgotten
// ones tidy themselves, the pinned ones stay first.
import { useEffect, useRef, useState } from 'react'
import { TABS, keep, read, settled, type Place } from '@/components/shell/place'
import { samePlace } from '@/components/shell/placeView'
import { endedTurns, turnsOf, type Turn } from '@/components/shell/sign'
import type { HomeData } from '../../../../shared/home'
import type { Talk } from '@/components/shell/lists'

/**
 * A tab: what it shows; `kept` once you acted in it (else the one preview tab); `pinned` first and never tidied; when
 * last on screen; `unseen` while its conversation answered and you have not come back to it (sign.ts).
 */
export type Tab = { place: Place; kept: boolean; pinned: boolean; seen: number; unseen?: true }

/** How long a tab may go unseen before it closes at a launch, unless it waits on you, works or is pinned. */
export const FORGOTTEN_MS = 24 * 3_600_000

/** What gets a tab: a conversation, a mission's or a discussion's, a fresh one, the design. A project's overview, its lists, a tool, Home pass without one. */
export const isThing = (p: Place): boolean => p.kind === 'channel' || p.kind === 'new' || p.kind === 'sample' || p.kind === 'design'

/** The tabs as stored, from today's shape or the list of places kept before 2026-11-12 (each a kept tab, seen now). */
export function readTabs(stored: unknown, now = Date.now()): Tab[] {
  if (!Array.isArray(stored)) return []
  return stored.flatMap((x): Tab[] => {
    if (x && typeof x === 'object' && 'place' in x) {
      const t = x as Partial<Tab>
      return t.place ? [{ place: settled(t.place), kept: !!t.kept || !!t.pinned, pinned: !!t.pinned, seen: typeof t.seen === 'number' ? t.seen : now, ...(t.unseen === true && { unseen: true as const }) }] : []
    }
    return x && typeof x === 'object' && 'kind' in x ? [{ place: settled(x as Place), kept: true, pinned: false, seen: now }] : []
  })
}

/**
 * A place shown: a thing already in a tab is seen now; a fresh discussion that started takes its tab, kept — it began
 * with your words —; another thing replaces the preview tab, or comes as one at the end. A passing page changes nothing.
 */
export function opened(tabs: Tab[], was: Place, p: Place, now = Date.now()): Tab[] {
  if (!isThing(p)) return tabs
  if (tabs.some((x) => samePlace(x.place, p))) return tabs.map((x) => (samePlace(x.place, p) ? { ...x, seen: now } : x))
  const fresh = was.kind === 'new' && p.kind === 'channel' ? tabs.findIndex((x) => samePlace(x.place, was)) : -1
  if (fresh >= 0) return tabs.map((x, i) => (i === fresh ? { ...x, place: p, kept: true, seen: now } : x))
  const tab: Tab = { place: p, kept: false, pinned: false, seen: now }
  const preview = tabs.findIndex((x) => !x.kept && !x.pinned)
  return preview >= 0 ? tabs.map((x, i) => (i === preview ? tab : x)) : [...tabs, tab]
}

/** One tab changed by what it shows, the others as they were. */
const change = (tabs: Tab[], p: Place, f: (t: Tab) => Tab): Tab[] => (tabs.some((x) => samePlace(x.place, p)) ? tabs.map((x) => (samePlace(x.place, p) ? f(x) : x)) : tabs)

/** Acted in (a message sent, a card answered) or double-clicked: the preview tab becomes a kept one. */
export const kept = (tabs: Tab[], p: Place): Tab[] => change(tabs, p, (x) => (x.kept ? x : { ...x, kept: true }))
/** Pinned or let go: a pinned tab is kept too. */
export const pinned = (tabs: Tab[], p: Place, pin: boolean): Tab[] => change(tabs, p, (x) => ({ ...x, pinned: pin, kept: x.kept || pin }))

/**
 * The conversations whose turn just `ended` (sign.ts): their tab lights up while not shown; a tab shown goes out. The
 * same list when nothing changed, so nothing is saved.
 */
export function marked(tabs: Tab[], ended: string[], shown: (p: Place) => boolean): Tab[] {
  const lit = (x: Tab): boolean => !shown(x.place) && (!!x.unseen || (x.place.kind === 'channel' && ended.includes(x.place.session)))
  if (tabs.every((x) => lit(x) === !!x.unseen)) return tabs
  return tabs.map((x) => {
    if (lit(x) === !!x.unseen) return x
    const { unseen: _, ...rest } = x
    return lit(x) ? { ...rest, unseen: true as const } : rest
  })
}

/** Whether a conversation answered while you were elsewhere: its tab is lit. */
export const unseenIn = (tabs: Tab[], session: string): boolean => tabs.some((x) => !!x.unseen && x.place.kind === 'channel' && x.place.session === session)

/** At a launch, once what waits and works is known: a tab not seen for a day closes, unless pinned or `busy` (it waits on you or works). */
export const tidied = (tabs: Tab[], busy: (p: Place) => boolean, now = Date.now()): Tab[] => tabs.filter((x) => x.pinned || now - x.seen < FORGOTTEN_MS || busy(x.place))

/** In the bar's order: the pinned first, each group as opened. */
export const ordered = (tabs: Tab[]): Tab[] => [...tabs.filter((x) => x.pinned), ...tabs.filter((x) => !x.pinned)]

/** A sweep from one tab's menu, as a code editor's: the others, those after it in the bar, or all. */
export type Sweep = 'others' | 'right' | 'all'

/** What a sweep from `p` closes, in the bar's order: never a pinned tab, as an editor keeps its pinned ones. */
export function swept(tabs: Tab[], p: Place, how: Sweep): Place[] {
  const list = ordered(tabs)
  const at = list.findIndex((x) => samePlace(x.place, p))
  return list.filter((x, i) => !x.pinned && (how === 'all' || (how === 'others' ? i !== at : i > at))).map((x) => x.place)
}

/** The tabs, remembered across launches. */
export function useTabs(): {
  list: Tab[]
  opened: (was: Place, p: Place) => void
  keep: (p: Place) => void
  pin: (p: Place, pin: boolean) => void
  tidy: (busy: (p: Place) => boolean) => void
  mark: (ended: string[], shown: (p: Place) => boolean) => void
  close: (p: Place) => Place
  sweep: (p: Place, how: Sweep, on: Place, go: (p: Place) => void) => void
} {
  const [list, setList] = useState<Tab[]>(() => readTabs(read<unknown>(TABS, [])))
  const save = (f: (l: Tab[]) => Tab[]): void =>
    setList((l) => {
      const next = f(l)
      if (next !== l) keep(TABS, next.map((x) => ({ ...x, place: settled(x.place) })))
      return next
    })
  return {
    list,
    opened: (was, p) => save((l) => opened(l, was, p)),
    keep: (p) => save((l) => kept(l, p)),
    pin: (p, pin) => save((l) => pinned(l, p, pin)),
    mark: (ended, shown) => save((l) => marked(l, ended, shown)),
    tidy: (busy) =>
      save((l) => {
        const next = tidied(l, busy)
        return next.length === l.length ? l : next
      }),
    // Closed: what shows instead if it was on screen — its neighbour in the bar, Home after the last.
    close: (p) => {
      const shown = ordered(list)
      const i = shown.findIndex((x) => samePlace(x.place, p))
      const next = shown.filter((_, j) => j !== i)
      save((l) => l.filter((x) => !samePlace(x.place, p)))
      return next[Math.min(i, next.length - 1)]?.place ?? { kind: 'home' }
    },
    // Swept: if the one on screen `on` went, `go` to the tab swept from, or after « all » to the first left, Home without one.
    sweep: (p, how, on, go) => {
      const gone = swept(list, p, how)
      const left = ordered(list).filter((x) => !gone.some((g) => samePlace(g, x.place)))
      save((l) => (gone.length ? l.filter((x) => !gone.some((g) => samePlace(g, x.place))) : l))
      if (gone.some((g) => samePlace(g, on))) go(left.some((x) => samePlace(x.place, p)) ? p : (left[0]?.place ?? { kind: 'home' }))
    },
  }
}

/** Tidies the tabs once per launch, as soon as `ready` (what waits and works is known). */
export function useTidyAtLaunch(ready: boolean, tidy: () => void): void {
  const done = useRef(false)
  useEffect(() => {
    if (done.current || !ready) return
    done.current = true
    tidy()
  }, [ready]) // eslint-disable-line react-hooks/exhaustive-deps
}

/**
 * Each time the lists come or the views on screen change: the tabs of the conversations that just answered light up
 * unless shown, those shown go out (`marked`).
 */
export function useAnswered(home: HomeData | null, talks: Talk[], panes: Place[], mark: (ended: string[], shown: (p: Place) => boolean) => void): void {
  const before = useRef<Record<string, Turn> | null>(null)
  const turns = turnsOf(home, talks)
  const key = JSON.stringify(turns)
  const on = JSON.stringify(panes)
  useEffect(() => {
    // Not before both lists came once: a mission read first as a discussion would seem to answer.
    if (!home) return
    const ended = endedTurns(before.current, turns)
    before.current = turns
    mark(ended, (p) => panes.some((x) => samePlace(x, p)))
  }, [key, on, !!home]) // eslint-disable-line react-hooks/exhaustive-deps
}
