// A design deliverable the project has moved past: the one mark the Design page shows it by, on its card and over its canvas.
import { cn } from 'cn'
import type { StaleWhy } from '../../../../shared/designDeliverables'
import { t } from '../../../../shared/i18n'
import { Pill } from '@/components/ui/pill'

/** Why it is stale, in a few words. */
export const staleReason = (why: StaleWhy): string => (why.kind === 'code' ? t('canvas.stale.code') : t('canvas.stale.changed', { file: why.file }))

/**
 * « Périmé », a board that no longer tells the truth: the kit's state pill, amber, and why beside it in grey — read in
 * git by main (main/designStale.ts), never set by a session.
 */
export function StaleMark({ why, className }: { why: StaleWhy; className?: string }): React.JSX.Element {
  return (
    <span data-stale className={cn('flex min-w-0 items-center gap-1.5', className)}>
      <Pill tone="attention" dot size="sm">
        {t('canvas.stale.mark')}
      </Pill>
      <span className="truncate text-xs text-muted">{staleReason(why)}</span>
    </span>
  )
}
