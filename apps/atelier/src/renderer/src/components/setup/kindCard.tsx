import { useEffect, useRef, useState } from 'react'
import { t, type MessageKey } from '../../../../shared/i18n'
import { Pressable } from '@/components/ui/pressable'
import { ArrowRight } from '@/components/ui/icons'
import { ART, type Kind } from '@/components/setup/kindArt'

/** How fast a picture runs at rest, against 1 under the pointer: slow and discreet, never stopped. */
const AT_REST = 0.35
/** The most a card leans towards the pointer, in degrees. */
const TILT = 5
export const stillMotion = (): boolean => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

/**
 * A picture's animations at the card's pace (`alive`: full speed, else slow), paused while it is off screen or the window
 * hidden — no frame drawn for nobody.
 */
function useLiveArt(stage: React.RefObject<HTMLElement | null>, alive: boolean): void {
  const seen = useRef(true)
  const rate = useRef(AT_REST)
  rate.current = alive ? 1 : AT_REST
  useEffect(() => {
    const el = stage.current
    if (!el?.getAnimations) return
    const apply = (): void => {
      const run = seen.current && document.visibilityState === 'visible'
      // The loops only (CSS animations), never a transition: the folder that opens keeps its own pace.
      for (const a of el.getAnimations({ subtree: true }).filter((x) => 'animationName' in x)) {
        if (a.playbackRate !== rate.current) a.updatePlaybackRate(rate.current)
        if (run && a.playState === 'paused') a.play()
        else if (!run && a.playState === 'running') a.pause()
      }
    }
    apply()
    const io = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(([e]) => ((seen.current = e.isIntersecting), apply()))
    io?.observe(el)
    document.addEventListener('visibilitychange', apply)
    return () => (io?.disconnect(), document.removeEventListener('visibilitychange', apply))
  }, [stage, alive])
}

/**
 * One path, as a card one clicks to launch it (Theo, 2026-11-18): its picture at the top, its name, a line; under the
 * pointer or the focus, its three steps over the line, the picture at full speed, a light that follows the pointer, its
 * rim lit near it, a slight tilt towards it.
 */
export function KindCard({
  kind,
  onLaunch,
  onArrow,
  register,
}: {
  kind: Kind
  onLaunch: () => void
  /** ← → ↑ ↓: the focus to the card before or after */
  onArrow: (step: -1 | 1) => void
  /** the card's element, for the scene's focus and its launch */
  register: (el: HTMLButtonElement | null) => void
}): React.JSX.Element {
  const [hover, setHover] = useState(false)
  const [focus, setFocus] = useState(false)
  const alive = hover || focus
  const stage = useRef<HTMLDivElement>(null)
  const face = useRef<HTMLButtonElement | null>(null)
  const frame = useRef(0)
  useLiveArt(stage, alive)
  useEffect(() => () => cancelAnimationFrame(frame.current), [])

  // The pointer's place on the card, as the light's position and the tilt, once a frame.
  const onPointerMove = (e: React.PointerEvent): void => {
    const el = face.current
    if (!el) return
    const { clientX, clientY } = e
    cancelAnimationFrame(frame.current)
    frame.current = requestAnimationFrame(() => {
      const r = el.getBoundingClientRect()
      const x = (clientX - r.left) / r.width
      const y = (clientY - r.top) / r.height
      el.style.setProperty('--mx', `${Math.round(x * r.width)}px`)
      el.style.setProperty('--my', `${Math.round(y * r.height)}px`)
      if (stillMotion()) return
      el.style.setProperty('--ry', `${((x - 0.5) * 2 * TILT).toFixed(2)}deg`)
      el.style.setProperty('--rx', `${((0.5 - y) * 2 * TILT).toFixed(2)}deg`)
    })
  }
  const onPointerLeave = (): void => {
    cancelAnimationFrame(frame.current)
    face.current?.style.setProperty('--rx', '0deg')
    face.current?.style.setProperty('--ry', '0deg')
    setHover(false)
  }
  const onKeyDown = (e: React.KeyboardEvent): void => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') (e.preventDefault(), onArrow(1))
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') (e.preventDefault(), onArrow(-1))
  }

  const Art = ART[kind]
  return (
    <Pressable
      ref={(el) => {
        face.current = el
        register(el)
      }}
      data-alive={alive || undefined}
      aria-describedby={`kind-steps-${kind}`}
      onClick={onLaunch}
      onKeyDown={onKeyDown}
      onPointerEnter={() => setHover(true)}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
      // The steps for a keyboard's focus, not a click's: a mouse already has the pointer for that.
      onFocus={(e) => setFocus(e.currentTarget.matches(':focus-visible'))}
      onBlur={() => setFocus(false)}
      className="kind-card"
    >
      <span className="kind-glow" aria-hidden />
      <div ref={stage} className="kind-stage">
        <Art />
      </div>
      <span className="flex flex-1 flex-col gap-1.5 px-5 pt-4 pb-5">
        <span className="flex items-center gap-2">
          <span className="heading-md text-strong">{t(`tunnel.type.${kind}`)}</span>
          <span className="flex-1" />
          <ArrowRight className="kind-go size-4 text-default" aria-hidden />
        </span>
        {/* The line and the steps in one cell: the card is as tall as the longer, whatever the width. */}
        <span className="grid">
          <span className="kind-lead-line col-start-1 row-start-1 block text-sm text-muted">{t(`tunnel.type.${kind}Lead`)}</span>
          <ol id={`kind-steps-${kind}`} className="kind-steps col-start-1 row-start-1 flex flex-col gap-1.5">
            {(['one', 'two', 'three'] as const).map((n, i) => (
              <li key={n} className="flex items-baseline gap-2.5 text-sm text-default" style={{ '--i': i } as React.CSSProperties}>
                <span className="font-mono text-xs text-faint tabular-nums">{`0${i + 1}`}</span>
                <span className="min-w-0">{t(`tunnel.type.steps.${kind}.${n}` as MessageKey)}</span>
              </li>
            ))}
          </ol>
        </span>
      </span>
      <span className="kind-rim" aria-hidden>
        <i />
      </span>
    </Pressable>
  )
}
