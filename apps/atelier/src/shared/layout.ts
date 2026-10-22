/**
 * A ticket's tab layout: which views are open, in which pane, in what order,
 * which one is in front, and the stack of closed ones (⌘⇧T reopens them,
 * most recent first).
 *
 * Everything is decided here, without React: the screen calls these functions
 * and stores the result. They never mutate their input and always return a
 * valid layout — at least one tab, one or two panes, no duplicate view. See
 * docs/design/langage.md, "Onglets et dock".
 */
import { t } from './i18n/index.js'

/**
 * A ticket view. Documents have a fixed name; a preview set by a session
 * (`preview` and `device` tools) is `view:<id>`; "figma", "browser" and
 * "simulator" are the tools' views when there is no preview to show yet.
 */
export type View = string

/** The ticket's documents, in toolbar and ⌥1…⌥4 order. */
export const DOCUMENTS = ['ticket', 'plan', 'changes', 'demo'] as const
export type Document = (typeof DOCUMENTS)[number]

export const DOCUMENT_NAMES: Record<Document, string> = {
  ticket: t('layout.documents.ticket'),
  plan: t('layout.documents.plan'),
  changes: t('layout.documents.changes'),
  demo: t('layout.documents.demo'),
}

/** ⌥1 for the ticket, ⌥4 for the demo. */
export const documentShortcut = (d: Document): string => `⌥${DOCUMENTS.indexOf(d) + 1}`

export type Pane = { tabs: View[]; active: View }

export type Layout = {
  /** one pane, or two: side by side (left, right), or one above the other (`axis` vertical: top, bottom) */
  panes: Pane[]
  /** how two panes share the room: side by side (the default) or one above the other */
  axis?: 'horizontal' | 'vertical'
  /** the pane shortcuts apply to: ⌘W, ⌥1… */
  focus: number
  /** the left pane's share, in percent, when there are two */
  size: number
  /** closed views, most recent last */
  closed: View[]
  /** views that once appeared on their own: once closed, they don't come back by themselves */
  known: View[]
}

/** What opens the first time: the ticket in front, then what gets looked up. */
export const DEFAULT_OPEN_VIEWS: View[] = ['ticket', 'plan', 'changes']

/** Enough to reopen everything closed in one sitting, no more. */
const CLOSED_STACK_MAX = 20

export function initialLayout(): Layout {
  return {
    panes: [{ tabs: [...DEFAULT_OPEN_VIEWS], active: 'ticket' }],
    focus: 0,
    size: 50,
    closed: [],
    known: [],
  }
}

/** All open views, left pane first. */
export const openViews = (d: Layout): View[] => d.panes.flatMap((g) => g.tabs)

/** The pane showing a view, or -1. */
export const paneOf = (d: Layout, v: View): number => d.panes.findIndex((g) => g.tabs.includes(v))

/** The front view, in the focused pane. */
export const active = (d: Layout): View => d.panes[d.focus]?.active ?? d.panes[0].active

/** Is a view on screen (open AND in front in its pane)? */
export const visible = (d: Layout, v: View): boolean => d.panes.some((g) => g.active === v)

const dedupe = (l: View[]): View[] => [...new Set(l)]

/**
 * Puts things right: no empty pane, an active view that is really in its
 * pane, a focus that exists. Every operation ends here.
 */
function normalizeLayout(d: Layout): Layout {
  const seen = new Set<View>()
  let panes = d.panes
    .map((g) => {
      const tabs = g.tabs.filter((v) => !seen.has(v) && (seen.add(v), true))
      return { tabs, active: tabs.includes(g.active) ? g.active : (tabs[0] ?? '') }
    })
    .filter((g) => g.tabs.length > 0)
    .slice(0, 2)
  if (panes.length === 0) panes = [{ tabs: ['ticket'], active: 'ticket' }]
  const focus = Math.min(Math.max(0, d.focus), panes.length - 1)
  const size = Math.min(80, Math.max(20, Number.isFinite(d.size) ? d.size : 50))
  const openSet = new Set(panes.flatMap((g) => g.tabs))
  return {
    panes,
    ...(panes.length === 2 && d.axis === 'vertical' ? { axis: 'vertical' as const } : {}),
    focus,
    size,
    closed: d.closed.filter((v) => !openSet.has(v)).slice(-CLOSED_STACK_MAX),
    known: dedupe(d.known),
  }
}

/**
 * Open a view, or bring it forward if already open: in the pane showing it,
 * otherwise in the focused one, right after the active tab.
 */
export function openView(d: Layout, v: View, pane?: number): Layout {
  const paneIndex = paneOf(d, v)
  if (paneIndex >= 0) {
    const panes = d.panes.map((g, i) => (i === paneIndex ? { ...g, active: v } : g))
    return normalizeLayout({ ...d, panes, focus: paneIndex })
  }
  const target = Math.min(pane ?? d.focus, d.panes.length - 1)
  const panes = d.panes.map((g, i) => {
    if (i !== target) return g
    const after = g.tabs.indexOf(g.active) + 1
    const tabs = [...g.tabs.slice(0, after), v, ...g.tabs.slice(after)]
    return { tabs, active: v }
  })
  return normalizeLayout({ ...d, panes, focus: target, closed: d.closed.filter((x) => x !== v) })
}

/** Make a pane active, and one of its views. */
export function activatePane(d: Layout, pane: number, v?: View): Layout {
  const panes = d.panes.map((g, i) => (i === pane && v && g.tabs.includes(v) ? { ...g, active: v } : g))
  return normalizeLayout({ ...d, panes, focus: pane })
}

/** Can this view be closed? Never the last: one tab always remains. */
export const closable = (d: Layout, v: View): boolean => openViews(d).length > 1 && paneOf(d, v) >= 0

/**
 * Close a view: it leaves its pane and goes on the stack. Nothing is
 * deleted. The neighboring tab takes its place (the right one, else the
 * left one); an emptied pane disappears, and the other takes the full width.
 */
export function closeView(d: Layout, v: View): Layout {
  if (!closable(d, v)) return d
  const paneIndex = paneOf(d, v)
  const panes = d.panes.map((g, i) => {
    if (i !== paneIndex) return g
    const k = g.tabs.indexOf(v)
    const tabs = g.tabs.filter((x) => x !== v)
    const active = g.active === v ? (tabs[k] ?? tabs[k - 1] ?? '') : g.active
    return { tabs, active }
  })
  const emptied = panes[paneIndex].tabs.length === 0
  return normalizeLayout({
    ...d,
    panes,
    focus: emptied ? 0 : paneIndex,
    closed: [...d.closed.filter((x) => x !== v), v],
  })
}

/** What "close others", "to the right" or "to the left" of a tab would close, in its pane. */
export type Neighbors = 'others' | 'right' | 'left'

export function neighbors(d: Layout, v: View, which: Neighbors): View[] {
  const g = d.panes[paneOf(d, v)]
  if (!g) return []
  const k = g.tabs.indexOf(v)
  if (which === 'right') return g.tabs.slice(k + 1)
  if (which === 'left') return g.tabs.slice(0, k)
  return g.tabs.filter((x) => x !== v)
}

/**
 * A tab's right-click menu: close the other tabs in its pane, or those to its
 * right, or to its left. The tab stays, and comes to the front; the closed
 * views go on the stack, in tab bar order.
 */
export function closeNeighbors(d: Layout, v: View, which: Neighbors): Layout {
  const l = neighbors(d, v, which)
  if (l.length === 0) return d
  const paneIndex = paneOf(d, v)
  const panes = d.panes.map((g, i) =>
    i === paneIndex ? { tabs: g.tabs.filter((x) => !l.includes(x)), active: v } : g,
  )
  return normalizeLayout({
    ...d,
    panes,
    focus: paneIndex,
    closed: [...d.closed.filter((x) => !l.includes(x)), ...l],
  })
}

/** Move a view to the other pane, after its tabs. Nothing without a split. */
export function moveToOtherPane(d: Layout, v: View): Layout {
  const from = paneOf(d, v)
  if (d.panes.length < 2 || from < 0) return d
  const to = 1 - from
  return moveView(d, v, to, d.panes[to].tabs.length)
}

/** ⌘⇧T: reopen the last closed view that isn't already open again. */
export function reopenView(d: Layout, exists: (v: View) => boolean = () => true): Layout {
  const stack = d.closed.filter((v) => paneOf(d, v) < 0 && exists(v))
  const v = stack.at(-1)
  if (!v) return d
  return openView({ ...d, closed: d.closed.filter((x) => x !== v) }, v)
}

/**
 * Drag a tab: to a position in a pane (its own or the other). The pane it
 * leaves disappears if it empties.
 */
export function moveView(d: Layout, v: View, pane: number, index: number): Layout {
  const from = paneOf(d, v)
  if (from < 0 || pane < 0 || pane >= d.panes.length) return d
  const without = d.panes.map((g) => ({ ...g, tabs: g.tabs.filter((x) => x !== v) }))
  // The index is read in the list WITHOUT the view: dragging right within its
  // own pane shifts what follows by one.
  const target = without[pane]
  const i = Math.max(0, Math.min(index, target.tabs.length))
  without[pane] = { tabs: [...target.tabs.slice(0, i), v, ...target.tabs.slice(i)], active: v }
  if (from !== pane && d.panes[from].active === v) {
    const k = d.panes[from].tabs.indexOf(v)
    const rest = without[from].tabs
    without[from] = { ...without[from], active: rest[k] ?? rest[k - 1] ?? '' }
  }
  const emptied = without[from].tabs.length === 0
  const focus = emptied && from < pane ? pane - 1 : pane
  return normalizeLayout({ ...d, panes: without, focus })
}

/**
 * Put a view at a precise position — a tab or a toolbar icon dropped on a
 * tab bar. A closed view opens along the way.
 */
export function placeView(d: Layout, v: View, pane: number, index: number): Layout {
  if (pane < 0 || pane >= d.panes.length) return d
  const opened = paneOf(d, v) >= 0 ? d : openView(d, v, pane)
  return moveView(opened, v, pane, index)
}

/**
 * Split: put a view in the left or right pane. With a single pane, the view
 * goes to a new pane on that side — as long as another view stays behind;
 * a closed view opens along the way.
 */
export function splitView(d: Layout, given: View, where: 'left' | 'right' | 'top' | 'bottom'): Layout {
  // Above and below are the same two panes as left and right, stacked: the first is the top one.
  const axis: Layout['axis'] = where === 'top' || where === 'bottom' ? 'vertical' : 'horizontal'
  const side = where === 'top' ? 'left' : where === 'bottom' ? 'right' : where
  const split = splitSide(d, given, side)
  // Nothing to split (a lone tab): the layout stays as it was, the very same.
  if (split === d) return d
  return split.panes.length === 2 && axis === 'vertical' ? { ...split, axis } : (({ axis: _, ...rest }) => rest)(split)
}

function splitSide(d: Layout, v: View, side: 'left' | 'right'): Layout {
  const from = paneOf(d, v)
  if (d.panes.length === 2) {
    const target = side === 'left' ? 0 : 1
    if (from < 0) return openView(d, v, target)
    return from === target ? activatePane(d, target, v) : moveView(d, v, target, d.panes[target].tabs.length)
  }
  const only = d.panes[0]
  // Only one view in all, already open: nothing to put on the other side.
  if (from >= 0 && only.tabs.length < 2) return d
  const rest = only.tabs.filter((x) => x !== v)
  const k = only.tabs.indexOf(v)
  const remaining: Pane = {
    tabs: rest,
    active: only.active === v ? (rest[k] ?? rest[k - 1] ?? rest[0]) : only.active,
  }
  const newPane: Pane = { tabs: [v], active: v }
  return normalizeLayout({
    ...d,
    panes: side === 'left' ? [newPane, remaining] : [remaining, newPane],
    focus: side === 'left' ? 0 : 1,
    closed: d.closed.filter((x) => x !== v),
  })
}

/**
 * ⌘\: split the active view to the right, or, if already split, bring
 * everything back into one pane (left first, then right, with the focused
 * pane's active view in front).
 */
export function toggleSplit(d: Layout): Layout {
  if (d.panes.length === 1) return splitView(d, d.panes[0].active, 'right')
  const activeView = active(d)
  return normalizeLayout({
    ...d,
    panes: [{ tabs: openViews(d), active: activeView }],
    focus: 0,
  })
}

/** What is kept of the panes' width. */
export const resizePanes = (d: Layout, size: number): Layout => normalizeLayout({ ...d, size })

/**
 * A view appears on its own — a preview the session just set, or the demo
 * when it starts: it opens once, without coming to the front. Once
 * closed, it doesn't come back by itself.
 */
export function autoOpen(d: Layout, v: View, toFront = false): Layout {
  if (d.known.includes(v)) return d
  const withKnown = { ...d, known: [...d.known, v] }
  if (paneOf(d, v) >= 0) return toFront ? openView(withKnown, v) : withKnown
  if (toFront) return openView(withKnown, v)
  const target = d.focus
  const panes = withKnown.panes.map((g, i) => (i === target ? { ...g, tabs: [...g.tabs, v] } : g))
  return normalizeLayout({ ...withKnown, panes })
}

/** Remove views that no longer exist (a deleted preview). The ticket always stays. */
export function pruneViews(d: Layout, exists: (v: View) => boolean): Layout {
  const keep = (v: View): boolean => v === 'ticket' || exists(v)
  return normalizeLayout({
    ...d,
    panes: d.panes.map((g) => ({ ...g, tabs: g.tabs.filter(keep) })),
    closed: d.closed.filter(keep),
  })
}

/** Views that no longer exist: the old workflows' journal, the repo's files (the Modifs tab has the changed ones). */
const GONE_VIEWS = new Set(['journal', 'files'])

/** Read back a saved layout; anything unreadable returns the initial layout. */
export function readLayout(raw: string | null | undefined): Layout {
  if (!raw) return initialLayout()
  try {
    const o = JSON.parse(raw) as Partial<Layout>
    const stringList = (l: unknown): View[] =>
      Array.isArray(l)
        ? l.filter((x): x is string => typeof x === 'string' && x !== '' && !GONE_VIEWS.has(x))
        : []
    const panes = Array.isArray(o.panes)
      ? o.panes.map((g) => ({
          tabs: stringList(g?.tabs),
          active: typeof g?.active === 'string' ? g.active : '',
        }))
      : []
    if (panes.every((g) => g.tabs.length === 0)) return initialLayout()
    return normalizeLayout({
      panes,
      focus: typeof o.focus === 'number' ? o.focus : 0,
      size: typeof o.size === 'number' ? o.size : 50,
      ...(o.axis === 'vertical' ? { axis: 'vertical' as const } : {}),
      closed: stringList(o.closed),
      known: stringList(o.known),
    })
  } catch {
    return initialLayout()
  }
}
