import { useEffect, useRef, useState } from 'react'
import { chatOf, reduceChat, type ChatState } from '../../../../shared/chat'

/**
 * A session's conversation, as the chat reads it: its transcript first, then what arrives live.
 * `known` holds the items there when it opened (they don't animate in); `loads` counts the
 * readings, for whoever must react to a fresh one. One render per frame at most: text streams in
 * many small pieces.
 */
export function useChat(chatKey: string, project: string, closed = ''): { s: ChatState; known: Set<string>; loads: number } {
  const state = useRef<ChatState>(chatOf([]))
  const known = useRef(new Set<string>())
  const [loads, setLoads] = useState(0)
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
    state.current = chatOf([])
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
      known.current = new Set(s.items.map((i) => i.id))
      loaded = true
      setLoads((n) => n + 1)
    })
    return () => {
      alive = false
      off()
    }
  }, [chatKey, project])

  return { s: state.current, known: known.current, loads }
}
