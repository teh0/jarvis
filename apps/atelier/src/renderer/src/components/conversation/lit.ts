// The conversation's cards lit under the pointer, as the scenes' living cards (ui/scene.tsx), with one listener for all.
import { useEffect } from 'react'

/** The cards that light up: a result, a file or a link joined, an agent's line (stream.css, `chat-lit`). */
const LIT = '.chat-lit'

let users = 0
let frame = 0
/** Where the pointer is in the card under it, for its light (`--mx`, `--my`): once a frame, nothing at rest. */
const follow = (e: PointerEvent): void => {
  const card = e.target instanceof Element ? e.target.closest<HTMLElement>(LIT) : null
  if (!card) return
  const { clientX, clientY } = e
  cancelAnimationFrame(frame)
  frame = requestAnimationFrame(() => {
    const r = card.getBoundingClientRect()
    card.style.setProperty('--mx', `${Math.round(clientX - r.left)}px`)
    card.style.setProperty('--my', `${Math.round(clientY - r.top)}px`)
  })
}

/**
 * The light of the thread's cards follows the pointer: one listener on the document however many cards — a long thread
 * holds hundreds, none pays for it until the pointer is over it. No tilt, no lift: they sit in a dense column.
 */
export function useCardLights(): void {
  useEffect(() => {
    if (users++ === 0) document.addEventListener('pointermove', follow, { passive: true })
    return () => {
      if (--users === 0) document.removeEventListener('pointermove', follow)
    }
  }, [])
}
