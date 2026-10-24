import { t } from '../../../../shared/i18n'
import { Og } from './og'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogTitle } from '@/components/ui/alert-dialog'

/**
 * XP's error box, on the bureau's dialog (components/ui/alert-dialog.tsx): the red circle and its ✕ on the left, the
 * title in bold and what went wrong beside it, what the machine answered in mono; « Réessayer » when it can be tried
 * again, « OK » to close.
 */
export function ErrorDialog({
  open,
  title,
  line,
  detail,
  onRetry,
  onClose,
}: {
  open: boolean
  title: string
  line: string
  /** what the machine said, as it said it */
  detail?: string
  onRetry?: () => void
  onClose: () => void
}): React.JSX.Element {
  return (
    <AlertDialog open={open} onOpenChange={(o) => !o && onClose()}>
      <AlertDialogContent>
        <div className="flex items-start gap-3">
          <Og name="cross-circle" size={32} />
          <div className="flex min-w-0 flex-col gap-1.5">
            <AlertDialogTitle className="text-[13px] font-semibold">{title}</AlertDialogTitle>
            <AlertDialogDescription className="text-[12px] text-[var(--bureau-encre)]">{line}</AlertDialogDescription>
            {detail && <code className="block max-h-32 overflow-auto font-mono text-[11.5px] break-words whitespace-pre-wrap text-[var(--bureau-encre-douce)]">{detail}</code>}
          </div>
        </div>
        <AlertDialogFooter>
          {onRetry && (
            <AlertDialogAction variant="gel" className="h-6 min-w-[75px] text-[12px]" onClick={onRetry}>
              {t('app.retry')}
            </AlertDialogAction>
          )}
          <AlertDialogCancel variant="gel" className="h-6 min-w-[75px] text-[12px]">
            {t('common.ok')}
          </AlertDialogCancel>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
