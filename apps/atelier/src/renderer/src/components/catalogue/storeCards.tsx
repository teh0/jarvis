// The catalogue's cards, as a store lays them out: a paywall, an onboarding, an app, an onboarding's filmstrip.
import { cn } from 'cn'
import { t } from '../../../../shared/i18n'
import { dayOf, genreName, ratingText, screensByFlow, type CatalogueAnalysis, type CatalogueGrid } from '../../../../shared/catalogue'
import { leadScreen, onboardingFacts, paywallFacts } from '../../../../shared/catalogueBrowse'
import { PhoneShot, StoreIcon } from '@/components/catalogue/catalogueParts'
import { Pressable } from '@/components/ui/pressable'

/** Where a card leads: an app's page, on one of its grids. */
export type OpenAt = (analysis: number, grid?: number) => void

/** Under a capture: the app's icon and name, one grey line of facts — as Mobbin's gallery names a screen's app. */
function CardCaption({ a, facts }: { a: CatalogueAnalysis; facts: string }): React.JSX.Element {
  return (
    <span className="flex min-w-0 flex-col gap-1 px-0.5">
      <span className="flex min-w-0 items-center gap-2">
        <StoreIcon url={a.icon_url} size="xs" />
        <span className="truncate text-sm font-medium text-default">{a.name}</span>
      </span>
      {facts && <span className="truncate text-xs text-muted">{facts}</span>}
    </span>
  )
}

/**
 * A grid as a card: its leading capture in a phone's shape, the app under it and what the grid says in a line (a
 * paywall: how it closes, its trial; an onboarding: how many screens, when the account is asked). `wide`: a gallery's
 * card, its column's width; else a shelf's, 144 px.
 */
export function GridCard({ a, grid, k, onOpen, wide = false }: { a: CatalogueAnalysis; grid: CatalogueGrid; k: number; onOpen: OpenAt; wide?: boolean }): React.JSX.Element {
  const shot = leadScreen(grid, a.screens)
  return (
    <Pressable onClick={() => onOpen(a.id, k)} className={cn('group flex shrink-0 flex-col gap-2.5 text-left outline-none', wide ? 'w-full' : 'w-36')}>
      <PhoneShot screen={shot} className="w-full transition-colors duration-120 group-hover:border-strong group-focus-visible:border-strong" />
      <CardCaption a={a} facts={grid.kind === 'paywall' ? paywallFacts(grid) : onboardingFacts(grid)} />
    </Pressable>
  )
}

/** An app, as the Mac App Store lists one on a shelf: its icon, its name, its category and its rating. */
export function AppTile({ a, onOpen }: { a: CatalogueAnalysis; onOpen: OpenAt }): React.JSX.Element {
  return (
    <Pressable onClick={() => onOpen(a.id)} className="flex min-w-0 items-center gap-3 rounded-control p-2 text-left transition-colors duration-120 hover:bg-hover">
      <StoreIcon url={a.icon_url} size="md" />
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-sm font-medium text-default">{a.name}</span>
        <span className="truncate text-xs text-muted">{[a.category && genreName(a.category), ratingText(a.rating, a.ratings)].filter(Boolean).join(' · ')}</span>
        <span className="truncate text-xs text-faint">{[dayOf(a.captured_at), a.by_login && t('catalogue.by', { login: a.by_login })].filter(Boolean).join(' · ')}</span>
      </span>
    </Pressable>
  )
}

/**
 * An onboarding as a filmstrip: the app and its facts on a line, then every screen in its order, sideways — the whole
 * walk read at a glance. A click anywhere opens it on the app's page.
 */
export function OnboardingStrip({ a, grid, k, onOpen }: { a: CatalogueAnalysis; grid: CatalogueGrid; k: number; onOpen: OpenAt }): React.JSX.Element {
  const screens = screensByFlow(a.screens).find((f) => f.flow === 'onboarding')?.screens ?? []
  return (
    <section className="flex min-w-0 flex-col gap-3 border-b border-subtle pb-6 last:border-b-0">
      <Pressable onClick={() => onOpen(a.id, k)} className="flex min-w-0 items-center gap-3 self-start rounded-control text-left outline-none hover:text-strong">
        <StoreIcon url={a.icon_url} size="sm" />
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-sm font-medium text-default">{a.name}</span>
          <span className="truncate text-xs text-muted">{onboardingFacts(grid)}</span>
        </span>
      </Pressable>
      <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-2 [scrollbar-width:thin]">
        {screens.map((s) => (
          <Pressable key={s.file} onClick={() => onOpen(a.id, k)} title={s.file} className="group shrink-0 outline-none">
            <PhoneShot screen={s} className="w-28 transition-colors duration-120 group-hover:border-strong" />
          </Pressable>
        ))}
      </div>
    </section>
  )
}
