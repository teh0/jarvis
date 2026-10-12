import { RowGroup, EmptyRow, SettingsSection } from '@/components/design/settings'
import { t } from '../../shared/i18n'

/**
 * The budget page: what the agents cost, project by project. Only its place
 * in the rail for now; the content comes later.
 */
export default function Budget(): React.JSX.Element {
  return (
    <SettingsSection title={t('appSidebar.budget')}>
      <RowGroup>
        <EmptyRow>{t('budget.soon')}</EmptyRow>
      </RowGroup>
    </SettingsSection>
  )
}
