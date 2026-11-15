// A screen of Jarvis that belongs to no project, in the main area.
import { t } from '../../../../shared/i18n'
import { AppIcon } from '@/components/shell/appIcon'
import { ChartBar } from '@/components/ui/icons'
import { EmptyState } from '@/components/ui/empty-state'
import { KitPage } from '@/components/ui/kit-page'
import { PageHeader } from '@/components/ui/section-header'
import { GitView } from '@/components/shell/gitView'
import { CatalogueView } from '@/components/catalogue/catalogueView'

/** A screen of Jarvis that belongs to no project: the consumption, git across the projects, the studio's catalogue. */
export function AppScreen({ app }: { app: 'consumption' | 'kit' | 'git' | 'catalogue' }): React.JSX.Element {
  // The catalogue draws its own head: an app opened in it is a step of its breadcrumb.
  if (app === 'catalogue') return <CatalogueView />
  return (
    <>
      <PageHeader size="shell" mark={<AppIcon app={app} />} title={t(`desktop.app.${app}`)} />
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        {app === 'git' ? <GitView /> : app === 'kit' ? <KitPage /> : <EmptyState icon={ChartBar}>{t('desktop.tokens.soon')}</EmptyState>}
      </div>
    </>
  )
}
