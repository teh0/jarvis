import { useEffect, useRef, useState } from 'react'

/**
 * The desktop's windowing (langage.md, « Les fenêtres »; Theo, 2026-10-23: « il faut vraiment penser tout de suite le
 * système de fenêtrage de notre faux OS »; 2026-10-25: « la gestion des fenêtres dans un OS, c'est la base »). This
 * file is the foundation: every rule is written here, as a named state or a pure function, and tested
 * (windows.test.ts). The windows draw themselves from it (window.tsx, Desktop.tsx).
 *
 * The rules:
 * 1. Windows live in the work area — under the strip the Mac's buttons sit in, above the taskbar — never under
 *    either, never off screen: a normal place is clamped there (`clampPlace`), a snap is cut out of it (`frameOf`).
 * 2. A window is normal (its own place) or snapped: the whole work area (`max`), a half, a quarter. Snapped, it keeps
 *    its own place to go back to; dragging it lets it go there, under the pointer (`releasedPlace`); resizing it
 *    lets it go too.
 * 3. Dragging decides the snap by where the pointer is, not the window: within `SNAP` px of a side, that half; of
 *    the top, the whole; of a side and the top or the bottom, that quarter (`snapFor`). The bottom edge alone — the
 *    taskbar — snaps nothing.
 * 4. Every open window, its place and its snap come back at the next launch, not its minimised state. A closed
 *    window keeps its place and its snap in a book (`rememberPlace`), and reopens there (`recallPlace`); a window
 *    opened for the first time takes the place it is offered.
 * 5. The keyboard cycles the stack (`cycled`): the next window comes to the front, the front one goes to the back.
 */

export type WindowPlace = { x: number; y: number; w: number; h: number }
/** A snap, named so it is remembered as such: the whole work area, a half, or a quarter. */
export type Snap = 'max' | 'left' | 'right' | 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'
export const SNAPS: Snap[] = ['max', 'left', 'right', 'top-left', 'top-right', 'bottom-left', 'bottom-right']
export type Mode = 'normal' | Snap
/** `desk`: the desktop it lives on, from 1 — several desktops, as macOS's Spaces (langage.md, « Les fenêtres »). */
export type Win = { id: string; place: WindowPlace; mode: Mode; z: number; minimised: boolean; desk: number }
/** The work area's size: the desktop between the top strip and the taskbar. Places are counted from its corner. */
export type Area = { w: number; h: number }
/** The pointer, counted from the work area's corner: beyond its edges while a drag goes on. */
export type Pointer = { x: number; y: number }

/** The strip under the Mac's buttons: the app window's drag zone, nothing clickable goes there. */
export const TOP = 36
/** The taskbar's height (44 px since 2026-10-26: tabs of 34 px with their 16 px icons, and air around them). */
export const BAR = 44
/** A title bar's height: what the pointer holds when a snapped window is let go. */
export const TITLE = 32
export const MIN_W = 280
export const MIN_H = 220
/** How close to an edge of the work area (px) the pointer is when the window it drags snaps to it. */
export const SNAP = 24

/** Where a window is drawn in the work area: its snap cut out of the area, or its own place kept inside it. */
export function frameOf(w: Pick<Win, 'mode' | 'place'>, a: Area): WindowPlace {
  const half = Math.round(a.w / 2)
  const top = Math.round(a.h / 2)
  switch (w.mode) {
    case 'max':
      return { x: 0, y: 0, w: a.w, h: a.h }
    case 'left':
      return { x: 0, y: 0, w: half, h: a.h }
    case 'right':
      return { x: half, y: 0, w: a.w - half, h: a.h }
    case 'top-left':
      return { x: 0, y: 0, w: half, h: top }
    case 'top-right':
      return { x: half, y: 0, w: a.w - half, h: top }
    case 'bottom-left':
      return { x: 0, y: top, w: half, h: a.h - top }
    case 'bottom-right':
      return { x: half, y: top, w: a.w - half, h: a.h - top }
    default:
      return clampPlace(w.place, a)
  }
}

/**
 * A normal place kept in the work area: at least the minimum size, at most the area's, whole inside it — its title bar
 * always reachable. An area not measured yet (0) changes nothing.
 */
export function clampPlace(p: WindowPlace, a: Area): WindowPlace {
  if (!a.w || !a.h) return p
  const w = Math.min(Math.max(MIN_W, p.w), a.w)
  const h = Math.min(Math.max(MIN_H, p.h), a.h)
  const x = Math.min(Math.max(p.x, 0), a.w - w)
  const y = Math.min(Math.max(p.y, 0), a.h - h)
  return { x, y, w, h }
}

/**
 * The snap a dragged window takes if let go with the pointer here, or none. The zones are `SNAP` px wide along the
 * left, right and top edges of the work area; where a side meets the top or the bottom, the quarter. The bottom edge
 * alone is the taskbar's: nothing snaps there, the bar is never covered.
 */
export function snapFor(p: Pointer, a: Area): Snap | null {
  if (!a.w || !a.h) return null
  const left = p.x <= SNAP
  const right = p.x >= a.w - SNAP
  const top = p.y <= SNAP
  const bottom = p.y >= a.h - SNAP
  if (top && left) return 'top-left'
  if (top && right) return 'top-right'
  if (bottom && left) return 'bottom-left'
  if (bottom && right) return 'bottom-right'
  if (top) return 'max'
  if (left) return 'left'
  if (right) return 'right'
  return null
}

/**
 * Where a snapped window goes when a drag takes it away: back to its own size, the middle of its title bar under the
 * pointer, kept in the work area.
 */
export function releasedPlace(place: WindowPlace, p: Pointer, a: Area): WindowPlace {
  return clampPlace({ ...place, x: Math.round(p.x - place.w / 2), y: Math.round(p.y - TITLE / 2) }, a)
}

/**
 * The stack after one turn of the keyboard (⌘`): `order` is front first; the next window comes to the front and the
 * front one goes to the back, so pressing again goes round every window. Backwards (⇧⌘`), the back one comes up.
 */
export function cycled<T>(order: T[], backwards = false): T[] {
  if (order.length < 2) return order
  return backwards ? [order[order.length - 1], ...order.slice(0, -1)] : [...order.slice(1), order[0]]
}

/** What a window keeps once closed, to come back there: its own place and its snap. */
export type Remembered = { place: WindowPlace; mode: Mode }
/** The places of the windows that were closed, by window id, the oldest first. */
export type PlaceBook = Record<string, Remembered>
/** How many closed windows' places are kept: beyond, the oldest go. */
export const BOOK_SIZE = 200

const isPlace = (p: unknown): p is WindowPlace => !!p && typeof p === 'object' && ['x', 'y', 'w', 'h'].every((k) => Number.isFinite((p as Record<string, unknown>)[k]))
const isMode = (m: unknown): m is Mode => m === 'normal' || (SNAPS as string[]).includes(m as string)

/** The book with this window's place and snap written in, as its newest entry; the oldest go beyond `BOOK_SIZE`. */
export function rememberPlace(book: PlaceBook, id: string, w: Pick<Win, 'place' | 'mode'>): PlaceBook {
  const { [id]: _, ...rest } = book
  const next: PlaceBook = { ...rest, [id]: { place: w.place, mode: w.mode } }
  const keys = Object.keys(next)
  for (const k of keys.slice(0, Math.max(0, keys.length - BOOK_SIZE))) delete next[k]
  return next
}

/**
 * Where a window opens: where it was left if the book knows it, its snap included, its place kept in the current
 * work area; otherwise the place it is offered, kept there too, at rest.
 */
export function recallPlace(book: PlaceBook, id: string, offered: WindowPlace, a: Area): Remembered {
  const r = book[id] as Partial<Remembered> | undefined
  if (!r || !isPlace(r.place)) return { place: clampPlace(offered, a), mode: 'normal' }
  return { place: clampPlace(r.place, a), mode: isMode(r.mode) ? r.mode : 'normal' }
}

const KEY = 'jarvis.bureau.windows'
const PLACES = 'jarvis.bureau.places'
const SEP = '::'

function load(): Win[] {
  try {
    const l = JSON.parse(localStorage.getItem(KEY) ?? '[]') as Win[]
    return Array.isArray(l)
      ? l
          .filter((w) => w && typeof w.id === 'string' && w.place)
          .map((w) => (w.id.includes(':') && !w.id.startsWith('/') ? w : { ...w, id: `p:${w.id}` }))
          // A project's tool remembered as a window of its own (before the project window held them): gone.
          .filter((w) => !(w.id.startsWith('a:') && PROJECT_TOOLS.some((tool) => w.id.startsWith(`a:${tool}${SEP}`) && w.id.length > `a:${tool}${SEP}`.length)))
          // Rule 4: a window comes back on screen, not reduced.
          .map((w) => ({ ...w, minimised: false, mode: isMode(w.mode) ? w.mode : 'normal' }))
      : []
  } catch {
    return []
  }
}

function loadBook(): PlaceBook {
  try {
    const b = JSON.parse(localStorage.getItem(PLACES) ?? '{}') as PlaceBook
    return b && typeof b === 'object' && !Array.isArray(b) ? b : {}
  } catch {
    return {}
  }
}

const DESKS = 'jarvis.bureau.desks'
/** How many desktops at most: four, as the pager shows them. */
export const MAX_DESKS = 4

function loadDesks(): { count: number; current: number } {
  try {
    const d = JSON.parse(localStorage.getItem(DESKS) ?? '{}') as { count?: number; current?: number }
    const count = Math.min(MAX_DESKS, Math.max(1, d.count ?? 1))
    return { count, current: Math.min(count, Math.max(1, d.current ?? 1)) }
  } catch {
    return { count: 1, current: 1 }
  }
}

/**
 * The open windows and the desktops, remembered across restarts. Each window lives on one desktop; the one on top
 * of the current desktop is the active one, and the taskbar shows the current desktop's.
 */
export function useWindows(): {
  /** every window, every desktop */
  all: Win[]
  /** the current desktop's */
  wins: Win[]
  active: string | null
  desk: number
  desks: number
  goTo: (desk: number) => void
  addDesk: () => void
  /** send a window to another desktop */
  moveTo: (id: string, desk: number) => void
  /** open a window where it is offered — or where it was left, if it is remembered (rule 4), kept in the work area */
  open: (id: string, offered: WindowPlace, area: Area) => void
  patch: (id: string, p: Partial<Win>) => void
  raise: (id: string) => void
  close: (id: string) => void
  /** one turn of the stack of the desktop's windows on screen (rule 5): the id now at the front, null when none */
  cycle: (backwards?: boolean) => string | null
  /** a window that becomes another thing (a new mission once its session exists): same place, new identity */
  rename: (from: string, to: string) => void
  /** « Afficher le bureau »: every window of the desktop reduced, or brought back as they were */
  toggleDesktop: () => void
} {
  const [all, setAll] = useState<Win[]>(() => load().map((w) => ({ ...w, desk: w.desk ?? 1 })))
  const [{ count, current }, setDesks] = useState(loadDesks)
  // The windows « Afficher le bureau » reduced, to bring back exactly them.
  const [hidden, setHidden] = useState<string[]>([])
  // The book of places (rule 4): every open window writes its place and its snap in, so a closed one reopens there.
  const book = useRef<PlaceBook | null>(null)
  if (book.current === null) book.current = loadBook()
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(all))
      localStorage.setItem(DESKS, JSON.stringify({ count, current }))
      book.current = all.reduce((b, w) => rememberPlace(b, w.id, w), book.current ?? {})
      localStorage.setItem(PLACES, JSON.stringify(book.current))
    } catch {
      /* private window: not remembered */
    }
  }, [all, count, current])
  const wins = all.filter((w) => w.desk === current)
  const top = Math.max(10, ...all.map((w) => w.z))
  const active = wins.filter((w) => !w.minimised).sort((a, b) => b.z - a.z)[0]?.id ?? null
  const patch = (id: string, p: Partial<Win>): void => setAll((l) => l.map((w) => (w.id === id ? { ...w, ...p } : w)))
  const raise = (id: string): void =>
    setAll((l) => {
      const w = l.find((x) => x.id === id)
      // Raising a window of another desktop goes there.
      if (w && w.desk !== current) setDesks((d) => ({ ...d, current: w.desk }))
      return l.map((x) => (x.id === id ? { ...x, minimised: false, z: Math.max(10, ...l.map((y) => y.z)) + 1 } : x))
    })
  return {
    all,
    wins,
    active,
    desk: current,
    desks: count,
    goTo: (d) => setDesks((x) => ({ ...x, current: Math.min(x.count, Math.max(1, d)) })),
    addDesk: () => setDesks((x) => (x.count >= MAX_DESKS ? x : { count: x.count + 1, current: x.count + 1 })),
    moveTo: (id, d) => setAll((l) => l.map((w) => (w.id === id ? { ...w, desk: d, z: Math.max(10, ...l.map((y) => y.z)) + 1 } : w))),
    // One window per thing: opening it again brings it back to the front, on its own desktop.
    open: (id, offered, area) =>
      setAll((l) => {
        const here = l.find((w) => w.id === id)
        if (here) {
          if (here.desk !== current) setDesks((d) => ({ ...d, current: here.desk }))
          return l.map((w) => (w.id === id ? { ...w, minimised: false, z: top + 1 } : w))
        }
        const { place, mode } = recallPlace(book.current ?? {}, id, offered, area)
        return [...l, { id, place, mode, z: top + 1, minimised: false, desk: current }]
      }),
    patch,
    raise,
    close: (id) => setAll((l) => l.filter((w) => w.id !== id)),
    rename: (from, to) => setAll((l) => (l.some((w) => w.id === to) ? l.filter((w) => w.id !== from) : l.map((w) => (w.id === from ? { ...w, id: to } : w)))),
    cycle: (backwards = false) => {
      const next = cycled(
        wins.filter((w) => !w.minimised).sort((a, b) => b.z - a.z),
        backwards,
      )
      if (!next.length) return null
      // The whole stack is numbered again, from the front: its order is the rule, not one window's z.
      setAll((l) =>
        l.map((w) => {
          const i = next.findIndex((x) => x.id === w.id)
          return i < 0 ? w : { ...w, z: top + next.length - i }
        }),
      )
      return next[0]?.id ?? null
    },
    toggleDesktop: () => {
      const shown = wins.filter((w) => !w.minimised).map((w) => w.id)
      if (shown.length) {
        setHidden(shown)
        setAll((l) => l.map((w) => (shown.includes(w.id) ? { ...w, minimised: true } : w)))
      } else {
        setAll((l) => l.map((w) => (hidden.includes(w.id) ? { ...w, minimised: false } : w)))
        setHidden([])
      }
    },
  }
}

/** What a window holds, from its id: a project's window, a mission's conversation, or a mission being started. */
/** A screen of Jarvis opened as an application window: its settings, its design system, one of a project's pages. */
export type AppId = 'settings' | 'system' | 'tasks' | 'foundation' | 'memory' | 'figma' | 'secrets' | 'mcp' | 'device' | 'setup' | 'revise' | 'trash' | 'consumption'
/**
 * A project's tools, the entries of its window's column after « Missions » (ProjectWindow.tsx): each one was an
 * application window of its own; asked for by its AppId, it now opens the project's window on that entry.
 */
export type ProjectTool = 'foundation' | 'memory' | 'figma' | 'secrets' | 'mcp'
export const PROJECT_TOOLS: ProjectTool[] = ['foundation', 'memory', 'figma', 'secrets', 'mcp']
export const isProjectTool = (app: string): app is ProjectTool => (PROJECT_TOOLS as string[]).includes(app)
/** Where a project's window is open: its missions, or one of its tools. */
export type ProjectEntry = 'overview' | 'missions' | 'discussions' | ProjectTool
export type Content =
  | { kind: 'project'; project: string }
  | { kind: 'mission'; project: string; session: string }
  | { kind: 'new'; project: string; n: number }
  | { kind: 'app'; app: AppId; project: string }
  /** a web page, a project's (its dev server, a link a session gave) or none's */
  | { kind: 'page'; project: string; n: number }
  /** a mission's ticket, its property sheet */
  | { kind: 'ticket'; project: string; session: string; ticket: string }

export const projectWindow = (project: string): string => `p:${project}`
export const missionWindow = (project: string, session: string): string => `m:${project}${SEP}${session}`
export const newWindow = (project: string, n: number): string => `n:${project}${SEP}${n}`
export const appWindow = (app: AppId, project = ''): string => `a:${app}${SEP}${project}`
export const pageWindow = (project: string, n: number): string => `w:${project}${SEP}${n}`
export const ticketWindow = (project: string, session: string, ticket: string): string => `t:${project}${SEP}${session}~${ticket}`

export function contentOf(id: string): Content | null {
  const kind = id.slice(0, 2)
  const rest = id.slice(2)
  if (kind === 'p:') return { kind: 'project', project: rest }
  const at = rest.lastIndexOf(SEP)
  if (at < 0) return null
  const project = rest.slice(0, at)
  const tail = rest.slice(at + SEP.length)
  if (kind === 'm:') return { kind: 'mission', project, session: tail }
  if (kind === 'n:') return { kind: 'new', project, n: Number(tail) || 0 }
  if (kind === 'a:') return { kind: 'app', app: project as AppId, project: tail }
  if (kind === 'w:') return { kind: 'page', project, n: Number(tail) || 0 }
  if (kind === 't:') {
    const [session, ticket] = tail.split('~')
    return { kind: 'ticket', project, session: session ?? '', ticket: ticket ?? '' }
  }
  return null
}

/**
 * The desktop, while it is on screen: a page or a device a session shows, a link clicked in a conversation, opens in
 * a window of it — the tool area beside a screen isn't drawn there.
 */
export const desktopSurface: {
  current: null | {
    openUrl: (url: string, project?: string) => void
    showDevice: (url: string, project?: string) => void
    /** a mission's ticket, in a window of its own */
    openTicket: (project: string, session: string, ticket: string, label: string) => void
    openProject: (project: string) => void
    openMission: (project: string, session: string) => void
    startMission: (project: string) => void
    openApp: (app: AppId, project?: string) => void
    /** a subagent's thread, in the right panel (GLOSSARY.md, « Fil ») */
    openAgent?: (a: { chatKey: string; project: string; cwd: string; callId: string; type?: string; task?: string; at?: string }) => void
  }
} = { current: null }
