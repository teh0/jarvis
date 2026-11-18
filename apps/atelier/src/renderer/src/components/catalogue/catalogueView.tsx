// The Catalogue tool: the apps the studio analysed on a phone (@app-analysis), laid out as a store.
import { useCallback, useEffect, useState } from 'react'
import { cn } from 'cn'
import { t } from '../../../../shared/i18n'
import { genreKey, genreName, type CatalogueAnalysis, type CatalogueReply } from '../../../../shared/catalogue'
import { keeps, tagLabel, topTags } from '../../../../shared/catalogueBrowse'
import { AppIcon } from '@/components/shell/appIcon'
import { ListPage } from '@/components/shell/listPage'
import { AnalysisView } from '@/components/catalogue/analysisView'
import { CatalogueTrouble, FilterChip, Shelf } from '@/components/catalogue/catalogueParts'
import { AppTile, GridCard, OnboardingStrip, type OpenAt } from '@/components/catalogue/storeCards'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { genreIcon } from '@/components/ui/icons'
import { Scene, SceneBlock, SceneTitle, stillMotion } from '@/components/ui/scene'
import { Tabs } from '@/components/ui/tabs'

type Segment = 'all' | 'paywalls' | 'onboardings' | 'apps'
const SEGMENTS: Segment[] = ['all', 'paywalls', 'onboardings', 'apps']
/** How long the store's entrance lasts once the catalogue is read: after it, a segment's shelves arrive at once. */
const ENTRANCE_MS = 1400

/**
 * Every app with its latest analysis whole: the list, then each analysis — their captures' links signed for an hour.
 * An analysis that can't be read is left out; the list itself failing says why.
 */
function useCatalogue(): { reply: CatalogueReply<CatalogueAnalysis[]> | null; read: () => void } {
  const [reply, setReply] = useState<CatalogueReply<CatalogueAnalysis[]> | null>(null)
  const read = useCallback(() => {
    setReply(null)
    void (async () => {
      const apps = await window.atelier.catalogue.apps()
      if (!apps.ok) return setReply(apps)
      const all = await Promise.all(apps.data.map((a) => window.atelier.catalogue.analysis(a.analysis_id)))
      setReply({ ok: true, data: all.flatMap((r) => (r.ok ? [r.data] : [])) })
    })().catch(() => setReply({ ok: false, reason: 'network' }))
  }, [])
  useEffect(read, [read])
  return { reply, read }
}

/**
 * The catalogue as a store (Theo, 2026-11-15: « une disposition App Store où on peut voir les paywalls, les onboardings,
 * les apps complètes »; veille: the App Store's shelves and product page, Mobbin's galleries). Under its head, the
 * segments — Tout, Paywalls, Onboardings, Apps — and the chips: the tags most grids share, said in French, and the
 * store categories, each with its icon. « Tout » is two shelves — the apps, small beside the captures, have their own segment (Theo, 2026-11-16); « Paywalls » a gallery of their first captures; « Onboardings » a
 * filmstrip per app; « Apps » the apps as tiles. Any card opens the app's page, on its grid when it is one. A scene
 * (ui/scene.tsx; Theo, 2026-11-18: the life from motion, not colours): its title writes itself, the segments and the chips
 * come, then the shelves rise one after the other; the captures and the apps are living cards; another segment arrives
 * as a page does, the segments' plate sliding to it.
 */
export function CatalogueView(): React.JSX.Element {
  const { reply, read } = useCatalogue()
  const [segment, setSegment] = useState<Segment>('all')
  const [words, setWords] = useState('')
  const [tags, setTags] = useState<string[]>([])
  const [category, setCategory] = useState<string | null>(null)
  const [open, setOpen] = useState<{ id: number; grid?: number } | null>(null)
  // The entrance plays once, as the catalogue comes; after it, what changes arrives on its own.
  const [settled, setSettled] = useState(stillMotion)
  const loaded = reply !== null
  useEffect(() => {
    if (!loaded || settled) return
    const timer = setTimeout(() => setSettled(true), ENTRANCE_MS)
    return () => clearTimeout(timer)
  }, [loaded, settled])

  const all = reply?.ok ? reply.data : []
  const shown = open && all.find((a) => a.id === open.id)
  if (shown) return <AnalysisView a={shown} focus={open?.grid} onBack={() => setOpen(null)} />

  const openAt: OpenAt = (id, grid) => setOpen({ id, grid })
  const kept = all.filter((a) => keeps(a, { words, category, tags }))
  const kind = segment === 'paywalls' ? 'paywall' : segment === 'onboardings' ? 'onboarding' : null
  const chips = [...new Set([...tags, ...topTags(all, kind)])]
  const categories = [...new Set(all.map((a) => a.category).filter((c): c is string => !!c))].sort()
  const toggle = (tag: string): void => setTags(tags.includes(tag) ? tags.filter((x) => x !== tag) : [...tags, tag])
  const grids = (k: 'paywall' | 'onboarding'): { a: CatalogueAnalysis; i: number }[] => kept.flatMap((a) => a.grids.flatMap((g, i) => (g.kind === k ? [{ a, i }] : [])))
  const filtered = !!(words.trim() || category || tags.length)
  // How many each segment holds under the filter: its tab says it, as the App Store's « Voir tout » leads to them.
  const counts: Record<Segment, number | undefined> = { all: undefined, paywalls: grids('paywall').length, onboardings: grids('onboarding').length, apps: kept.length }

  const shelf = (k: 'paywall' | 'onboarding'): React.ReactNode =>
    grids(k).map(({ a, i }) => <GridCard key={`${a.id}-${i}`} a={a} grid={a.grids[i]} k={i} onOpen={openAt} />)

  return (
    <ListPage mark={<AppIcon app="catalogue" />} title={t('desktop.app.catalogue')} project="" count={all.length} filter={words} onFilter={setWords}>
      <Scene entrance={!settled} className="cat-scene -mx-3 flex min-w-0 flex-col">
        <div className="mx-auto flex w-full max-w-page min-w-0 flex-col gap-8 px-5 pt-8 pb-24">
        <header className="flex flex-col gap-2">
          <SceneTitle text={t('catalogue.hero.title')} typing={!settled} />
          <p className="scene-lead text-md text-muted">{t('catalogue.hero.lead')}</p>
        </header>
        {reply === null && <p className="px-0.5 text-sm text-muted">{t('catalogue.reading')}</p>}
        {reply && !reply.ok && <CatalogueTrouble reason={reply.reason} onRetry={read} />}
        {reply?.ok && all.length === 0 && <EmptyState art="capture">{t('catalogue.empty')}</EmptyState>}
        {all.length > 0 && (
          <>
            <SceneBlock index={0} className="flex min-w-0 flex-col gap-3">
              <Tabs tabs={SEGMENTS.map((id) => ({ id, name: t(`catalogue.segment.${id}`), count: counts[id] }))} value={segment} onChange={setSegment} label={t('catalogue.segment.label')} glide />
              <div role="group" aria-label={t('catalogue.filters')} className="flex flex-wrap items-center gap-1.5">
                {categories.map((c) => (
                  <FilterChip key={c} on={category === c} onClick={() => setCategory(category === c ? null : c)} icon={genreIcon(genreKey(c))}>
                    {genreName(c)}
                  </FilterChip>
                ))}
                <span className="mx-1 h-4 w-px bg-subtle" aria-hidden />
                {chips.map((tag) => (
                  <FilterChip key={tag} on={tags.includes(tag)} onClick={() => toggle(tag)}>
                    {tagLabel(tag)}
                  </FilterChip>
                ))}
                {filtered && (
                  <Button variant="link" size="sm" onClick={() => (setTags([]), setCategory(null), setWords(''))}>
                    {t('catalogue.clearFilters')}
                  </Button>
                )}
              </div>
            </SceneBlock>
            {/* Another segment arrives as a page does; the first one rises with the entrance. */}
            <div key={segment} className={cn('flex min-w-0 flex-col gap-8', settled && 'scene-arrive-page')}>
              {kept.length === 0 && <EmptyState inline>{t('catalogue.nothingKept')}</EmptyState>}
              {kept.length > 0 && segment === 'all' && (
                <>
                  <SceneBlock index={1}>
                    <Shelf title={t('catalogue.segment.paywalls')} count={grids('paywall').length} onAll={() => setSegment('paywalls')}>
                      {shelf('paywall')}
                    </Shelf>
                  </SceneBlock>
                  <SceneBlock index={2}>
                    <Shelf title={t('catalogue.segment.onboardings')} count={grids('onboarding').length} onAll={() => setSegment('onboardings')}>
                      {shelf('onboarding')}
                    </Shelf>
                  </SceneBlock>
                </>
              )}
              {kept.length > 0 && segment === 'paywalls' && (
                <SceneBlock index={1} className="grid grid-cols-[repeat(auto-fill,minmax(10rem,1fr))] gap-x-4 gap-y-6">
                  {grids('paywall').map(({ a, i }) => <GridCard key={`${a.id}-${i}`} a={a} grid={a.grids[i]} k={i} onOpen={openAt} wide />)}
                </SceneBlock>
              )}
              {kept.length > 0 && segment === 'onboardings' && (
                <SceneBlock index={1} className="flex min-w-0 flex-col gap-6">
                  {grids('onboarding').map(({ a, i }) => <OnboardingStrip key={`${a.id}-${i}`} a={a} grid={a.grids[i]} k={i} onOpen={openAt} />)}
                </SceneBlock>
              )}
              {kept.length > 0 && segment === 'apps' && (
                <SceneBlock index={1} className="grid grid-cols-[repeat(auto-fill,minmax(16rem,1fr))] gap-3">
                  {kept.map((a) => <AppTile key={a.id} a={a} onOpen={openAt} />)}
                </SceneBlock>
              )}
            </div>
          </>
        )}
        </div>
      </Scene>
    </ListPage>
  )
}
