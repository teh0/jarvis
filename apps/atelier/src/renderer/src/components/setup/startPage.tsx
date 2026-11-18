import { useRef } from 'react'
import { cn } from 'cn'
import { t } from '../../../../shared/i18n'
import { Pressable } from '@/components/ui/pressable'
import { JarvisMark } from '@/components/ui/jarvis-mark'
import { Kbd } from '@/components/ui/kbd'
import { InstallerFrame } from '@/components/setup/installer'
import { Scene, SceneTitle, stillMotion } from '@/components/ui/scene'
import { gridStep, type TrailStep } from '@/components/setup/sourceModel'
import './startPage.css'

/**
 * How a page comes: `grow`, out of the card chosen on the page before (its double grown to fill the stage); `forward`,
 * after a button; `back`, sliding in from the left; `still`, already there.
 */
export type PageMotion = 'grow' | 'forward' | 'back' | 'still'

/**
 * A page of the paths before the project exists, on the add-project scene's ground (Theo, 2026-11-18: « c'est si
 * décevant les pages d'après »): the trail of the path's pages at the top (● ● ○), the mascot, the title writing
 * itself in the middle and one short line, then the page's own content. Coming forward, the scene's entrance plays;
 * going back, the page slides in from the left; under reduced motion, everything is simply there. `stage` is the
 * scene's element, for a chosen card to grow into the next page.
 */
export function StartPage({
  label,
  heading,
  lead,
  trail,
  motion,
  keys,
  buttons,
  onEscape,
  onEnter,
  stage,
  children,
}: {
  /** the window's name for a screen reader: 'Importer un projet' */
  label: string
  heading: string
  lead: string
  trail: { steps: TrailStep[]; at: TrailStep; onGo?: Partial<Record<TrailStep, () => void>> }
  motion: PageMotion
  /** the keys that work here, at the foot's left */
  keys?: React.ReactNode
  buttons: React.ReactNode
  onEscape: () => void
  onEnter?: () => void
  stage?: React.RefObject<HTMLDivElement | null>
  children: React.ReactNode
}): React.JSX.Element {
  const enter = (motion === 'grow' || motion === 'forward') && !stillMotion()
  return (
    <InstallerFrame title={label} column={false} bare onEscape={onEscape} onEnter={onEnter} left={keys} buttons={buttons}>
      <Scene ref={stage} entrance={enter} className="start-scene flex min-h-0 flex-1 flex-col overflow-hidden">
        <div className={cn('flex min-h-0 flex-1 flex-col items-center', motion === 'grow' || motion === 'forward' ? 'scene-arrive-page' : motion === 'back' && 'scene-back-page')}>
          <Trail {...trail} />
          <header className="flex flex-col items-center gap-3 px-8 pt-5 text-center">
            <JarvisMark size={40} className="scene-mascot" />
            <div className="flex flex-col items-center gap-2">
              <SceneTitle text={heading} typing={enter} />
              <p className="scene-lead max-w-[60ch] text-md text-balance text-muted">{lead}</p>
            </div>
          </header>
          {children}
        </div>
      </Scene>
    </InstallerFrame>
  )
}

/** The path's pages as dots: the done ones a click goes back to, the current one drawn long, its name beside. */
function Trail({ steps, at, onGo }: { steps: TrailStep[]; at: TrailStep; onGo?: Partial<Record<TrailStep, () => void>> }): React.JSX.Element {
  const k = steps.indexOf(at)
  return (
    <nav aria-label={t('tunnel.trail.label')} className="flex h-10 shrink-0 items-center gap-3 pt-4">
      <ol className="flex items-center gap-1.5">
        {steps.map((s, i) => {
          const look = i < k ? 'done' : i === k ? 'current' : 'later'
          const name = t(`tunnel.trail.${s}`)
          const go = look === 'done' ? onGo?.[s] : undefined
          return (
            <li key={s} className="flex" aria-current={look === 'current' ? 'step' : undefined}>
              {go ? (
                <Pressable className="start-dot-hit" data-look={look} title={name} aria-label={name} onClick={go}>
                  <i className="start-dot" />
                </Pressable>
              ) : (
                <span className="start-dot-hit" data-look={look} title={name}>
                  <i className="start-dot" />
                </span>
              )}
            </li>
          )
        })}
      </ol>
      <span className="text-xs text-faint">{t(`tunnel.trail.${at}`)}</span>
    </nav>
  )
}

/** The foot's keys: what the arrows do here, and ↩. */
export function PageKeys({ arrows = true, enter }: { arrows?: boolean; enter: string }): React.JSX.Element {
  return (
    <span className="flex items-center gap-1.5 text-sm text-muted">
      {arrows && (
        <>
          <Kbd>←</Kbd>
          <Kbd>→</Kbd>
          <span className="mr-2">{t('tunnel.type.keys.move')}</span>
        </>
      )}
      <Kbd>↩</Kbd>
      <span>{enter}</span>
    </span>
  )
}

/**
 * The cards' grid under a page's field, scrolling under it, faded at its edges: ← → from card to card, ↑ ↓ by a row,
 * ↑ from the first row back to the field (`onTop`). A card is any enabled `[data-card]` inside.
 */
export function CardGrid({ onTop, label, narrow = false, children }: { onTop?: () => void; label: string; /** two wide cards, not three */ narrow?: boolean; children: React.ReactNode }): React.JSX.Element {
  const grid = useRef<HTMLDivElement>(null)
  const onKeyDown = (e: React.KeyboardEvent): void => {
    // Every card as laid out, the ones that can't be taken too: they hold their cell.
    const cards = Array.from(grid.current?.querySelectorAll<HTMLButtonElement>('[data-card]') ?? [])
    const at = cards.indexOf(document.activeElement as HTMLButtonElement)
    if (at < 0) return
    // The columns, as laid out: the cards on the first one's line.
    const top = (c: HTMLElement): number => c.getBoundingClientRect().top
    const cols = cards.filter((c) => Math.abs(top(c) - top(cards[0])) < 2).length
    const next = gridStep(at, e.key, cards.map((c) => c.disabled), cols)
    if (next === null) return
    e.preventDefault()
    if (next < 0) return onTop?.()
    cards[next].focus()
    cards[next].scrollIntoView({ block: 'nearest', behavior: stillMotion() ? 'auto' : 'smooth' })
  }
  return (
    <div className="start-scroll min-h-0 w-full flex-1 overflow-y-auto">
      <div ref={grid} role="group" aria-label={label} onKeyDown={onKeyDown} className={cn('mx-auto grid w-full gap-3 px-8 pt-3 pb-10', narrow ? 'max-w-2xl grid-cols-2' : 'max-w-5xl grid-cols-3')}>
        {children}
      </div>
    </div>
  )
}
