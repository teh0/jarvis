import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { cn } from 'cn'
import { Pressable } from '@/components/ui/pressable'
import './scene.css'

/** The Mac asks for less motion: a scene stays still, whole at once. */
export const stillMotion = (): boolean => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

/** How a scene's title writes itself: after the mascot has come, a letter at a time. */
const TYPE_START_MS = 160
const TYPE_STEP_MS = 26
/** How much of a scene's block must show for it to come. */
const SEEN_SHARE = 0.35
/** The most a living card leans towards the pointer, in degrees. */
const TILT = 5
/** How long a chosen card takes to grow into the next page. */
const GROW_MS = 420

/** A title written a letter at a time when `on` (a scene's entrance), `step` ms a letter, starting `delay` ms in; whole at once otherwise. */
export function useTyped(text: string, on: boolean, step = TYPE_STEP_MS, delay = TYPE_START_MS): string {
  const [n, setN] = useState(on ? 0 : text.length)
  useEffect(() => {
    if (!on) return setN(text.length)
    let k = 0
    setN(0)
    let timer: ReturnType<typeof setTimeout>
    const tick = (): void => {
      setN(++k)
      if (k < text.length) timer = setTimeout(tick, step)
    }
    timer = setTimeout(tick, delay)
    return () => clearTimeout(timer)
  }, [text, on, step, delay])
  return text.slice(0, n)
}

/**
 * A scene's opening title, writing itself on the entrance (`delay`: when it starts, after what comes first), its caret
 * blinking until it is whole; read whole by a screen reader.
 */
export function SceneTitle({ text, typing, delay, className }: { text: string; typing: boolean; delay?: number; className?: string }): React.JSX.Element {
  const typed = useTyped(text, typing, undefined, delay)
  return (
    <h2 className={cn('heading-2xl text-strong', className)} aria-label={text}>
      <span aria-hidden>{typed}</span>
      {typed.length < text.length && <span className="scene-caret" aria-hidden />}
    </h2>
  )
}

/** One page of a scene's trail: its name, and the way back to it when there is one. */
export type TrailDot = { id: string; name: string; onGo?: () => void }

/**
 * The trail of a scene's pages, small at its top (● ━ ○): a dot a page, the done ones grey, the current one drawn long,
 * the ones to come hollow; a page with `onGo` is a click away. The current page's name beside, pale.
 */
export function SceneTrail({ steps, at, label, className }: { steps: TrailDot[]; at: string; label: string; className?: string }): React.JSX.Element {
  const k = steps.findIndex((s) => s.id === at)
  return (
    <nav aria-label={label} className={cn('flex items-center gap-3', className)}>
      <ol className="flex items-center gap-1.5">
        {steps.map((s, i) => {
          const look = i < k ? 'done' : i === k ? 'current' : 'later'
          return (
            <li key={s.id} className="flex" aria-current={look === 'current' ? 'step' : undefined}>
              {s.onGo && look !== 'current' ? (
                <Pressable className="scene-dot-hit" data-look={look} title={s.name} aria-label={s.name} onClick={s.onGo}>
                  <i className="scene-dot" />
                </Pressable>
              ) : (
                <span className="scene-dot-hit" data-look={look} title={s.name}>
                  <i className="scene-dot" />
                </span>
              )}
            </li>
          )
        })}
      </ol>
      <span className="text-xs text-faint">{steps[k]?.name}</span>
    </nav>
  )
}

/**
 * A page lit as a stage, the ground every « scène » page stands on (Theo, 2026-11-18, on adding a project: « j'aime bien
 * le fond en canvas avec les points et l'anim de fond au passage de la souris »): a grid of faint dots lit from the top, a
 * wide pale light that follows the pointer, and the eyes of the mascot in it (`scene-mascot`) looking at the pointer.
 * `entrance`: the ground fades in, the mascot appears and turns to you, the `scene-rise` blocks come one after the
 * other (their `--i`). Nothing runs at rest — the light moves only with the pointer —, nothing moves under reduced motion.
 */
export function Scene({ entrance = false, className, children, ref, onPointerMove, onPointerLeave, ...rest }: React.ComponentProps<'div'> & { entrance?: boolean }): React.JSX.Element {
  const box = useRef<HTMLDivElement | null>(null)
  const frame = useRef(0)
  useEffect(() => () => cancelAnimationFrame(frame.current), [])

  const follow = (e: React.PointerEvent<HTMLDivElement>): void => {
    onPointerMove?.(e)
    const el = box.current
    if (!el || stillMotion()) return
    const { clientX, clientY } = e
    cancelAnimationFrame(frame.current)
    frame.current = requestAnimationFrame(() => {
      const r = el.getBoundingClientRect()
      el.style.setProperty('--hx', `${Math.round(clientX - r.left)}px`)
      el.style.setProperty('--hy', `${Math.round(clientY - r.top)}px`)
      el.style.setProperty('--halo', '1')
      // The eyes, from the mascot's centre towards the pointer, a pixel and a half at most in their box of 24.
      const m = el.querySelector('.scene-mascot')?.getBoundingClientRect()
      if (!m) return
      const dx = clientX - (m.left + m.width / 2)
      const dy = clientY - (m.top + m.height / 2)
      const d = Math.max(1, Math.hypot(dx, dy))
      const reach = Math.min(1, d / 320) * 1.5
      el.style.setProperty('--look-x', `${((dx / d) * reach).toFixed(2)}px`)
      el.style.setProperty('--look-y', `${((dy / d) * reach).toFixed(2)}px`)
    })
  }

  return (
    <div
      {...rest}
      ref={(el) => {
        box.current = el
        if (typeof ref === 'function') ref(el)
        else if (ref) ref.current = el
      }}
      className={cn('scene', className)}
      data-entrance={(entrance && !stillMotion()) || undefined}
      onPointerMove={follow}
      onPointerLeave={(e) => {
        onPointerLeave?.(e)
        box.current?.style.setProperty('--halo', '0')
      }}
    >
      <span className="scene-ground" aria-hidden>
        <span className="scene-halo" />
      </span>
      {children}
    </div>
  )
}

/**
 * A living card's light (`scene-card`, with `scene-glow` and `scene-rim` inside): under the pointer a light that follows
 * it, the rim lit near it, a slight tilt towards it; the card's element goes in `face`. Once a frame, nothing at rest.
 */
export function useCardLight<T extends HTMLElement>(): { face: React.RefObject<T | null>; onPointerMove: (e: React.PointerEvent) => void; onPointerLeave: () => void } {
  const face = useRef<T | null>(null)
  const frame = useRef(0)
  useEffect(() => () => cancelAnimationFrame(frame.current), [])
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
  }
  return { face, onPointerMove, onPointerLeave }
}

/** The light and the lit rim a living card holds, behind its content. */
export function CardLight(): React.JSX.Element {
  return (
    <>
      <span className="scene-glow" aria-hidden />
      <span className="scene-rim" aria-hidden>
        <i />
      </span>
    </>
  )
}

/** A card one clicks, living as the scene's are: its light under the pointer, its rim, its tilt; the kit's Pressable under it. */
export function LiveCard({ className, children, onPointerMove, onPointerLeave, ...props }: React.ComponentProps<typeof Pressable>): React.JSX.Element {
  const light = useCardLight<HTMLButtonElement>()
  return (
    <Pressable
      {...props}
      ref={light.face}
      onPointerMove={(e) => (onPointerMove?.(e), light.onPointerMove(e))}
      onPointerLeave={(e) => (onPointerLeave?.(e), light.onPointerLeave())}
      className={cn('scene-card', className)}
    >
      <CardLight />
      {children}
    </Pressable>
  )
}

/**
 * One of a scene's blocks, rising in its turn (`index`) on the entrance — and, when it lies below the fold, only once it
 * scrolls into view, at once then: what draws itself inside it (a ring, a chart) is seen drawing.
 */
export function SceneBlock({ index, className, children }: { index: number; className?: string; children: React.ReactNode }): React.JSX.Element {
  const el = useRef<HTMLElement>(null)
  const [seen, setSeen] = useState<'now' | 'late' | null>(null)
  useLayoutEffect(() => {
    const node = el.current
    if (!node || typeof IntersectionObserver === 'undefined') return setSeen('now')
    // In view as the scene opens — a third of it above the fold, or 240 px of a tall one —: it comes in its turn.
    const shown = (top: number, height: number): boolean => Math.min(height, window.innerHeight - top) >= Math.min(height * SEEN_SHARE, 240)
    const r = node.getBoundingClientRect()
    if (shown(r.top, r.height)) return setSeen('now')
    // Cut by the fold: it waits for the scroll rather than drawing itself unseen.
    const io = new IntersectionObserver(([e]) => void (e.intersectionRect.height >= Math.min(e.boundingClientRect.height * SEEN_SHARE, 240) && (setSeen('late'), io.disconnect())), { threshold: [0, 0.1, 0.2, SEEN_SHARE, 0.5] })
    io.observe(node)
    return () => io.disconnect()
  }, [])
  return (
    <section ref={el} className={cn('scene-rise', className)} data-seen={seen ?? 'no'} style={{ '--i': index } as React.CSSProperties}>
      {children}
    </section>
  )
}

/**
 * A chosen card growing into the next page (the add-project scene's launch, then each page after it): its double grows
 * from the card's place to the whole of `stage`, ending as the page's ground, so the next page comes out of it with no
 * seam. Resolves when it has grown — at once under reduced motion. The double stays until the page that replaces the
 * stage takes it away.
 */
export function growCard(card: HTMLElement | null, stage: HTMLElement | null): Promise<void> {
  if (stillMotion() || !card || !stage || !stage.animate) return Promise.resolve()
  const c = card.getBoundingClientRect()
  const s = stage.getBoundingClientRect()
  const grow = document.createElement('div')
  grow.className = 'scene-grow'
  Object.assign(grow.style, { left: `${c.left - s.left}px`, top: `${c.top - s.top}px`, width: `${c.width}px`, height: `${c.height}px` })
  stage.appendChild(grow)
  return grow
    .animate([{ transform: 'none' }, { transform: `translate(${s.left - c.left}px, ${s.top - c.top}px) scale(${s.width / c.width}, ${s.height / c.height})` }], {
      duration: GROW_MS,
      easing: 'cubic-bezier(0.6, 0, 0.2, 1)',
      fill: 'forwards',
    })
    .finished.then(
      () => undefined,
      () => undefined,
    )
}
