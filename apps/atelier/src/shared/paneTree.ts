/**
 * A screen's tabs laid out as a tree of panes, as an IDE does (Theo, 2026-10-22: « on ne peut pas bien séparer
 * en 4 blocs, une grille 2 × 2 »): each pane holds tabs, any pane splits again to its right or below, a pane left
 * empty closes and its neighbour takes its room. The mission's centre (MissionDashboard.tsx).
 *
 * Everything is decided here, without React: the screen calls these functions and stores the result. They
 * never mutate their input and always return a valid tree — at least one pane, no empty pane, no tab twice.
 */

export type View = string
export type Pane = { id: string; tabs: View[]; active: View }
export type Split = { axis: 'horizontal' | 'vertical'; a: Node; b: Node; /** a's share, in percent */ size: number }
export type Node = { pane: Pane } | { split: Split }
export type Side = 'left' | 'right' | 'top' | 'bottom'

let made = 0
const newId = (): string => `p${Date.now().toString(36)}${(made++).toString(36)}`

/** One pane holding these tabs. */
export const single = (tabs: View[], active = tabs[0] ?? ''): Node => ({ pane: { id: newId(), tabs, active } })

/** Every pane, in reading order (left before right, top before bottom). */
export function panes(n: Node): Pane[] {
  return 'pane' in n ? [n.pane] : [...panes(n.split.a), ...panes(n.split.b)]
}

/** Every open tab. */
export const openTabs = (n: Node): View[] => panes(n).flatMap((p) => p.tabs)

/** The pane showing a tab, if any. */
export const paneOf = (n: Node, v: View): Pane | undefined => panes(n).find((p) => p.tabs.includes(v))

/** The same tree with one pane replaced (or removed, given null); empty panes and lone splits fold away. */
function mapPane(n: Node, id: string, f: (p: Pane) => Node | null): Node | null {
  if ('pane' in n) return n.pane.id === id ? f(n.pane) : n
  const a = mapPane(n.split.a, id, f)
  const b = mapPane(n.split.b, id, f)
  if (!a && !b) return null
  if (!a) return b
  if (!b) return a
  return { split: { ...n.split, a, b } }
}

/** Puts things right: no empty pane (its neighbour takes its room), an active tab really there. */
function tidy(n: Node | null, fallback: View[]): Node {
  const clean = (x: Node): Node | null => {
    if ('pane' in x) {
      if (x.pane.tabs.length === 0) return null
      return x.pane.tabs.includes(x.pane.active) ? x : { pane: { ...x.pane, active: x.pane.tabs[0] } }
    }
    const a = clean(x.split.a)
    const b = clean(x.split.b)
    if (!a) return b
    if (!b) return a
    return { split: { ...x.split, a, b } }
  }
  return (n && clean(n)) ?? single(fallback)
}

/** A tab taken out of wherever it is. */
function without(n: Node, v: View): Node | null {
  const p = paneOf(n, v)
  if (!p) return n
  const tabs = p.tabs.filter((x) => x !== v)
  const k = p.tabs.indexOf(v)
  return mapPane(n, p.id, () => (tabs.length ? { pane: { ...p, tabs, active: p.active === v ? (tabs[k] ?? tabs[k - 1] ?? tabs[0]) : p.active } } : null))
}

/** A tab brought to the front: where it is, else opened in the given pane (the first one by default). */
export function open(n: Node, v: View, paneId?: string): Node {
  const there = paneOf(n, v)
  if (there) return activate(n, there.id, v)
  const target = paneId ?? panes(n)[0].id
  return tidy(mapPane(n, target, (p) => ({ pane: { ...p, tabs: [...p.tabs, v], active: v } })), [v])
}

/** A pane's tab to the front. */
export function activate(n: Node, paneId: string, v?: View): Node {
  return tidy(mapPane(n, paneId, (p) => ({ pane: { ...p, active: v && p.tabs.includes(v) ? v : p.active } })), openTabs(n))
}

/** A tab closed: its pane, left empty, folds away. */
export function close(n: Node, v: View): Node {
  return tidy(without(n, v), openTabs(n).filter((x) => x !== v).slice(0, 1))
}

/** A tab moved into a pane, at a place in its bar. */
export function place(n: Node, v: View, paneId: string, index: number): Node {
  const target = panes(n).find((p) => p.id === paneId)
  if (!target) return n
  const from = paneOf(n, v)
  if (from?.id === paneId) {
    const rest = target.tabs.filter((x) => x !== v)
    rest.splice(Math.min(index, rest.length), 0, v)
    return tidy(mapPane(n, paneId, (p) => ({ pane: { ...p, tabs: rest, active: v } })), openTabs(n))
  }
  const added = mapPane(n, paneId, (p) => {
    const tabs = [...p.tabs]
    tabs.splice(Math.min(index, tabs.length), 0, v)
    return { pane: { ...p, tabs, active: v } }
  })
  return tidy(added && from ? (() => {
    // Out of its old pane, by that pane's id: the target keeps its copy.
    const old = panes(added).find((p) => p.id === from.id)!
    const tabs = old.tabs.filter((x) => x !== v)
    return mapPane(added, from.id, () => (tabs.length ? { pane: { ...old, tabs, active: old.active === v ? tabs[0] : old.active } } : null))
  })() : added, openTabs(n))
}

/**
 * A tab dropped on a pane's edge: that pane splits, the tab alone on that side. Nothing to split when it is the
 * pane's only tab.
 */
export function split(n: Node, v: View, paneId: string, side: Side): Node {
  const target = panes(n).find((p) => p.id === paneId)
  if (!target) return n
  if (target.tabs.length === 1 && target.tabs[0] === v) return n
  const from = paneOf(n, v)
  // Out of where it is first (the target itself, or another pane, which may fold away).
  const rest = from ? without(n, v) : n
  if (!rest) return n
  const fresh: Node = { pane: { id: newId(), tabs: [v], active: v } }
  const axis: Split['axis'] = side === 'left' || side === 'right' ? 'horizontal' : 'vertical'
  const first = side === 'left' || side === 'top'
  const done = mapPane(rest, paneId, (p) => ({ split: { axis, a: first ? fresh : { pane: p }, b: first ? { pane: p } : fresh, size: 50 } }))
  return tidy(done, openTabs(n))
}

/** Everything back in one pane, the given tab in front. */
export function join(n: Node, front?: View): Node {
  const tabs = openTabs(n)
  return single(tabs, front && tabs.includes(front) ? front : tabs[0])
}

/** A split's share changed by hand, found by the first pane on its side `a`. */
export function resize(n: Node, firstPaneOfA: string, size: number): Node {
  if ('pane' in n) return n
  const a = panes(n.split.a)[0]?.id
  if (a === firstPaneOfA) return { split: { ...n.split, size } }
  return { split: { ...n.split, a: resize(n.split.a, firstPaneOfA, size), b: resize(n.split.b, firstPaneOfA, size) } }
}

/**
 * Read back a saved tree, keeping only known views; anything unreadable gives the fallback. An `optional` view (one
 * you open when you want it) stays where it was saved, and isn't added back once closed.
 */
export function readTree(raw: string | null | undefined, known: View[], fallback: () => Node, optional: View[] = []): Node {
  if (!raw) return fallback()
  try {
    const keep = (x: unknown): Node | null => {
      const o = x as { pane?: Pane; split?: Split }
      if (o?.pane && Array.isArray(o.pane.tabs)) {
        const tabs = [...new Set(o.pane.tabs.filter((v) => typeof v === 'string' && known.includes(v)))]
        return tabs.length ? { pane: { id: typeof o.pane.id === 'string' ? o.pane.id : newId(), tabs, active: o.pane.active } } : null
      }
      if (o?.split) {
        const a = keep(o.split.a)
        const b = keep(o.split.b)
        if (!a) return b
        if (!b) return a
        return { split: { axis: o.split.axis === 'vertical' ? 'vertical' : 'horizontal', a, b, size: Number.isFinite(o.split.size) ? Math.min(85, Math.max(15, o.split.size)) : 50 } }
      }
      return null
    }
    let tree = tidy(keep(JSON.parse(raw)), known.slice(0, 1))
    // A view the saved tree lacks (one added since) joins its first pane.
    for (const v of known) if (!optional.includes(v) && !paneOf(tree, v)) tree = open(tree, v, panes(tree)[0].id)
    return tree
  } catch {
    return fallback()
  }
}
