import { t } from '../../../../shared/i18n'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog'

/**
 * The error box (components/ui/alert-dialog.tsx): the title in the header band, what went wrong in grey under it,
 * what the machine answered in mono on the well; « Réessayer » when it can be tried again, « OK » to close. No icon:
 * the words say it.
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
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{line}</AlertDialogDescription>
        </AlertDialogHeader>
        {detail && (
          <code className="block max-h-32 overflow-auto rounded-[var(--bureau-r-controle)] bg-[var(--bureau-creux)] px-2.5 py-2 font-mono text-note break-words whitespace-pre-wrap text-[var(--bureau-encre-douce)]">{detail}</code>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel>{t('common.ok')}</AlertDialogCancel>
          {onRetry && <AlertDialogAction onClick={onRetry}>{t('app.retry')}</AlertDialogAction>}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
