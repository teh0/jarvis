import { useEffect, useRef, useState } from 'react'
import { t, type MessageKey } from '../../../../shared/i18n'
import { Pressable } from '@/components/ui/pressable'
import { ArrowRight } from '@/components/ui/icons'
import { ART, type Kind } from '@/components/setup/kindArt'
import { CardLight, useCardLight } from '@/components/ui/scene'

/** How fast a picture runs at rest, against 1 under the pointer: slow and discreet, never stopped. */
const AT_REST = 0.35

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
 * pointer or the focus, its three steps over the line, the picture at full speed, and the scene's living card: a light
 * that follows the pointer, its rim lit near it, a slight tilt towards it (ui/scene.tsx).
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
  const light = useCardLight<HTMLButtonElement>()
  useLiveArt(stage, alive)

  const onPointerLeave = (): void => {
    light.onPointerLeave()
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
        light.face.current = el
        register(el)
      }}
      data-alive={alive || undefined}
      aria-describedby={`kind-steps-${kind}`}
      onClick={onLaunch}
      onKeyDown={onKeyDown}
      onPointerEnter={() => setHover(true)}
      onPointerMove={light.onPointerMove}
      onPointerLeave={onPointerLeave}
      // The steps for a keyboard's focus, not a click's: a mouse already has the pointer for that.
      onFocus={(e) => setFocus(e.currentTarget.matches(':focus-visible'))}
      onBlur={() => setFocus(false)}
      className="scene-card kind-card"
    >
      <CardLight />
      <div ref={stage} className="kind-stage">
        <Art />
      </div>
      <span className="flex flex-1 flex-col gap-1.5 px-5 pt-4 pb-5">
        <span className="flex items-center gap-2">
          <span className="heading-md text-strong">{t(`tunnel.type.${kind}`)}</span>
          <span className="flex-1" />
          <ArrowRight className="scene-go size-4 text-default" aria-hidden />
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
    </Pressable>
  )
}
