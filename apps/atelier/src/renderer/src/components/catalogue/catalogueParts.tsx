// The pieces the catalogue's shelves, galleries and an app's page share: the store's icon, a capture in a phone's
// shape, a filter's chip, a rail that scrolls sideways, a shelf, why the catalogue can't be read.
import { useEffect, useRef } from 'react'
import { cn } from 'cn'
import { t } from '../../../../shared/i18n'
import type { CatalogueScreen } from '../../../../shared/catalogue'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { Catalog, ChevronLeft, ChevronRight, type LucideIcon } from '@/components/ui/icons'
import { Pressable } from '@/components/ui/pressable'
import { rowStates } from '@/components/ui/row'
import { CardLight, useCardLight } from '@/components/ui/scene'
import { SectionHeader } from '@/components/ui/section-header'
import './catalogue.css'

const ICON = { xs: 'size-5 rounded-xs', sm: 'size-8 rounded-control', md: 'size-12 rounded-card', lg: 'size-20 rounded-card' } as const

/** An app's icon from its store page; its square's place kept while it loads. */
export function StoreIcon({ url, size = 'sm' }: { url: string | null; size?: keyof typeof ICON }): React.JSX.Element {
  const box = cn(ICON[size], 'shrink-0 border border-muted bg-input')
  return url ? <img src={url} alt="" draggable={false} className={box} /> : <span className={box} />
}

/**
 * A capture in a phone's shape, as Mobbin's galleries and the App Store's screenshots show them: its corners rounded,
 * a hairline round it, its top kept when the shape crops it. `className` gives its width.
 */
export function PhoneShot({ screen, alt = '', className }: { screen: CatalogueScreen | null; alt?: string; className?: string }): React.JSX.Element {
  return (
    <span className={cn('block aspect-[9/19.5] shrink-0 overflow-hidden rounded-card border border-muted bg-input', className)}>
      {screen && <img src={screen.url} alt={alt} loading="lazy" draggable={false} className="size-full object-cover object-top" />}
    </span>
  )
}

/**
 * A capture as a living card (ui/scene.tsx): under the pointer a light follows it across the screen, its rim lights
 * near it, it leans a little towards it; with its card (`cat-card`) under the pointer or a keyboard's focus, it lifts.
 */
export function LiveShot({ screen, className }: { screen: CatalogueScreen | null; className?: string }): React.JSX.Element {
  const light = useCardLight<HTMLSpanElement>()
  return (
    <span ref={light.face} onPointerMove={light.onPointerMove} onPointerLeave={light.onPointerLeave} className={cn('scene-card cat-shot block aspect-[9/19.5] shrink-0 bg-input', className)}>
      {screen && <img src={screen.url} alt="" loading="lazy" draggable={false} className="size-full object-cover object-top" />}
      <CardLight />
    </span>
  )
}

/** A filter's chip, as a property of a project's head (overviewParts.tsx): its word on a hairline; on, the selection plate (the kit's `rowStates`). */
export function FilterChip({ on, onClick, icon: Icon, children }: { on: boolean; onClick: () => void; icon?: LucideIcon; children: React.ReactNode }): React.JSX.Element {
  return (
    <Pressable
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        'cat-chip flex h-7 shrink-0 items-center gap-1.5 rounded-control border px-2.5 text-xs whitespace-nowrap',
        rowStates(on),
        on ? 'border-strong' : 'border-subtle text-default hover:border-normal',
      )}
    >
      {Icon && <Icon className={cn('size-3.5', on ? 'text-default' : 'text-muted')} aria-hidden />}
      {children}
    </Pressable>
  )
}

/** How much of a rail one arrow scrolls: most of what shows, so the card cut at the edge stays in view. */
const PAGE_SHARE = 0.8

/**
 * A row that scrolls sideways, as the App Store's shelves: smoothly, its cards settling on their edge, its sides fading
 * where more lies beyond (`data-more`), and, under the pointer, an arrow on each side that has more — a click turns most
 * of a page. The arrows stay out of the keyboard's way: a card reached by Tab scrolls itself into view.
 */
/** `bleed`: how far, in px, the rail runs past its column on each side (its negative margin), its first card set on the column. */
export function Rail({ gap = 'gap-4', bleed = 20, className, children }: { gap?: string; bleed?: number; className?: string; children: React.ReactNode }): React.JSX.Element {
  const box = useRef<HTMLDivElement>(null)
  const frame = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = box.current
    const holder = frame.current
    if (!el || !holder) return
    const mark = (): void => {
      const start = el.scrollLeft > 4
      const end = el.scrollLeft + el.clientWidth < el.scrollWidth - 4
      holder.dataset.more = start && end ? 'both' : start ? 'start' : end ? 'end' : 'none'
    }
    mark()
    el.addEventListener('scroll', mark, { passive: true })
    const watch = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(mark)
    watch?.observe(el)
    return () => (el.removeEventListener('scroll', mark), watch?.disconnect())
  }, [])
  const turn = (side: -1 | 1): void => box.current?.scrollBy({ left: side * box.current.clientWidth * PAGE_SHARE, behavior: 'smooth' })
  return (
    <div ref={frame} className={cn('cat-rail relative', className)} data-more="none" style={{ '--bleed': `${bleed}px` } as React.CSSProperties}>
      <div ref={box} className={cn('cat-rail-track flex overflow-x-auto pt-1.5 pb-2', gap)}>
        {children}
      </div>
      <Pressable tabIndex={-1} aria-hidden onClick={() => turn(-1)} className="cat-rail-arrow" data-side="start">
        <ChevronLeft className="size-4" />
      </Pressable>
      <Pressable tabIndex={-1} aria-hidden onClick={() => turn(1)} className="cat-rail-arrow" data-side="end">
        <ChevronRight className="size-4" />
      </Pressable>
    </div>
  )
}

/**
 * A shelf, as the App Store's: its title and how many, « Voir tout » at its right, then its cards on a rail that scrolls
 * sideways, the next one cut at the edge so the row says it goes on.
 */
export function Shelf({ title, count, onAll, children }: { title: string; count: number; onAll: () => void; children: React.ReactNode }): React.JSX.Element {
  return (
    <section className="flex min-w-0 flex-col gap-3">
      <SectionHeader
        count={count}
        action={
          <Button variant="link" size="sm" onClick={onAll}>
            {t('catalogue.seeAll')}
          </Button>
        }
      >
        {title}
      </SectionHeader>
      <Rail>{children}</Rail>
    </section>
  )
}

/** Why the catalogue can't be read — `gh` not connected, an account outside the studio, no answer —, and trying again. */
export function CatalogueTrouble({ reason, onRetry }: { reason: 'gh' | 'member' | 'network'; onRetry: () => void }): React.JSX.Element {
  return (
    <EmptyState
      icon={Catalog}
      action={
        <Button variant="secondary" size="sm" onClick={onRetry}>
          {t('catalogue.retry')}
        </Button>
      }
    >
      {t(`catalogue.trouble.${reason}`)}
    </EmptyState>
  )
}
