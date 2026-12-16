// « Mettre en fond »: what the turn waits on goes to the background (Claude Code's Ctrl+B).
import { cn } from 'cn'
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'

/**
 * « Mettre en fond », beside what the turn waits on (Theo, 2026-12-07, Claude Code's Ctrl+B): the command or the
 * subagent `toolUseId` started keeps running in the background and I take the hand back at once — I answer, I go on;
 * its end comes back to me. Without `toolUseId`, all of them. ⌃B in the box does the same.
 */
export function ToBackground({ chatKey, toolUseId, className }: { chatKey: string; toolUseId?: string; className?: string }): React.JSX.Element {
  return (
    <Button variant="quiet" size="inline" type="button" onClick={() => void window.atelier.chat.background(chatKey, toolUseId)} className={cn('inline-flex items-center', className ?? 'ml-1 shrink-0 gap-1.5 rounded-control px-2 py-1 font-sans text-xs font-normal')}>
      {t('conversation.toBackground')}
      {/* Its shortcut as plain text, not keycaps: on a line this quiet, two boxes were noise (Theo, 2026-12-09). */}
      <span className="text-faint">⌃B</span>
    </Button>
  )
}
