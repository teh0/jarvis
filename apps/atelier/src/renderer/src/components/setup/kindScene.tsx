import { useEffect, useRef, useState } from 'react'
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Kbd } from '@/components/ui/kbd'
import { JarvisMark } from '@/components/ui/jarvis-mark'
import { InstallerFrame } from '@/components/setup/installer'
import { Scene, SceneTitle, stillMotion } from '@/components/ui/scene'
import { KindCard } from '@/components/setup/kindCard'
import type { Kind } from '@/components/setup/kindArt'
import './kindScene.css'

const KINDS: Kind[] = ['import', 'create', 'copycat']
/** How long the chosen card takes to grow into the next page. */
const GROW_MS = 420

/**
 * The first page of adding a project, one page for what were two (Theo, 2026-11-18: « très moche », « vraiment
 * attractive et plus sensationnelle »): Jarvis's mascot in the middle, looking at you — then wherever the pointer goes —,
 * the title writing itself, the three paths rising one after the other in cards that show what each will do. One click
 * launches a path, the card growing into its first page; ← → move between them, ↩ launches, Esc cancels. Under a
 * second, on the scene's ground (ui/scene.tsx), and nothing moves when the Mac asks for less motion.
 */
export function KindScene({ entrance, onLaunch, onClose }: { entrance: boolean; onLaunch: (kind: Kind) => void; onClose: () => void }): React.JSX.Element {
  const still = stillMotion()
  const enter = entrance && !still
  const title = t('tunnel.type.title')
  const scene = useRef<HTMLDivElement>(null)
  const cards = useRef<(HTMLButtonElement | null)[]>([])
  const [launch, setLaunch] = useState<Kind | null>(null)
  const launching = useRef(false)

  // The first card takes the focus, so the arrows answer at once; its steps show only for a keyboard's focus.
  useEffect(() => {
    cards.current[0]?.focus({ preventScroll: true })
  }, [])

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
      <Scene
        ref={scene}
        entrance={entrance}
        className="kind-scene flex min-h-0 flex-1 flex-col items-center justify-center overflow-hidden px-8 py-10"
        data-launch={launch ?? undefined}
      >
        <div className="kind-top flex flex-col items-center gap-5 text-center">
          <JarvisMark size={64} className="scene-mascot" />
          <div className="flex flex-col items-center gap-2">
            <SceneTitle text={title} typing={enter} />
            <p className="scene-lead text-md text-muted">{t('tunnel.type.lead')}</p>
          </div>
        </div>
        <div role="group" aria-label={title} className="mt-10 grid w-full max-w-5xl grid-cols-3 gap-4">
          {KINDS.map((k, i) => (
            <div key={k} className="kind-slot scene-rise" style={{ '--i': i } as React.CSSProperties} data-chosen={launch === k || undefined}>
              <KindCard kind={k} onLaunch={() => choose(k)} onArrow={(step) => move(i, step)} register={(el) => (cards.current[i] = el)} />
            </div>
          ))}
        </div>
      </Scene>
    </InstallerFrame>
  )
}
