import { useEffect, useRef, useState } from 'react'
import { chatOf, reduceChat, type ChatState } from '../../../../shared/chat'

/**
 * The last conversations opened, as they were left: going back to one draws it at once, from here, while its transcript
 * is read again underneath (Theo, 2026-10-29: going from one discussion to another « saccade / blink », as if data
 * reloaded). A few only, the most recent kept.
 */
const recent = new Map<string, ChatState>()
const KEEP = 8

/**
 * A conversation as it is kept to be drawn again: what it said, without what was under way when it was left — a turn
 * running, text being written, a message waiting to be sent. Those are the reading's to say again (`busy`): drawn from
 * here, they would show me writing in a conversation that has long stopped. Nothing reduces into a left conversation,
 * so its items and maps are shared, the few waiting messages copied.
 */
function settled(s: ChatState): ChatState {
  const items = s.items.map((i) => (i.kind === 'you' && i.pending ? { ...i, pending: false } : i))
  return { ...s, items, busy: false, streaming: '', thinkingSince: 0 }
}

function remember(chatKey: string, s: ChatState): void {
  recent.delete(chatKey)
  recent.set(chatKey, settled(s))
  if (recent.size > KEEP) recent.delete(recent.keys().next().value as string)
}

/** The ids of a conversation's items, the ones already there that don't animate in. */
const idsOf = (s: ChatState | undefined): Set<string> => new Set(s?.items.map((i) => i.id))

/**
 * A session's conversation, as the chat reads it: its transcript first, then what arrives live.
 * `known` holds the items there when it opened — drawn from `recent` or brought by the reading —: they don't animate
 * in, only what arrives live after does. `loads` counts the readings, for whoever must react to a fresh one (the thread
 * goes to its end): one already when it opens from `recent`, and one more each time it opens another conversation,
 * without being drawn again (`chatKey` changing). One render per frame at most: text streams in many small pieces.
 */
export function useChat(chatKey: string, project: string, closed = ''): { s: ChatState; known: Set<string>; loads: number } {
  const kept = recent.get(chatKey)
  const state = useRef<ChatState>(kept ?? chatOf([]))
  const known = useRef(idsOf(kept))
  const [loads, setLoads] = useState(kept ? 1 : 0)
  // The conversation drawn: another one given, it shows at once — from `recent`, or empty until read — rather than the
  // last one's for a render.
  const opened = useRef(chatKey)
  if (opened.current !== chatKey) {
    opened.current = chatKey
    state.current = kept ?? chatOf([])
    known.current = idsOf(kept)
  }
  const [, setTick] = useState(0)
  const frame = useRef(0)
  const redraw = (): void => {
    if (frame.current) return
    frame.current = requestAnimationFrame(() => {
      frame.current = 0
      setTick((n) => n + 1)
    })
  }

  // The conversation `loads` last counted a reading of: one opened from `recent` counts at once, as on a first opening.
  const counted = useRef(kept ? chatKey : '')
  useEffect(() => {
    let alive = true
    const shown = recent.get(chatKey)
    if (shown && counted.current !== chatKey) {
      counted.current = chatKey
      setLoads((n) => n + 1)
    }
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
      // What the reading brings was there before this opening, as on a first one: none of it comes in again, even
      // where the kept conversation and the reading number an item differently.
      known.current = new Set([...idsOf(shown), ...idsOf(s)])
      for (const r of early) reduceChat(s, r as Record<string, unknown>)
      if (busy) s.busy = true
      state.current = s
      loaded = true
      if (counted.current === chatKey) redraw()
      else {
        counted.current = chatKey
        setLoads((n) => n + 1)
      }
    })
    return () => {
      alive = false
      off()
      if (loaded) remember(chatKey, state.current)
    }
  }, [chatKey, project])

  return { s: state.current, known: known.current, loads }
}
