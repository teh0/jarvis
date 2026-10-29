// The agents' figures (agent-figure.tsx) move only when someone can see them.

let watcher: IntersectionObserver | null = null

/**
 * Watch a figure: off screen it is paused (`data-paused`), and every figure while the window is hidden
 * (`data-figures-hidden` on the document; agent-figure.css pauses them) — one observer and one listener for all of
 * them, made with the first. Returns what stops watching it.
 */
export function watchFigure(el: Element): () => void {
  if (typeof IntersectionObserver === 'undefined') return () => undefined
  if (!watcher) {
    watcher = new IntersectionObserver((entries) => {
      for (const e of entries) e.target.toggleAttribute('data-paused', !e.isIntersecting)
    })
    const hidden = (): void => void document.documentElement.toggleAttribute('data-figures-hidden', document.visibilityState === 'hidden')
    document.addEventListener('visibilitychange', hidden)
    hidden()
  }
  watcher.observe(el)
  return () => watcher?.unobserve(el)
}
