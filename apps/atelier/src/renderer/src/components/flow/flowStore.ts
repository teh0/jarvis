// What the flow view and its source panel share about one `.mmd`: its text as edited, what the drawing and the source
// point at. The view is in the main area, the panel at the right (shell/sidePanel.tsx): they meet here.
import { useSyncExternalStore } from 'react'
import type { FlowError } from './drawFlow'

export type FlowState = {
  /** the source as the person sees it; null until read */
  text: string | null
  /** the source as the disk holds it */
  saved: string | null
  /** a node chosen on the drawing, its source lines to show (`n` changes at each choice) */
  focus: { id: string; n: number } | null
  /** the node the editor's cursor is on */
  cursor: string | null
  /** why the newest text doesn't draw */
  error: FlowError | null
  /** its source panel is open at the right */
  panel: boolean
  /** a good drawing is shown (the last one, while the newest text doesn't draw) */
  drawn: boolean
}

const EMPTY: FlowState = { text: null, saved: null, focus: null, cursor: null, error: null, panel: false, drawn: false }
const states = new Map<string, FlowState>()
const listeners = new Map<string, Set<() => void>>()

/** One flow's key: its project and its path from `.jarvis/design/`. */
export const flowKey = (project: string, file: string): string => `${project}\0${file}`

export const flowState = (key: string): FlowState => states.get(key) ?? EMPTY

export function setFlow(key: string, patch: Partial<FlowState>): void {
  states.set(key, { ...flowState(key), ...patch })
  listeners.get(key)?.forEach((l) => l())
}

/** One flow's state, followed. */
export function useFlowState(key: string): FlowState {
  return useSyncExternalStore(
    (l) => {
      const set = listeners.get(key) ?? new Set()
      set.add(l)
      listeners.set(key, set)
      return () => set.delete(l)
    },
    () => flowState(key),
  )
}

/**
 * The file read from the disk (its project by its slug): taken as the text unless the person has changes not yet
 * saved — a session's write lands, an edit in progress is never overwritten.
 */
export async function readFlow(key: string, slug: string, file: string): Promise<void> {
  const disk = await window.atelier.designRead(slug, file).catch(() => null)
  if (disk === null) return
  const s = flowState(key)
  if (s.text === null || s.text === s.saved) setFlow(key, { text: disk, saved: disk })
  else if (disk !== s.saved) setFlow(key, { saved: disk })
}

const pending = new Map<string, number>()

/** The person's edit: drawn at once by whoever follows, saved a moment after the last key. */
export function editFlow(key: string, text: string, save: (text: string) => Promise<boolean>): void {
  setFlow(key, { text })
  clearTimeout(pending.get(key))
  pending.set(
    key,
    window.setTimeout(() => {
      pending.delete(key)
      void save(text).then((ok) => ok && setFlow(key, { saved: text }))
    }, 600),
  )
}
