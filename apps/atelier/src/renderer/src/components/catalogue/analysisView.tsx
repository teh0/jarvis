// One app of the catalogue: its analysis whole — who it is, its market, its grids, its screenshots.
import { useCallback, useEffect, useMemo, useState } from 'react'
import { t, type MessageKey } from '../../../../shared/i18n'
import { dayOf, ratingText, screensByFlow, withoutTitle, type CatalogueAnalysis, type CatalogueReply, type CatalogueScreen } from '../../../../shared/catalogue'
import { Prose } from '@/components/content/prose'
import { AppIcon } from '@/components/shell/appIcon'
import { CatalogueTrouble, StoreIcon } from '@/components/catalogue/catalogueParts'
import { GridSection } from '@/components/catalogue/gridSection'
import { Button } from '@/components/ui/button'
import { ExternalLink } from '@/components/ui/icons'
import { MediaViewer, type Media } from '@/components/ui/media-viewer'
import { Facts } from '@/components/ui/misc'
import { Pressable } from '@/components/ui/pressable'
import { PageHeader, SectionHeader } from '@/components/ui/section-header'
import { navigation } from '@/lib/navigation'

/** The flows the analysis walks, named on screen; another one keeps its own name. */
const FLOWS: Record<string, MessageKey> = { 'sign-up': 'catalogue.flow.signUp', onboarding: 'catalogue.flow.onboarding', paywall: 'catalogue.flow.paywall', core: 'catalogue.flow.core' }
const flowName = (flow: string): string => (FLOWS[flow] ? t(FLOWS[flow]) : flow)

/**
 * An analysis as a page one reads, as a project's overview (overview.tsx): its head — the store's icon, the name, its
 * facts —, its market in prose, each grid with its three summary lines and its fields, then its screenshots by flow,
 * phone-shaped; a screenshot, or a field's « 2 captures », opens them in the app's one viewer, from where ← → walks
 * through all of them. Read on opening: the screenshots' links are signed for an hour.
 */
export function AnalysisView({ id, onBack }: { id: number; onBack: () => void }): React.JSX.Element {
  const [reply, setReply] = useState<CatalogueReply<CatalogueAnalysis> | null>(null)
  const [shown, setShown] = useState<number | null>(null)
  const read = useCallback(() => {
    setReply(null)
    void window.atelier.catalogue.analysis(id).then(setReply).catch(() => setReply({ ok: false, reason: 'network' }))
  }, [id])
  useEffect(read, [read])

  const a = reply?.ok ? reply.data : null
  const flows = useMemo(() => screensByFlow(a?.screens ?? []), [a])
  // Every screenshot in the order of the page, for the viewer's ← →.
  const order = flows.flatMap((f) => f.screens)
  const media: Media[] = order.map((s) => {
    const alt = t('catalogue.screenAlt', { app: a?.name ?? '', flow: flowName(s.flow), n: s.position })
    return { kind: 'image', src: s.url, alt, title: alt, caption: s.file }
  })
  const openFile = (file: string): void => {
    const k = order.findIndex((s) => s.file === file)
    if (k >= 0) setShown(k)
  }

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
        title={a?.name ?? ''}
      />
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        {reply === null && <p className="px-8 py-6 text-sm text-muted">{t('catalogue.reading')}</p>}
        {reply && !reply.ok && <CatalogueTrouble reason={reply.reason} onRetry={read} />}
        {a && (
          <div className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-8 pt-8 pb-24">
            <AnalysisHead a={a} />
            {a.market && (
              <section className="flex flex-col gap-3">
                <SectionHeader>{t('catalogue.market')}</SectionHeader>
                <Prose text={withoutTitle(a.market)} wrapped className="max-w-[78ch] px-1" />
              </section>
            )}
            {a.grids.map((g, k) => (
              <GridSection key={k} grid={g} title={gridTitle(a, k)} onScreen={openFile} />
            ))}
            {flows.length > 0 && (
              <section className="flex flex-col gap-3">
                <SectionHeader count={order.length}>{t('catalogue.screens')}</SectionHeader>
                {flows.map((f) => (
                  <FlowScreens key={f.flow} name={flowName(f.flow)} screens={f.screens} onOpen={openFile} />
                ))}
              </section>
            )}
          </div>
        )}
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

/** Who the app is, as a project's head: its store icon at 48, its name, its facts in mono, its store page at its right. */
function AnalysisHead({ a }: { a: CatalogueAnalysis }): React.JSX.Element {
  return (
    <header className="flex items-start gap-4">
      <StoreIcon url={a.icon_url} size="lg" />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <h1 className="heading-lg text-strong">{a.name}</h1>
        <p className="truncate text-sm text-muted">{[a.seller, a.category, ratingText(a.rating, a.ratings)].filter(Boolean).join(' · ')}</p>
        <Facts
          className="mt-1 flex-wrap"
          items={[a.version && t('catalogue.version', { version: a.version }), a.country, a.device, dayOf(a.captured_at), a.by_login && t('catalogue.by', { login: a.by_login })]}
        />
      </div>
      {a.url && (
        <Button variant="secondary" size="sm" onClick={() => a.url && navigation.current?.openUrl(a.url)}>
          <ExternalLink />
          {t('catalogue.store')}
        </Button>
      )}
    </header>
  )
}

/** A flow's screenshots: its name and how many, then a thumbnail each, phone-shaped, in their order. */
function FlowScreens({ name, screens, onOpen }: { name: string; screens: CatalogueScreen[]; onOpen: (file: string) => void }): React.JSX.Element {
  return (
    <div className="flex flex-col gap-2 pt-1">
      <h4 className="flex items-baseline gap-2 px-1 text-xs font-medium text-muted">
        {name}
        <span className="font-mono font-normal text-faint tabular-nums">{screens.length}</span>
      </h4>
      <ul className="flex flex-wrap gap-2 px-1">
        {screens.map((s) => (
          <li key={s.file}>
            <Pressable
              onClick={() => onOpen(s.file)}
              aria-label={t('catalogue.openScreen', { n: s.position })}
              title={s.file}
              className="block w-24 cursor-zoom-in overflow-hidden rounded-control border border-muted bg-input outline-none transition-colors duration-120 hover:border-strong focus-visible:ring-2 focus-visible:ring-focus"
            >
              <img src={s.url} alt="" loading="lazy" draggable={false} className="aspect-[9/19.5] w-full object-cover object-top" />
            </Pressable>
          </li>
        ))}
      </ul>
    </div>
  )
}
