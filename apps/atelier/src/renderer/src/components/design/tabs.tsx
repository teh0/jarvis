import { cn } from 'cn'
import { X } from '@/components/design/icons'
import { t } from '../../../../shared/i18n'

/**
 * One tab, the « Onglets » motif of langage.md: a word and its icon, the 2 px ink line under the one
 * in front, the cross on hover (always on the one in front), the middle click closes. The same tab in
 * a ticket's middle and in the tool area.
 */
export function Tab({
  active,
  onClick,
  onClose,
  title,
  children,
}: {
  active: boolean
  onClick: () => void
  onClose?: () => void
  title?: string
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <div
      title={title}
      data-front={active}
      className={cn(
        'group relative flex max-w-[220px] shrink-0 items-center gap-2 border-r pr-2 pl-3.5 text-ui',
        active ? 'text-foreground after:absolute after:inset-x-0 after:bottom-0 after:h-[2px] after:bg-foreground/80' : 'text-muted-foreground hover:text-foreground',
        !onClose && 'pr-3.5',
      )}
    >
      <button type="button" onClick={onClick} onAuxClick={(e) => e.button === 1 && onClose?.()} className="flex h-full min-w-0 items-center gap-2 pr-1.5 [&>span]:truncate">
        {children}
      </button>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label={t('common.close')}
          className={cn('flex size-5 shrink-0 items-center justify-center text-muted-foreground hover:text-foreground', !active && 'opacity-0 group-hover:opacity-100')}
        >
          <X className="size-3" />
        </button>
      )}
    </div>
  )
}
