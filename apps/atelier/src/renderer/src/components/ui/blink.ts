// The faces' blink (agent-face.tsx): one clock for all of them, each face at its own moment, and nothing moving between.

/** A blink every six seconds; the eyes close and open again over the last 6 % of it, as the face's stylesheet once drew it. */
export const PERIOD = 6000
const START = 0.94 * PERIOD
const LENGTH = PERIOD - START
const KEYFRAMES: Keyframe[] = [
  { transform: 'scaleY(1)', easing: 'ease' },
  { transform: 'scaleY(0.15)', easing: 'ease' },
  { transform: 'scaleY(1)' },
]

/** When a face whose blink is shifted by `offset` ms next starts to blink, at `now` or after (both on one clock). */
export function nextBlink(now: number, offset: number): number {
  return now + (((START - (now + offset)) % PERIOD) + PERIOD) % PERIOD
}

/**
 * The faces on the page, each with its shift. An infinite CSS animation on each face's eyes made the window draw every
 * frame for good, faces scrolled away or behind another view included (2026-11-26: nearly all of what the window spent
 * at rest, a tenth of a core). Here one timer wakes at the next blink of a face in view, plays that blink alone, and
 * sleeps again: between blinks nothing is drawn. A face out of view, hidden, or in a window not shown doesn't blink.
 */
const faces = new Map<Element, number>()
const inView = new Set<Element>()
let timer: ReturnType<typeof setTimeout> | undefined
let seen: IntersectionObserver | null = null

const still = (): boolean => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

function schedule(): void {
  clearTimeout(timer)
  timer = undefined
  if (inView.size === 0 || still()) return
  const now = performance.now()
  let next = Infinity
  for (const el of inView) next = Math.min(next, nextBlink(now, faces.get(el) ?? 0))
  timer = setTimeout(blink, Math.max(0, next - now))
}

function blink(): void {
  const now = performance.now()
  if (document.visibilityState !== 'hidden')
    for (const el of inView) {
      // Due now (a timer may wake a little late, never early), shown, and not already moved by a stylesheet (the welcome).
      const due = nextBlink(now - LENGTH, faces.get(el) ?? 0) <= now
      const shown = typeof el.checkVisibility !== 'function' || el.checkVisibility({ visibilityProperty: true, contentVisibilityAuto: true })
      if (due && shown && !el.getAnimations().length) el.animate(KEYFRAMES, { duration: LENGTH })
    }
  // Past this blink: the next one of any face.
  setTimeout(schedule, LENGTH)
}

/** A face's eyes join the clock, blinking `offset` ms apart from the others; the returned function lets them go. */
export function watchBlink(el: Element, offset: number): () => void {
  if (typeof IntersectionObserver !== 'function' || typeof el.animate !== 'function') return () => undefined
  seen ??= new IntersectionObserver((entries) => {
    for (const e of entries) e.isIntersecting ? inView.add(e.target) : inView.delete(e.target)
    schedule()
  })
  faces.set(el, offset)
  seen.observe(el)
  return () => {
    faces.delete(el)
    inView.delete(el)
    seen?.unobserve(el)
    schedule()
  }
}
