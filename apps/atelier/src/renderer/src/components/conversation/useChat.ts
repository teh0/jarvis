import { useEffect, useRef, useState } from 'react'
import { chatOf, reduceChat, type ChatState } from '../../../../shared/chat'

/**
 * The last conversations opened, as they were left: going back to one draws it at once, from here, while its transcript
 * is read again underneath (Theo, 2026-10-29: going from one discussion to another « saccade / blink », as if data
 * reloaded). A few only, the most recent kept.
 */
const recent = new Map<string, ChatState>()
const KEEP = 8
function remember(chatKey: string, s: ChatState): void {
  recent.delete(chatKey)
  recent.set(chatKey, s)
  if (recent.size > KEEP) recent.delete(recent.keys().next().value as string)
}

/**
 * A session's conversation, as the chat reads it: its transcript first, then what arrives live.
 * `known` holds the items there when it opened (they don't animate in); `loads` counts the
 * readings, for whoever must react to a fresh one — one already, when it opens from `recent`. One render per frame at
 * most: text streams in many small pieces.
 */
export function useChat(chatKey: string, project: string, closed = ''): { s: ChatState; known: Set<string>; loads: number } {
  const kept = recent.get(chatKey)
  const state = useRef<ChatState>(kept ?? chatOf([]))
  const known = useRef(new Set<string>(kept?.items.map((i) => i.id)))
  const [loads, setLoads] = useState(kept ? 1 : 0)
  const [, setTick] = useState(0)
  const frame = useRef(0)
  const redraw = (): void => {
    if (frame.current) return
    frame.current = requestAnimationFrame(() => {
      frame.current = 0
      setTick((n) => n + 1)
    })
  }

  useEffect(() => {
    let alive = true
    const shown = recent.get(chatKey)
    state.current = shown ?? chatOf([])
    const early: unknown[] = []
    let loaded = false
    const off = window.atelier.chat.onRecord((key, r) => {
      if (key !== chatKey) return
      if (!loaded) return void early.push(r)
      reduceChat(state.current, r)
      redraw()
    })
    void window.atelier.chat.read(chatKey, project, closed).then(({ records, busy }) => {
      if (!alive) return
      const s = chatOf(records)
      for (const r of early) reduceChat(s, r as Record<string, unknown>)
      if (busy) s.busy = true
      state.current = s
      // What was already drawn from `recent` doesn't come in again; only what is new since does.
      known.current = new Set((shown ?? s).items.map((i) => i.id))
      loaded = true
      remember(chatKey, s)
      if (shown) redraw()
      else setLoads((n) => n + 1)
    })
    return () => {
      alive = false
      off()
      if (loaded) remember(chatKey, state.current)
    }
  }, [chatKey, project])

  return { s: state.current, known: known.current, loads }
}
