// « Mettre en fond »: what the turn waits on goes to the background (Claude Code's Ctrl+B).
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Shortcut } from '@/components/ui/kbd'

/**
 * « Mettre en fond », beside what the turn waits on (Theo, 2026-12-07, Claude Code's Ctrl+B): the command or the
 * subagent `toolUseId` started keeps running in the background and I take the hand back at once — I answer, I go on;
 * its end comes back to me. Without `toolUseId`, all of them. ⌃B in the box does the same.
 */
export function ToBackground({ chatKey, toolUseId, className }: { chatKey: string; toolUseId?: string; className?: string }): React.JSX.Element {
  return (
    <Button variant="quiet" size="inline" type="button" onClick={() => void window.atelier.chat.background(chatKey, toolUseId)} className={className ?? 'ml-1 gap-1.5 rounded-control px-2 py-1 text-xs font-normal'}>
      {t('conversation.toBackground')}
      <Shortcut keys="⌃B" />
    </Button>
  )
}
