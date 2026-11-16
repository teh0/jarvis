// The pieces the catalogue's shelves, galleries and an app's page share: the store's icon, a capture in a phone's
// shape, a filter's chip, a shelf, why the catalogue can't be read.
import { cn } from 'cn'
import { t } from '../../../../shared/i18n'
import type { CatalogueScreen } from '../../../../shared/catalogue'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { Catalog, type LucideIcon } from '@/components/ui/icons'
import { Pressable } from '@/components/ui/pressable'
import { rowStates } from '@/components/ui/row'
import { SectionHeader } from '@/components/ui/section-header'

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

/** A filter's chip, as a property of a project's head (overviewParts.tsx): its word on a hairline; on, the selection plate (the kit's `rowStates`). */
export function FilterChip({ on, onClick, icon: Icon, children }: { on: boolean; onClick: () => void; icon?: LucideIcon; children: React.ReactNode }): React.JSX.Element {
  return (
    <Pressable
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        'flex h-7 shrink-0 items-center gap-1.5 rounded-control border px-2.5 text-xs whitespace-nowrap',
        rowStates(on),
        on ? 'border-strong' : 'border-subtle text-default hover:border-normal',
      )}
    >
      {Icon && <Icon className="size-3.5 text-muted" aria-hidden />}
      {children}
    </Pressable>
  )
}

/**
 * A shelf, as the App Store's: its title and how many, « Voir tout » at its right, then its cards in a row that scrolls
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
      <div className="-mx-5 flex gap-4 overflow-x-auto px-5 pb-2 [scrollbar-width:thin]">{children}</div>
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
