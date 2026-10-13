import { useEffect, useState } from 'react'
import { GitBranch, Loader2, MoveLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Shortcut } from '@/components/design/misc'
import { StateIcon } from '@/components/design/state'
import { submitOnCmdEnter } from '@/components/design/dialog'
import { backwardCompatOf } from '../../shared/pr'
import { t } from '../../shared/i18n'

type PrPreview = Awaited<ReturnType<Window['atelier']['prPreview']>>
type PrResult = Awaited<ReturnType<Window['atelier']['openPr']>>

/**
 * "Valider et ouvrir la PR" (decision 015). The preview of the title and body,
 * editable, the branch and the base, then the optional lesson for the
 * project's CLAUDE.md (decision 013), unchecked by default.
 *
 * Nothing goes out until confirmed. An error stays in the dialog, in plain
 * words, and you can fix it and try again.
 */
export default function PrDialog({
  ticket,
  open,
  untested = null,
  onClose,
  onOpened,
}: {
  ticket: string
  open: boolean
  /** the scenario's progress, when the PR goes out before it was tested */
  untested?: { done: number; total: number } | null
  onClose: () => void
  /** called once the PR is open (or found) */
  onOpened: (r: Extract<PrResult, { ok: true }>) => void
}): React.JSX.Element {
  const [preview, setPreview] = useState<PrPreview | null>(null)
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [lesson, setLesson] = useState('')
  const [keepLesson, setKeepLesson] = useState(false)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return
    setPreview(null)
    setError('')
    setKeepLesson(false)
    void window.atelier.prPreview(ticket).then((a) => {
      setPreview(a)
      if (a.ok) {
        setTitle(a.title)
        setBody(a.body)
        setLesson(a.lesson ?? '')
      }
    })
  }, [open, ticket])

  // A PR says what it would break for those who already have the product: without that, it doesn't go out.
  const missingBackwardCompat = !!preview?.ok && backwardCompatOf(body) === ''
  const ready = !!preview?.ok && title.trim() !== '' && !missingBackwardCompat && !sending
  const submit = (): void => {
    if (!ready) return
    setSending(true)
    setError('')
    void window.atelier
      .openPr(ticket, { title, body, lesson: keepLesson && lesson.trim() ? lesson.trim() : null })
      .then((r) => {
        if (r.ok) onOpened(r)
        else {
          setError(r.error)
          // The lesson is already committed: redoing it would duplicate it.
          if (r.lesson) setKeepLesson(false)
        }
      })
      .finally(() => setSending(false))
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && !sending && onClose()}>
      <DialogContent className="flex max-h-[85vh] flex-col sm:max-w-[680px]" onKeyDown={submitOnCmdEnter(submit, ready)}>
        <DialogHeader>
          <DialogTitle>{t('dialoguePR.title')}</DialogTitle>
          {preview?.ok ? (
            <DialogDescription className="flex items-center gap-1.5 font-mono text-note">
              {/* In GitHub's order: the base receives the branch. */}
              <GitBranch className="size-3 text-trait" aria-hidden />
              {preview.base}
              <MoveLeft className="size-3 text-trait" aria-label={t('dialoguePR.receives')} />
              {preview.branch}
              <span className="font-sans text-muted-foreground">
                · {t('dialoguePR.commits', { count: preview.commits })}
              </span>
            </DialogDescription>
          ) : (
            <DialogDescription className="text-note">
              {preview && !preview.ok ? preview.reason : t('dialoguePR.readingTicket')}
            </DialogDescription>
          )}
        </DialogHeader>

        {preview?.ok && (
          <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto">
            <label className="flex flex-col gap-1">
              <span className="text-note text-muted-foreground">{t('newTicketDialog.titleLabel')}</span>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} className="h-8 font-mono text-ui" />
            </label>
            <label className="flex min-h-0 flex-col gap-1">
              <span className="text-note text-muted-foreground">{t('dialoguePR.body')}</span>
              <Textarea
                value={body}
                onChange={(e) => setBody(e.target.value)}
                className="h-[300px] resize-none font-mono text-note leading-[18px]"
              />
            </label>
            {untested && (
              <p className="flex items-center gap-2 text-note text-muted-foreground">
                <StateIcon state="waitingOnYou" muted />
                {t('dialoguePR.untested', untested)}
              </p>
            )}
            {missingBackwardCompat && (
              <p className="flex items-center gap-2 text-note text-muted-foreground">
                <StateIcon state="waitingOnYou" muted />
                {t('dialoguePR.missingBackwardCompat')}
              </p>
            )}
            {preview.uncommitted > 0 && (
              <p className="flex items-center gap-2 text-note text-muted-foreground">
                <StateIcon state="pending" />
                {t('dialoguePR.uncommitted', { count: preview.uncommitted })}
              </p>
            )}

            {/* The lesson: one line for the project's CLAUDE.md, which the AI
                proposes and you accept or not. Unchecked by default: most
                tickets teach nothing lasting. */}
            <section className="flex flex-col gap-1.5 border-t pt-3">
              <span className="text-ui font-medium">{t('dialoguePR.lesson')}</span>
              <Input
                value={lesson}
                onChange={(e) => {
                  setLesson(e.target.value)
                  if (e.target.value.trim() === '') setKeepLesson(false)
                }}
                placeholder={t('dialoguePR.noLesson')}
                className="h-8 text-ui"
              />
              <label className="flex items-center gap-2 text-ui">
                <Checkbox
                  checked={keepLesson}
                  disabled={lesson.trim() === ''}
                  onCheckedChange={(v) => setKeepLesson(v === true)}
                />
                {t('dialoguePR.addToClaudeMd')}
                <span className="text-note text-muted-foreground">{t('dialoguePR.addToClaudeMdHint')}</span>
              </label>
            </section>
          </div>
        )}

        {error && (
          <p className="flex items-start gap-2 text-ui text-etat-danger-texte">
            <StateIcon state="error" className="mt-[3px]" />
            {error}
          </p>
        )}

        <DialogFooter>
          <Button variant="ghost" size="sm" className="h-7 text-ui" onClick={onClose} disabled={sending}>
            {t('common.cancel')}
            <Shortcut keys="Esc" className="text-muted-foreground" />
          </Button>
          <Button size="sm" className="h-7 text-ui" onClick={submit} disabled={!ready}>
            {sending ? (
              <>
                <Loader2 className="size-3.5 animate-spin" />
                {t('dialoguePR.sending')}
              </>
            ) : (
              <>
                {t('dialoguePR.open')}
                <Shortcut keys="⌘↵" />
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
