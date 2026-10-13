import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Textarea } from '@/components/ui/textarea'
import { Prose } from '@/components/design/prose'
import { Shortcut } from '@/components/design/misc'
import { submitOnCmdEnter } from '@/components/design/dialog'
import { t } from '../../shared/i18n'

/**
 * A step stopped to wait on the person (a plan missing information, a review
 * that needs a ruling, a blocked demo): what it said, and the answer. For a
 * route step, the answer goes in the ticket and the step starts again; for a
 * demo, it resumes the demo's conversation (the texts say which).
 */
export default function StepAnswerDialog({
  step,
  note,
  onSend,
  onClose,
  title,
  hint,
  placeholder,
}: {
  step: string
  note: string
  /** the texts, when it isn't a route step answering */
  title?: string
  hint?: string
  placeholder?: string
  onSend: (text: string) => Promise<void>
  onClose: () => void
}): React.JSX.Element {
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const ready = text.trim() !== '' && !sending
  const submit = (): void => {
    if (!ready) return
    setSending(true)
    void onSend(text).finally(() => setSending(false))
  }
  return (
    <Dialog open onOpenChange={(o) => !o && !sending && onClose()}>
      <DialogContent className="flex max-h-[85vh] flex-col sm:max-w-[640px]" onKeyDown={submitOnCmdEnter(submit, ready)}>
        <DialogHeader>
          <DialogTitle>{title ?? t('stepAnswer.title', { step: t(`stepAnswer.step.${step as 'plan'}`) })}</DialogTitle>
          <DialogDescription className="text-note">{hint ?? t('stepAnswer.hint')}</DialogDescription>
        </DialogHeader>
        <div className="min-h-0 overflow-y-auto rounded-md border bg-surface-panneau px-3 py-2.5">
          <Prose text={note || t('stepAnswer.noNote')} />
        </div>
        <Textarea
          autoFocus
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={placeholder ?? t('stepAnswer.placeholder')}
          className="min-h-[120px] text-lecture"
        />
        <DialogFooter>
          <Button variant="ghost" size="sm" className="h-7 text-ui" onClick={onClose} disabled={sending}>
            {t('common.cancel')}
            <Shortcut keys="Esc" className="text-muted-foreground" />
          </Button>
          <Button size="sm" className="h-7 text-ui" onClick={submit} disabled={!ready}>
            {t('stepAnswer.send')}
            <Shortcut keys="⌘↵" />
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
