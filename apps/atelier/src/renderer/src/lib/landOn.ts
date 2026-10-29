/**
 * Scrolls to an element of the conversation and makes sure it lands there. The conversation's far groups of messages
 * are laid out at a guessed height until they come near the view (stream.css, `content-visibility`): on the way to an
 * element, the groups crossed are drawn at their real height and push it away from where the scroll was aimed. Once the
 * scroll has ended, it is aimed again at once, and a frame later, when the groups the correction brought near are drawn.
 */
export function landOn(el: HTMLElement, block: ScrollLogicalPosition): void {
  const aim = (): void => void (el.isConnected && el.scrollIntoView({ block, behavior: 'instant' }))
  const again = (): void => {
    clearTimeout(late)
    scroller?.removeEventListener('scrollend', again)
    aim()
    requestAnimationFrame(aim)
  }
  const scroller = scrollerOf(el)
  el.scrollIntoView({ block, behavior: 'smooth' })
  scroller?.addEventListener('scrollend', again, { once: true })
  // Already in place, the scroll doesn't move and never ends: aimed again anyway, rather than at a later scroll.
  const late = setTimeout(again, 1200)
}

/** The nearest ancestor that scrolls, where the scroll's end is heard. */
function scrollerOf(el: HTMLElement): HTMLElement | null {
  for (let p = el.parentElement; p; p = p.parentElement) {
    const { overflowY } = getComputedStyle(p)
    if (overflowY === 'auto' || overflowY === 'scroll') return p
  }
  return null
}
