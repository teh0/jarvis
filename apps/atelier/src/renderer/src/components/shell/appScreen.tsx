// A screen of Jarvis that belongs to no project, in the main area.
import { t } from '../../../../shared/i18n'
import { AppIcon } from '@/components/shell/appIcon'
import { ChartBar } from '@/components/ui/icons'
import Trash from '@/components/shell/trash'
import { EmptyState } from '@/components/ui/empty-state'
import { KitPage } from '@/components/ui/kit-page'
import { PageHeader } from '@/components/ui/section-header'

/** A screen of Jarvis that belongs to no project: the trash, the consumption. */
export function AppScreen({ app }: { app: 'trash' | 'consumption' | 'kit' }): React.JSX.Element {
  return (
    <>
      <PageHeader size="shell" mark={<AppIcon app={app} />} title={t(`desktop.app.${app}`)} />
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        {app === 'trash' ? <Trash /> : app === 'kit' ? <KitPage /> : <EmptyState icon={ChartBar}>{t('desktop.tokens.soon')}</EmptyState>}
      </div>
    </>
  )
}
