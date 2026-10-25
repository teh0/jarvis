import { useEffect, useState } from 'react'

/**
 * The desktop's windowing (langage.md, « Les fenêtres »; Theo, 2026-10-23: « il faut vraiment penser tout de suite le
 * système de fenêtrage de notre faux OS »): windows live in the work area — under the strip the Mac's buttons sit in,
 * above the taskbar, never under either nor off screen. A window is normal (its own place), maximised to the work area,
 * or snapped to its left or right half; it keeps its normal place to go back to. Every open window, its place and its
 * mode are remembered.
 */

export type WindowPlace = { x: number; y: number; w: number; h: number }
/** Its own place, the whole work area, a half, or a quarter (Windows 10's corner snap). */
export type Mode = 'normal' | 'max' | 'left' | 'right' | 'tl' | 'tr' | 'bl' | 'br'
/** `desk`: the desktop it lives on, from 1 — several desktops, as macOS's Spaces (langage.md, « Les fenêtres »). */
export type Win = { id: string; place: WindowPlace; mode: Mode; z: number; minimised: boolean; desk: number }
/** The work area's size: the desktop between the top strip and the taskbar. Places are counted from its corner. */
export type Area = { w: number; h: number }

/** The strip under the Mac's buttons: the app window's drag zone, nothing clickable goes there. */
export const TOP = 36
/** The taskbar's height: Windows 10's. */
export const BAR = 40
export const MIN_W = 280
export const MIN_H = 220
/** How close to an edge the pointer snaps a window to it. */
const SNAP = 10

/** Where a window is drawn in the work area, from its mode. */
export function frameOf(w: Pick<Win, 'mode' | 'place'>, a: Area): WindowPlace {
  const hw = Math.round(a.w / 2)
  const hh = Math.round(a.h / 2)
  switch (w.mode) {
    case 'max':
      return { x: 0, y: 0, w: a.w, h: a.h }
    case 'left':
      return { x: 0, y: 0, w: hw, h: a.h }
    case 'right':
      return { x: hw, y: 0, w: a.w - hw, h: a.h }
    case 'tl':
      return { x: 0, y: 0, w: hw, h: hh }
    case 'tr':
      return { x: hw, y: 0, w: a.w - hw, h: hh }
    case 'bl':
      return { x: 0, y: hh, w: hw, h: a.h - hh }
    case 'br':
      return { x: hw, y: hh, w: a.w - hw, h: a.h - hh }
    default:
      return clamp(w.place, a)
  }
}

/**
 * Where ⌘ and an arrow take a window, as Windows 10's Win+arrows: from its own place, up maximises, a side takes its
 * half, down minimises (`min`); from a half, up or down takes the quarter on that side, the other side gives its place
 * back; from a quarter, the arrows walk the corners and come back to the half; from the whole area, down gives its
 * place back. Null when the key means nothing here.
 */
export function keyMode(mode: Mode, key: 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight'): Mode | 'min' | null {
  const table: Record<Mode, Partial<Record<typeof key, Mode | 'min'>>> = {
    normal: { ArrowUp: 'max', ArrowDown: 'min', ArrowLeft: 'left', ArrowRight: 'right' },
    max: { ArrowDown: 'normal', ArrowLeft: 'left', ArrowRight: 'right' },
    left: { ArrowUp: 'tl', ArrowDown: 'bl', ArrowRight: 'normal' },
    right: { ArrowUp: 'tr', ArrowDown: 'br', ArrowLeft: 'normal' },
    tl: { ArrowDown: 'left', ArrowRight: 'tr', ArrowUp: 'max' },
    tr: { ArrowDown: 'right', ArrowLeft: 'tl', ArrowUp: 'max' },
    bl: { ArrowUp: 'left', ArrowRight: 'br', ArrowDown: 'min' },
    br: { ArrowUp: 'right', ArrowLeft: 'bl', ArrowDown: 'min' },
  }
  return table[mode][key] ?? null
}

/** A normal place kept in the work area: whole, its title bar always reachable. */
export function clamp(p: WindowPlace, a: Area): WindowPlace {
  if (!a.w || !a.h) return p
  const w = Math.min(Math.max(MIN_W, p.w), a.w)
  const h = Math.min(Math.max(MIN_H, p.h), a.h)
  const x = Math.min(Math.max(p.x, 0), a.w - w)
  const y = Math.min(Math.max(p.y, 0), a.h - h)
  return { x, y, w, h }
}

/**
 * The mode a window dropped at this pointer (in the work area) takes, as Windows 10: a corner, its quarter; the top,
 * the whole area; a side, its half.
 */
export function snapAt(px: number, py: number, a: Area): Mode | null {
  const left = px <= SNAP
  const right = px >= a.w - SNAP
  const top = py <= SNAP
  const bottom = py >= a.h - SNAP
  if (left && top) return 'tl'
  if (right && top) return 'tr'
  if (left && bottom) return 'bl'
  if (right && bottom) return 'br'
  if (top) return 'max'
  if (left) return 'left'
  if (right) return 'right'
  return null
}

const KEY = 'jarvis.bureau.windows'

function load(): Win[] {
  try {
    const l = JSON.parse(localStorage.getItem(KEY) ?? '[]') as Win[]
    return Array.isArray(l) ? l.filter((w) => w && typeof w.id === 'string' && w.place).map((w) => (w.id.includes(':') && !w.id.startsWith('/') ? w : { ...w, id: `p:${w.id}` })) : []
  } catch {
    return []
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
  open: (id: string, place: WindowPlace) => void
  patch: (id: string, p: Partial<Win>) => void
  raise: (id: string) => void
  close: (id: string) => void
  /** the window under the active one comes up */
  cycle: () => void
  /** a window that becomes another thing (a new mission once its session exists): same place, new identity */
  rename: (from: string, to: string) => void
  /** « Afficher le bureau »: every window of the desktop reduced, or brought back as they were */
  toggleDesktop: () => void
} {
  const [all, setAll] = useState<Win[]>(() => load().map((w) => ({ ...w, desk: w.desk ?? 1 })))
  const [{ count, current }, setDesks] = useState(loadDesks)
  // The windows « Afficher le bureau » reduced, to bring back exactly them.
  const [hidden, setHidden] = useState<string[]>([])
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(all))
      localStorage.setItem(DESKS, JSON.stringify({ count, current }))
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
    open: (id, place) =>
      setAll((l) => {
        const here = l.find((w) => w.id === id)
        if (here) {
          if (here.desk !== current) setDesks((d) => ({ ...d, current: here.desk }))
          return l.map((w) => (w.id === id ? { ...w, minimised: false, z: top + 1 } : w))
        }
        return [...l, { id, place, mode: 'normal', z: top + 1, minimised: false, desk: current }]
      }),
    patch,
    raise,
    close: (id) => setAll((l) => l.filter((w) => w.id !== id)),
    rename: (from, to) => setAll((l) => (l.some((w) => w.id === to) ? l.filter((w) => w.id !== from) : l.map((w) => (w.id === from ? { ...w, id: to } : w)))),
    cycle: () =>
      setAll((l) => {
        const order = l.filter((w) => w.desk === current).sort((a, b) => b.z - a.z)
        const next = order[1] ?? order[0]
        return next ? l.map((w) => (w.id === next.id ? { ...w, minimised: false, z: Math.max(10, ...l.map((x) => x.z)) + 1 } : w)) : l
      }),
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

/** What a window holds, from its id: a project's messenger, a mission's conversation, or a mission being started. */
/** A screen of Jarvis opened as an application window: its settings, its design system, one of a project's pages. */
export type AppId = 'settings' | 'system' | 'tasks' | 'foundation' | 'memory' | 'figma' | 'secrets' | 'mcp' | 'device' | 'setup' | 'revise' | 'trash'
export type Content =
  | { kind: 'project'; project: string }
  | { kind: 'mission'; project: string; session: string }
  | { kind: 'new'; project: string; n: number }
  | { kind: 'app'; app: AppId; project: string }
  /** a web page, a project's (its dev server, a link a session gave) or none's */
  | { kind: 'page'; project: string; n: number }
  /** a mission's ticket, its property sheet */
  | { kind: 'ticket'; project: string; session: string; ticket: string }

const SEP = '::'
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
  }
} = { current: null }
