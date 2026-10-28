// PROTOTYPE (dev only): an agent's full report — or my brief to it — read in a modal from the team view.
import type { Components } from 'react-markdown'
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Check, Copy, X } from '@/components/ui/icons'
import { Dialog, DialogClose, DialogSheet } from '@/components/ui/dialog'
import { AuthorAvatar, type Author } from '@/components/conversation/members'
import { MessageProse } from '@/components/conversation/rows'
import { useCopied } from '@/lib/useCopied'

/** A document opened from the team view: whose it is, its title, what it holds, its text. */
export type Reading = { author: Author; title: string; meta: string; text: string }

/**
 * A report read through, in the kit's middle sheet: its author's face, its title and what it holds at the top, Copy and
 * the × at the right; the report as a message's prose under them, scrolling inside. Escape or the veil closes it.
 */
export function ReportSheet({ reading, links, onClose }: { reading: Reading | null; links: Components; onClose: () => void }): React.JSX.Element {
  const [copied, copy] = useCopied()
  return (
    <Dialog open={!!reading} onOpenChange={(o) => !o && onClose()}>
      <DialogSheet title={reading?.title ?? ''} size="md" className="flex-col" onCloseAutoFocus={(e) => e.preventDefault()}>
        {reading && (
          <>
            <header className="flex h-16 shrink-0 items-center gap-3 border-b border-subtle pr-3 pl-5">
              <AuthorAvatar author={reading.author} size={32} />
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="truncate heading-sm text-default">{reading.title}</span>
                <span className="truncate text-xs text-muted">{reading.meta}</span>
              </div>
              <Button variant="quiet" size="sm" type="button" onClick={() => copy(reading.text)}>
                {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
                {copied ? t('conversation.copied') : t('conversation.copy')}
              </Button>
              <DialogClose asChild>
                <Button variant="quiet" size="icon-sm" type="button" aria-label={t('common.close')} title={t('common.close')}>
                  <X className="size-4" />
                </Button>
              </DialogClose>
            </header>
            <div className="min-h-0 flex-1 overflow-y-auto px-6 pt-4 pb-8">
              <MessageProse text={reading.text} links={links} />
            </div>
          </>
        )}
      </DialogSheet>
    </Dialog>
  )
}
