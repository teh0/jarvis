// A screen of Jarvis that belongs to no project, in the main area.
import { t } from '../../../../shared/i18n'
import { AppIcon } from '@/components/shell/appIcon'
import { ChartBar } from '@/components/ui/icons'
import Trash from '@/components/shell/trash'
import { EmptyState } from '@/components/ui/empty-state'
import { KitPage } from '@/components/ui/kit-page'
import { useState } from 'react'
import { Tabs } from '@/components/ui/tabs'
import { LivePrototype } from '@/components/setup/live/livePrototype'
import { PageHeader } from '@/components/ui/section-header'

/** A screen of Jarvis that belongs to no project: the trash, the consumption. */
export function AppScreen({ app }: { app: 'trash' | 'consumption' | 'kit' }): React.JSX.Element {
  // The kit holds, for now, the prototype of a project's creation (feat/creation-vivante): judged here before it is wired.
  const [kit, setKit] = useState<'proto' | 'kit'>('proto')
  if (app === 'kit' && kit === 'proto')
    return (
      <>
        <PageHeader size="shell" mark={<AppIcon app={app} />} title={t(`desktop.app.${app}`)} />
        <Tabs className="px-4 py-2" label={t('desktop.app.kit')} value={kit} onChange={setKit} tabs={[{ id: 'proto', name: t('proto.tab') }, { id: 'kit', name: t('proto.kitTab') }]} />
        <div className="flex min-h-0 flex-1 flex-col">
          <LivePrototype />
        </div>
      </>
    )
  return (
    <>
      <PageHeader size="shell" mark={<AppIcon app={app} />} title={t(`desktop.app.${app}`)} />
      {app === 'kit' && <Tabs className="px-4 py-2" label={t('desktop.app.kit')} value={kit} onChange={setKit} tabs={[{ id: 'proto', name: t('proto.tab') }, { id: 'kit', name: t('proto.kitTab') }]} />}
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        {app === 'trash' ? <Trash /> : app === 'kit' ? <KitPage /> : <EmptyState icon={ChartBar}>{t('desktop.tokens.soon')}</EmptyState>}
      </div>
    </>
  )
}
