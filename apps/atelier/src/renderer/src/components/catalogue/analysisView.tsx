// One app of the catalogue, as the App Store's product page: who it is, its captures by flow, its grids, its market.
import { useEffect, useMemo, useRef, useState } from 'react'
import { t, type MessageKey } from '../../../../shared/i18n'
import { dayOf, genreKey, genreName, screensByFlow, withoutTitle, type CatalogueAnalysis } from '../../../../shared/catalogue'
import { leadScreen } from '../../../../shared/catalogueBrowse'
import { Prose } from '@/components/content/prose'
import { AppIcon } from '@/components/shell/appIcon'
import { PhoneShot, Rail, StoreIcon } from '@/components/catalogue/catalogueParts'
import { GridSection } from '@/components/catalogue/gridSection'
import { Button } from '@/components/ui/button'
import { ExternalLink, genreIcon } from '@/components/ui/icons'
import { MediaViewer, type Media } from '@/components/ui/media-viewer'
import { Pressable } from '@/components/ui/pressable'
import { PageHeader, SectionHeader } from '@/components/ui/section-header'
import { navigation } from '@/lib/navigation'

/** The flows the analysis walks, named on screen; another one keeps its own name. */
const FLOWS: Record<string, MessageKey> = { 'sign-up': 'catalogue.flow.signUp', onboarding: 'catalogue.flow.onboarding', paywall: 'catalogue.flow.paywall', core: 'catalogue.flow.core' }
const flowName = (flow: string): string => (FLOWS[flow] ? t(FLOWS[flow]) : flow)

/**
 * An analysis as a product page (veille 2026-11-15, the Mac App Store's): its head — the store's icon at 80, the name,
 * the seller, the store's link — over a strip of facts, each a value over its small word; then its captures, a strip per
 * flow that scrolls sideways; each grid beside its leading capture; its market in prose. Opened on a grid (`focus`, a
 * paywall's card), it scrolls to it. A capture opens them all in the app's one viewer. A page to read (Theo, 2026-11-18):
 * no ground nor entrance that holds it back — its head comes quickly, its strips scroll smoothly, a capture rises under
 * the pointer (catalogue.css).
 */
export function AnalysisView({ a, focus, onBack }: { a: CatalogueAnalysis; focus?: number; onBack: () => void }): React.JSX.Element {
  const [shown, setShown] = useState<number | null>(null)
  const page = useRef<HTMLDivElement>(null)
  const flows = useMemo(() => screensByFlow(a.screens), [a])
  const order = flows.flatMap((f) => f.screens)
  const media: Media[] = order.map((s) => {
    const alt = t('catalogue.screenAlt', { app: a.name, flow: flowName(s.flow), n: s.position })
    return { kind: 'image', src: s.url, alt, title: alt, caption: s.file }
  })
  const openFile = (file: string): void => {
    const k = order.findIndex((s) => s.file === file)
    if (k >= 0) setShown(k)
  }
  useEffect(() => {
    if (focus !== undefined) page.current?.querySelector(`[data-grid="${focus}"]`)?.scrollIntoView({ block: 'start' })
  }, [focus])

  return (
    <>
      <PageHeader
        size="shell"
        sub={
          <Pressable onClick={onBack} className="flex items-center gap-2 text-muted transition-colors duration-120 hover:text-default">
            <AppIcon app="catalogue" className="size-4" />
            {t('desktop.app.catalogue')}
          </Pressable>
        }
        title={a.name}
      />
      <div ref={page} className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        <div className="mx-auto flex w-full max-w-5xl min-w-0 flex-col gap-10 px-8 pt-8 pb-24">
          <ProductHead a={a} />
          <section className="flex min-w-0 flex-col gap-5">
            {flows.map((f) => (
              <div key={f.flow} className="flex min-w-0 flex-col gap-2">
                <h3 className="flex items-baseline gap-2 px-1 heading-sm text-default">
                  {flowName(f.flow)}
                  <span className="font-mono text-xs font-normal text-muted tabular-nums">{f.screens.length}</span>
                </h3>
                <Rail gap="gap-2" bleed={32}>
                  {f.screens.map((s) => (
                    <Pressable key={s.file} onClick={() => openFile(s.file)} title={s.file} aria-label={t('catalogue.openScreen', { n: s.position })} className="shrink-0 cursor-zoom-in rounded-card outline-none">
                      <PhoneShot screen={s} className="cat-lift w-32" />
                    </Pressable>
                  ))}
                </Rail>
              </div>
            ))}
          </section>
          {a.grids.map((g, k) => (
            <div key={k} data-grid={k} className="scroll-mt-6">
              <GridSection grid={g} title={gridTitle(a, k)} lead={leadScreen(g, a.screens)} onScreen={openFile} />
            </div>
          ))}
          {a.market && (
            <section className="flex flex-col gap-3">
              <SectionHeader>{t('catalogue.market')}</SectionHeader>
              <Prose text={withoutTitle(a.market)} wrapped className="max-w-[78ch] px-1" />
            </section>
          )}
        </div>
      </div>
      <MediaViewer items={media} index={shown} onIndex={setShown} />
    </>
  )
}

/** A grid's title: its kind, numbered when the analysis met several paywalls. */
function gridTitle(a: CatalogueAnalysis, k: number): string {
  const g = a.grids[k]
  if (g.kind === 'onboarding') return t('catalogue.grid.onboarding')
  const paywalls = a.grids.filter((x) => x.kind === 'paywall')
  return paywalls.length > 1 ? t('catalogue.grid.paywallN', { n: paywalls.indexOf(g) + 1 }) : t('catalogue.grid.paywall')
}

/**
 * The product page's head: the icon at 80, the name, the seller and category in grey, the store's page at the right;
 * under them the facts as the App Store's strip — each a value over its small grey word, a hairline between two. It comes
 * in under half a second: the icon appears, the name, then the facts one after the other.
 */
function ProductHead({ a }: { a: CatalogueAnalysis }): React.JSX.Element {
  const r = Number(a.rating)
  type Fact = { value: React.ReactNode; word: string }
  const facts = ([
    a.rating !== null && !Number.isNaN(r) && { value: r.toLocaleString('fr-FR', { maximumFractionDigits: 1 }), word: t('catalogue.fact.rating', { n: (a.ratings ?? 0).toLocaleString('fr-FR') }) },
    a.category && { value: <GenreGlyph genre={a.category} />, word: genreName(a.category) },
    a.version && { value: a.version, word: t('catalogue.fact.version') },
    a.captured_at && { value: dayOf(a.captured_at), word: a.by_login ? t('catalogue.fact.analysed', { login: a.by_login }) : '' },
    a.country && { value: a.country, word: a.device ?? '' },
  ] as (Fact | false | '' | null)[]).filter((f): f is Fact => !!f)
  return (
    <header className="flex flex-col gap-6">
      <div className="flex items-start gap-5">
        <span className="cat-head-icon shrink-0">
          <StoreIcon url={a.icon_url} size="lg" />
        </span>
        <div className="cat-head-name flex min-w-0 flex-1 flex-col gap-1 pt-1">
          <h1 className="heading-xl text-strong">{a.name}</h1>
          <p className="truncate text-sm text-muted">{a.seller}</p>
        </div>
        {a.url && (
          <Button variant="secondary" size="sm" onClick={() => a.url && navigation.current?.openUrl(a.url)}>
            <ExternalLink />
            {t('catalogue.store')}
          </Button>
        )}
      </div>
      <dl className="flex min-w-0 divide-x divide-subtle overflow-x-auto border-y border-subtle py-3">
        {facts.map((f, k) => (
          <div key={k} className="cat-fact flex min-w-32 flex-col-reverse items-center gap-0.5 px-4 text-center" style={{ '--k': k } as React.CSSProperties}>
            <dt className="truncate text-xs text-muted">{f.word}</dt>
            <dd className="truncate heading-md text-default">{f.value}</dd>
          </div>
        ))}
      </dl>
    </header>
  )
}

/** A category in the facts' strip, as the App Store draws it: its icon where the others have a value. */
function GenreGlyph({ genre }: { genre: string }): React.JSX.Element {
  const Icon = genreIcon(genreKey(genre))
  return <Icon className="size-6" aria-hidden />
}
