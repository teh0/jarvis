// The Catalogue tool: the apps the studio analysed on a phone (@app-analysis), read from the hosted catalogue.
import { useCallback, useEffect, useState } from 'react'
import { t } from '../../../../shared/i18n'
import { ratingText, type CatalogueApp, type CatalogueReply } from '../../../../shared/catalogue'
import { AppIcon } from '@/components/shell/appIcon'
import { ListGroup, ListPage, ListRow } from '@/components/shell/listPage'
import { AnalysisView } from '@/components/catalogue/analysisView'
import { CatalogueTrouble, StoreIcon } from '@/components/catalogue/catalogueParts'
import { EmptyState } from '@/components/ui/empty-state'
import { Catalog } from '@/components/ui/icons'

/**
 * The catalogue as a list, the template of a project's missions (listPage.tsx): every app with its latest analysis,
 * grouped by its store category, filtered by name; a click opens its analysis on the same page, a step of the
 * breadcrumb. Read once on opening, again on « Réessayer »: the catalogue moves when someone publishes.
 */
export function CatalogueView(): React.JSX.Element {
  const [reply, setReply] = useState<CatalogueReply<CatalogueApp[]> | null>(null)
  const [filter, setFilter] = useState('')
  const [open, setOpen] = useState<number | null>(null)
  const read = useCallback(() => {
    setReply(null)
    void window.atelier.catalogue.apps().then(setReply).catch(() => setReply({ ok: false, reason: 'network' }))
  }, [])
  useEffect(read, [read])

  if (open !== null) return <AnalysisView id={open} onBack={() => setOpen(null)} />
  const apps = reply?.ok ? reply.data : []
  const words = filter.trim().toLowerCase()
  const shown = apps.filter((a) => a.name.toLowerCase().includes(words))
  const categories = [...new Set(shown.map((a) => a.category ?? ''))].sort((a, b) => (a && b ? a.localeCompare(b) : a ? -1 : 1))
  return (
    <ListPage mark={<AppIcon app="catalogue" />} title={t('desktop.app.catalogue')} project="" count={apps.length} filter={filter} onFilter={setFilter}>
      {reply === null && <p className="px-2.5 py-3 text-sm text-muted">{t('catalogue.reading')}</p>}
      {reply && !reply.ok && <CatalogueTrouble reason={reply.reason} onRetry={read} />}
      {reply?.ok && apps.length === 0 && <EmptyState icon={Catalog}>{t('catalogue.empty')}</EmptyState>}
      {apps.length > 0 && shown.length === 0 && <EmptyState inline className="px-2.5 pt-space-sm">{t('catalogue.noMatch')}</EmptyState>}
      {categories.map((c) => {
        const of = shown.filter((a) => (a.category ?? '') === c)
        return (
          <ListGroup key={c} label={c || t('catalogue.noCategory')} count={of.length}>
            {of.map((a) => (
              <ListRow
                key={a.id}
                mark={<StoreIcon url={a.icon_url} />}
                title={a.name}
                sub={[a.seller, ratingText(a.rating, a.ratings)].filter(Boolean).join(' · ')}
                trailing={a.by_login && <span className="font-mono text-xs text-muted">{t('catalogue.by', { login: a.by_login })}</span>}
                date={a.captured_at ?? undefined}
                onClick={() => setOpen(a.analysis_id)}
              />
            ))}
          </ListGroup>
        )
      })}
    </ListPage>
  )
}
