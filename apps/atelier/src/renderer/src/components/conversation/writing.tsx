// The reply I'm writing, let out smoothly (Theo, 2026-10-28: 'the text comes out in jolts, I want it smooth').
import { useEffect, useRef, useState } from 'react'
import type { Components } from 'react-markdown'
import { advance, pace, safeCut, FADE_MS, MIN_CPS, type Chunk } from '@/components/conversation/smooth'
import { MessageProse } from '@/components/conversation/rows'
import type { Refs } from '@/components/conversation/refs'

/**
 * Where the reply being written had got to: when its turn ends and it lands as a message, the same words go on coming
 * out from there instead of the rest jumping in at once (the stream often brings its last hundreds of characters
 * together, just before the end).
 */
let carry: { head: string; cut: number } | null = null
const headOf = (text: string): string => text.trimStart().slice(0, 120)

/**
 * The text let out at an even pace on each frame, faster as more waits (`advance`), stopping only where no mark is
 * left half open (`safeCut`), the newest words fading in; all of it at once when you scroll; no fade when the system
 * asks for less motion. `whole`: the text is complete (the reply has landed) — its end is let out too, then it rests.
 * Opened on a reply already long and not the one just written (back to a conversation), what is there shows at once.
 */
export function useSmooth(text: string, whole = false): { shown: string; chunks: Chunk[]; now: number; done: boolean } {
  const latest = useRef(text)
  latest.current = text
  const st = useRef<{ p: number; cut: number; chunks: Chunk[]; last: number; now: number; seen: string; cps: number }>(null)
  if (!st.current) {
    const from = carry && carry.head && headOf(text).startsWith(carry.head.slice(0, Math.min(carry.head.length, headOf(text).length))) ? Math.min(carry.cut, text.length) : text.length > 80 ? text.length : 0
    st.current = { p: from, cut: from, chunks: [], last: 0, now: 0, seen: '', cps: MIN_CPS }
  }
  const [, render] = useState(0)
  useEffect(() => {
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const s = st.current
    if (!s) return
    let frame = 0
    const step = (t: number): void => {
      const all = latest.current
      // A new message in the same place: start again from its beginning.
      if (all.length < s.cut) Object.assign(s, { p: 0, cut: 0, chunks: [] })
      const dt = s.last ? Math.min(64, t - s.last) : 16
      s.last = t
      // Still being written, caught up, nothing new, nothing fading: no cut to look for again (it scans the text) until
      // more arrives. A landed reply goes on: its end is a place to stop, then it rests.
      const idle = !whole && all === s.seen && s.p >= all.length && s.chunks.length === 0
      s.seen = all
      if (idle) {
        frame = requestAnimationFrame(step)
        return
      }
      // The pace eased towards what waits, then the words let out at it: an even flow rather than bursts.
      s.cps = pace(s.cps, all.length - s.p, dt)
      s.p = advance(s.p, all.length, dt, s.cps)
      const cut = safeCut(all, Math.floor(s.p), whole, s.cut)
      const now = performance.now()
      const moved = cut > s.cut
      if (moved && !still) s.chunks.push({ start: s.cut, end: cut, at: now })
      s.cut = cut
      carry = { head: headOf(all), cut }
      const fading = s.chunks.length > 0
      s.chunks = s.chunks.filter((c) => now - c.at < FADE_MS)
      s.now = now
      if (moved || fading) render((n) => n + 1)
      // A landed reply all out: it rests.
      if (whole && cut >= all.length && s.chunks.length === 0) return render((n) => n + 1)
      frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    // Scrolling through the reply: it is all there at once.
    const flush = (): void => {
      s.p = latest.current.length
      s.cut = whole ? latest.current.length : safeCut(latest.current, s.p, false, s.cut)
      s.chunks = []
      render((n) => n + 1)
    }
    window.addEventListener('wheel', flush, { passive: true })
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('wheel', flush)
    }
  }, [whole])
  const s = st.current
  return { shown: text.slice(0, s.cut), chunks: s.chunks, now: s.now, done: whole && s.cut >= text.length && s.chunks.length === 0 }
}

/**
 * The reply being written — or the thought under way (`className`) —: its words let out smoothly, with the caret at their end. `whole`: the reply just landed, its
 * last words still coming out from where the writing was; once all out, the plain message.
 */
export function Writing({ text, links, refs, whole = false, className }: { text: string; links: Components; refs?: Refs; whole?: boolean; /** a thought's: grey (stream.tsx) */ className?: string }): React.JSX.Element {
  const { shown, chunks, now, done } = useSmooth(text, whole)
  if (done) return <MessageProse text={text} links={links} refs={refs} className={className} />
  // Landed (`whole`), it goes on from where the writing was: what is already there doesn't rise in again (Theo,
  // 2026-10-29: at the end the whole block faded in once more).
  return <MessageProse text={shown} links={links} refs={refs} className={className} streaming rise={!whole} fade={chunks.length > 0 ? { chunks, now } : undefined} />
}

/**
 * The thought under way, in the thread where my words will come (Theo, 2026-12-04: « on voit très peu sa réflexion »):
 * let out as my words are, with the caret, in grey — its titles and bold too.
 */
export function Thought({ text, links, refs }: { text: string; links: Components; refs?: Refs }): React.JSX.Element {
  return <Writing text={text} links={links} refs={refs} className="text-muted [&_:is(h1,h2,h3,h4,strong)]:text-muted" />
}
