import { RowGroup, EmptyRow } from '@/components/design/settings'
import { t } from '../../../shared/i18n'

/** A step another ticket builds: it is in the rail, and says so. */
export default function SoonStep(): React.JSX.Element {
  return (
    <RowGroup>
      <EmptyRow>{t('setup.soon')}</EmptyRow>
    </RowGroup>
  )
}
