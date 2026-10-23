import { useEffect, useState } from 'react'

/**
 * The desktop's windowing (langage.md, « Les fenêtres »; Theo, 2026-10-23: « il faut vraiment penser tout de suite le
 * système de fenêtrage de notre faux OS »): windows live in the work area — under the strip the Mac's buttons sit in,
 * above the taskbar, never under either nor off screen. A window is normal (its own place), maximised to the work area,
 * or snapped to its left or right half; it keeps its normal place to go back to. Every open window, its place and its
 * mode are remembered.
 */

export type WindowPlace = { x: number; y: number; w: number; h: number }
export type Mode = 'normal' | 'max' | 'left' | 'right'
export type Win = { id: string; place: WindowPlace; mode: Mode; z: number; minimised: boolean }
/** The work area's size: the desktop between the top strip and the taskbar. Places are counted from its corner. */
export type Area = { w: number; h: number }

/** The strip under the Mac's buttons: the app window's drag zone, nothing clickable goes there. */
export const TOP = 36
/** The taskbar's height. */
export const BAR = 34
export const MIN_W = 280
export const MIN_H = 220
/** How close to an edge the pointer snaps a window to it. */
const SNAP = 10

/** Where a window is drawn in the work area, from its mode. */
export function frameOf(w: Pick<Win, 'mode' | 'place'>, a: Area): WindowPlace {
  if (w.mode === 'max') return { x: 0, y: 0, w: a.w, h: a.h }
  if (w.mode === 'left') return { x: 0, y: 0, w: Math.round(a.w / 2), h: a.h }
  if (w.mode === 'right') return { x: Math.round(a.w / 2), y: 0, w: a.w - Math.round(a.w / 2), h: a.h }
  return clamp(w.place, a)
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

/** The mode a window dropped at this pointer (in the work area) takes: against the top, maximised; a side, its half. */
export function snapAt(px: number, py: number, a: Area): Mode | null {
  if (py <= SNAP) return 'max'
  if (px <= SNAP) return 'left'
  if (px >= a.w - SNAP) return 'right'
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

/** The open windows, remembered across restarts; the one on top is the active one. */
export function useWindows(): {
  wins: Win[]
  active: string | null
  open: (id: string, place: WindowPlace) => void
  patch: (id: string, p: Partial<Win>) => void
  raise: (id: string) => void
  close: (id: string) => void
  cycle: () => void
  /** a window that becomes another thing (a new mission once its session exists): same place, new identity */
  rename: (from: string, to: string) => void
} {
  const [wins, setWins] = useState<Win[]>(load)
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(wins))
    } catch {
      /* private window: not remembered */
    }
  }, [wins])
  const top = Math.max(10, ...wins.map((w) => w.z))
  const active = wins.filter((w) => !w.minimised).sort((a, b) => b.z - a.z)[0]?.id ?? null
  const patch = (id: string, p: Partial<Win>): void => setWins((l) => l.map((w) => (w.id === id ? { ...w, ...p } : w)))
  const raise = (id: string): void => setWins((l) => l.map((w) => (w.id === id ? { ...w, minimised: false, z: Math.max(10, ...l.map((x) => x.z)) + 1 } : w)))
  return {
    wins,
    active,
    // One window per thing: opening it again brings it back to the front.
    open: (id, place) =>
      setWins((l) => (l.some((w) => w.id === id) ? l.map((w) => (w.id === id ? { ...w, minimised: false, z: top + 1 } : w)) : [...l, { id, place, mode: 'normal', z: top + 1, minimised: false }])),
    patch,
    raise,
    close: (id) => setWins((l) => l.filter((w) => w.id !== id)),
    rename: (from, to) => setWins((l) => (l.some((w) => w.id === to) ? l.filter((w) => w.id !== from) : l.map((w) => (w.id === from ? { ...w, id: to } : w)))),
    // The window under the active one comes up, as Ctrl+Tab does.
    cycle: () =>
      setWins((l) => {
        const order = [...l].sort((a, b) => b.z - a.z)
        const next = order[1] ?? order[0]
        return next ? l.map((w) => (w.id === next.id ? { ...w, minimised: false, z: Math.max(10, ...l.map((x) => x.z)) + 1 } : w)) : l
      }),
  }
}

/** What a window holds, from its id: a project's messenger, a mission's conversation, or a mission being started. */
/** A screen of Jarvis opened as an application window: its settings, its design system, one of a project's pages. */
export type AppId = 'settings' | 'system' | 'tasks' | 'foundation' | 'memory' | 'figma' | 'secrets' | 'mcp'
export type Content =
  | { kind: 'project'; project: string }
  | { kind: 'mission'; project: string; session: string }
  | { kind: 'new'; project: string; n: number }
  | { kind: 'app'; app: AppId; project: string }

const SEP = '::'
export const projectWindow = (project: string): string => `p:${project}`
export const missionWindow = (project: string, session: string): string => `m:${project}${SEP}${session}`
export const newWindow = (project: string, n: number): string => `n:${project}${SEP}${n}`
export const appWindow = (app: AppId, project = ''): string => `a:${app}${SEP}${project}`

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
  return null
}
