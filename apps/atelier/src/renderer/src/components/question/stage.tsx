// A round's questions in one place: the one going away slides out while the next slides in.
import { useLayoutEffect, useRef, useState } from 'react'
import { cn } from 'cn'
import './stage.css'

export type Way = 'next' | 'back' | null

/**
 * Where a round's question sits, in the window or in the card (Theo, 2026-10-28: going from one question to the next,
 * 'as if the page re-formed, a quick white blink'): the frame around never moves; only the question slides — the one
 * going away out to the left while the next comes in from the right ('Previous': the other way), the place's height
 * easing to the new one's. Each question keeps its key, so the one leaving is the very one you saw, its pick included.
 */
export function Stage({ way, current, leaving }: { way: Way; current: { key: string; node: React.ReactNode }; leaving: { key: string; node: React.ReactNode } | null }): React.JSX.Element {
  const inner = useRef<HTMLDivElement>(null)
  const [height, setHeight] = useState<number | null>(null)
  useLayoutEffect(() => {
    const el = inner.current
    if (!el) return
    const measure = (): void => setHeight(el.offsetHeight)
    measure()
    const watch = new ResizeObserver(measure)
    watch.observe(el)
    return () => watch.disconnect()
  }, [current.key])
  return (
    <div className="question-stage" style={height === null ? undefined : { height }}>
      {leaving && (
        <div key={leaving.key} className={cn('question-out', way === 'back' ? 'question-out-back' : 'question-out-next')} inert aria-hidden>
          {leaving.node}
        </div>
      )}
      <div key={current.key} ref={inner} className={cn('min-w-0', way === 'next' && 'question-in-next', way === 'back' && 'question-in-back')}>
        {current.node}
      </div>
    </div>
  )
}

/** How long the slide lasts, the leaving question dropped once it is over. */
export const SLIDE_MS = 200
