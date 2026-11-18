// The catalogue's cards, as a store lays them out: a paywall, an onboarding, an app, an onboarding's filmstrip.
import { cn } from 'cn'
import { t } from '../../../../shared/i18n'
import { dayOf, genreName, ratingText, screensByFlow, type CatalogueAnalysis, type CatalogueGrid } from '../../../../shared/catalogue'
import { leadScreen, onboardingFacts, paywallFacts } from '../../../../shared/catalogueBrowse'
import { LiveShot, PhoneShot, Rail, StoreIcon } from '@/components/catalogue/catalogueParts'
import { ArrowRight } from '@/components/ui/icons'
import { Pressable } from '@/components/ui/pressable'
import { LiveCard } from '@/components/ui/scene'

/** Where a card leads: an app's page, on one of its grids. */
export type OpenAt = (analysis: number, grid?: number) => void

/** Under a capture: the app's icon and name, one grey line of facts — as Mobbin's gallery names a screen's app. */
function CardCaption({ a, facts }: { a: CatalogueAnalysis; facts: string }): React.JSX.Element {
  return (
    <span className="flex min-w-0 flex-col gap-1 px-0.5">
      <span className="flex min-w-0 items-center gap-2">
        <StoreIcon url={a.icon_url} size="xs" />
        <span className="cat-name truncate text-sm font-medium text-default">{a.name}</span>
      </span>
      {facts && <span className="truncate text-xs text-muted">{facts}</span>}
    </span>
  )
}

/**
 * A grid as a card: its leading capture in a phone's shape, the app under it and what the grid says in a line (a
 * paywall: how it closes, its trial; an onboarding: how many screens, when the account is asked). `wide`: a gallery's
 * card, its column's width; else a shelf's, 144 px. The capture is a living card: it lifts and lights under the pointer.
 */
export function GridCard({ a, grid, k, onOpen, wide = false }: { a: CatalogueAnalysis; grid: CatalogueGrid; k: number; onOpen: OpenAt; wide?: boolean }): React.JSX.Element {
  const shot = leadScreen(grid, a.screens)
  return (
    <Pressable onClick={() => onOpen(a.id, k)} className={cn('cat-card flex shrink-0 flex-col gap-2.5 text-left', wide ? 'w-full' : 'w-36')}>
      <LiveShot screen={shot} className="w-full" />
      <CardCaption a={a} facts={grid.kind === 'paywall' ? paywallFacts(grid) : onboardingFacts(grid)} />
    </Pressable>
  )
}

/** An app, as the Mac App Store lists one on a shelf, on a living card: its icon, its name, its category and its rating, the arrow coming under the pointer. */
export function AppTile({ a, onOpen }: { a: CatalogueAnalysis; onOpen: OpenAt }): React.JSX.Element {
  return (
    <LiveCard onClick={() => onOpen(a.id)} className="flex min-w-0 items-center gap-3 p-3">
      <StoreIcon url={a.icon_url} size="md" />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-sm font-medium text-default">{a.name}</span>
        <span className="truncate text-xs text-muted">{[a.category && genreName(a.category), ratingText(a.rating, a.ratings)].filter(Boolean).join(' · ')}</span>
        <span className="truncate text-xs text-faint">{[dayOf(a.captured_at), a.by_login && t('catalogue.by', { login: a.by_login })].filter(Boolean).join(' · ')}</span>
      </span>
      <ArrowRight className="scene-go size-4 shrink-0 text-default" aria-hidden />
    </LiveCard>
  )
}

/**
 * An onboarding as a filmstrip: the app and its facts on a line, then every screen in its order, sideways — the whole
 * walk read at a glance, on a rail; each screen rises a little under the pointer. A click anywhere opens it on the app's page.
 */
export function OnboardingStrip({ a, grid, k, onOpen }: { a: CatalogueAnalysis; grid: CatalogueGrid; k: number; onOpen: OpenAt }): React.JSX.Element {
  const screens = screensByFlow(a.screens).find((f) => f.flow === 'onboarding')?.screens ?? []
  return (
    <section className="flex min-w-0 flex-col gap-3 border-b border-subtle pb-6 last:border-b-0">
      <Pressable onClick={() => onOpen(a.id, k)} className="cat-card flex min-w-0 items-center gap-3 self-start rounded-control text-left">
        <StoreIcon url={a.icon_url} size="sm" />
        <span className="flex min-w-0 flex-col">
          <span className="cat-name truncate text-sm font-medium text-default">{a.name}</span>
          <span className="truncate text-xs text-muted">{onboardingFacts(grid)}</span>
        </span>
      </Pressable>
      <Rail gap="gap-2">
        {screens.map((s) => (
          <Pressable key={s.file} onClick={() => onOpen(a.id, k)} title={s.file} className="shrink-0 rounded-card outline-none">
            <PhoneShot screen={s} className="cat-lift w-28" />
          </Pressable>
        ))}
      </Rail>
    </section>
  )
}
