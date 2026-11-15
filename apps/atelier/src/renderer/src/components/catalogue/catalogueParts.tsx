// The pieces the catalogue's list and an app's page share: the store's icon, why the catalogue can't be read.
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { Catalog } from '@/components/ui/icons'

/** An app's icon from its store page, at the size of the row's mark; its square's place kept while it loads. */
export function StoreIcon({ url, size = 'sm' }: { url: string | null; size?: 'sm' | 'lg' }): React.JSX.Element {
  const box = size === 'lg' ? 'size-12 rounded-card' : 'size-8 rounded-control'
  return url ? <img src={url} alt="" draggable={false} className={`${box} shrink-0 border border-muted bg-input`} /> : <span className={`${box} shrink-0 border border-muted bg-input`} />
}

/** Why the catalogue can't be read — `gh` not connected, an account outside the studio, no answer —, and trying again. */
export function CatalogueTrouble({ reason, onRetry }: { reason: 'gh' | 'member' | 'network'; onRetry: () => void }): React.JSX.Element {
  return (
    <EmptyState
      icon={Catalog}
      action={
        <Button variant="secondary" size="sm" onClick={onRetry}>
          {t('catalogue.retry')}
        </Button>
      }
    >
      {t(`catalogue.trouble.${reason}`)}
    </EmptyState>
  )
}
