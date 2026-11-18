import { useEffect, useRef, useState } from 'react'
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Kbd } from '@/components/ui/kbd'
import { JarvisMark } from '@/components/ui/jarvis-mark'
import { InstallerFrame } from '@/components/setup/installer'
import { KindCard, stillMotion } from '@/components/setup/kindCard'
import type { Kind } from '@/components/setup/kindArt'
import './kindScene.css'

const KINDS: Kind[] = ['import', 'create', 'copycat']
/** The title writes itself a letter at a time, after the mascot has come. */
const TYPE_START_MS = 160
const TYPE_STEP_MS = 26
/** How long the chosen card takes to grow into the next page. */
const GROW_MS = 420

/** The title, written a letter at a time on the first showing; whole at once otherwise. */
function useTyped(text: string, on: boolean): string {
  const [n, setN] = useState(on ? 0 : text.length)
  useEffect(() => {
    if (!on) return
    let k = 0
    let timer: ReturnType<typeof setTimeout>
    const tick = (): void => {
      setN(++k)
      if (k < text.length) timer = setTimeout(tick, TYPE_STEP_MS)
    }
    timer = setTimeout(tick, TYPE_START_MS)
    return () => clearTimeout(timer)
  }, [text, on])
  return text.slice(0, n)
}

/**
 * The first page of adding a project, one page for what were two (Theo, 2026-11-18: « très moche », « vraiment
 * attractive et plus sensationnelle »): Jarvis's mascot in the middle, looking at you — then wherever the pointer goes —,
 * the title writing itself, the three paths rising one after the other in cards that show what each will do. One click
 * launches a path, the card growing into its first page; ← → move between them, ↩ launches, Esc cancels. Under a
 * second, and nothing moves when the Mac asks for less motion.
 */
export function KindScene({ entrance, onLaunch, onClose }: { entrance: boolean; onLaunch: (kind: Kind) => void; onClose: () => void }): React.JSX.Element {
  const still = stillMotion()
  const enter = entrance && !still
  const title = t('tunnel.type.title')
  const typed = useTyped(title, enter)
  const scene = useRef<HTMLDivElement>(null)
  const cards = useRef<(HTMLButtonElement | null)[]>([])
  const frame = useRef(0)
  const [launch, setLaunch] = useState<Kind | null>(null)
  const launching = useRef(false)

  // The first card takes the focus, so the arrows answer at once; its steps show only for a keyboard's focus.
  useEffect(() => {
    cards.current[0]?.focus({ preventScroll: true })
    return () => cancelAnimationFrame(frame.current)
  }, [])

  // The pointer across the scene: the wide light under the cards follows it, the mascot's eyes look at it.
  const onPointerMove = (e: React.PointerEvent): void => {
    const el = scene.current
    if (!el || still) return
    const { clientX, clientY } = e
    cancelAnimationFrame(frame.current)
    frame.current = requestAnimationFrame(() => {
      const r = el.getBoundingClientRect()
      const x = clientX - r.left
      const y = clientY - r.top
      el.style.setProperty('--hx', `${Math.round(x)}px`)
      el.style.setProperty('--hy', `${Math.round(y)}px`)
      el.style.setProperty('--halo', '1')
      // The eyes, from the mascot's centre towards the pointer, a pixel and a half at most in their box of 24.
      const m = el.querySelector('.kind-mascot')?.getBoundingClientRect()
      if (!m) return
      const dx = clientX - (m.left + m.width / 2)
      const dy = clientY - (m.top + m.height / 2)
      const d = Math.max(1, Math.hypot(dx, dy))
      const reach = Math.min(1, d / 320) * 1.5
      el.style.setProperty('--look-x', `${((dx / d) * reach).toFixed(2)}px`)
      el.style.setProperty('--look-y', `${((dy / d) * reach).toFixed(2)}px`)
    })
  }

  const move = (from: number, step: -1 | 1): void => cards.current[(from + step + KINDS.length) % KINDS.length]?.focus()

  // The chosen card's double grows from its place to the whole scene, then its path's first page comes.
  const choose = (kind: Kind): void => {
    if (launching.current) return
    launching.current = true
    const card = cards.current[KINDS.indexOf(kind)]
    const box = scene.current
    if (still || !card || !box || !box.animate) return onLaunch(kind)
    setLaunch(kind)
    const c = card.getBoundingClientRect()
    const s = box.getBoundingClientRect()
    const grow = document.createElement('div')
    grow.className = 'kind-grow'
    Object.assign(grow.style, { left: `${c.left - s.left}px`, top: `${c.top - s.top}px`, width: `${c.width}px`, height: `${c.height}px` })
    box.appendChild(grow)
    const dx = s.left - c.left
    const dy = s.top - c.top
    grow
      .animate(
        [{ transform: 'none' }, { transform: `translate(${dx}px, ${dy}px) scale(${s.width / c.width}, ${s.height / c.height})` }],
        { duration: GROW_MS, easing: 'cubic-bezier(0.6, 0, 0.2, 1)', fill: 'forwards' },
      )
      .finished.then(() => onLaunch(kind), () => onLaunch(kind))
  }

  return (
    <InstallerFrame
      title={t('desktop.addProject')}
      column={false}
      bare
      onEscape={() => !launch && onClose()}
      left={
        <span className="flex items-center gap-1.5 text-sm text-muted">
          <Kbd>←</Kbd>
          <Kbd>→</Kbd>
          <span className="mr-2">{t('tunnel.type.keys.move')}</span>
          <Kbd>↩</Kbd>
          <span>{t('tunnel.type.keys.launch')}</span>
        </span>
      }
      buttons={
        <Button variant="quiet" size="sm" onClick={onClose} disabled={!!launch}>
          {t('common.cancel')}
        </Button>
      }
    >
      <div
        ref={scene}
        className="kind-scene flex min-h-0 flex-1 flex-col items-center justify-center overflow-hidden px-8 py-10"
        data-entrance={enter || undefined}
        data-launch={launch ?? undefined}
        onPointerMove={onPointerMove}
        onPointerLeave={() => scene.current?.style.setProperty('--halo', '0')}
      >
        <span className="kind-halo" aria-hidden />
        <div className="kind-top flex flex-col items-center gap-5 text-center">
          <JarvisMark size={64} className="kind-mascot" />
          <div className="flex flex-col items-center gap-2">
            <h2 className="heading-2xl text-strong" aria-label={title}>
              <span aria-hidden>{typed}</span>
              {typed.length < title.length && <span className="kind-caret" aria-hidden />}
            </h2>
            <p className="kind-lead text-md text-muted">{t('tunnel.type.lead')}</p>
          </div>
        </div>
        <div role="group" aria-label={title} className="mt-10 grid w-full max-w-5xl grid-cols-3 gap-4">
          {KINDS.map((k, i) => (
            <div key={k} className="kind-slot" style={{ '--i': i } as React.CSSProperties} data-chosen={launch === k || undefined}>
              <KindCard kind={k} onLaunch={() => choose(k)} onArrow={(step) => move(i, step)} register={(el) => (cards.current[i] = el)} />
            </div>
          ))}
        </div>
      </div>
    </InstallerFrame>
  )
}
