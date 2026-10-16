import { useEffect, useState } from 'react'
import { KeyRound } from '@/components/design/icons'
import { t } from '../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'

type Request = Awaited<ReturnType<typeof window.atelier.secrets.requests>>[number]

/**
 * A session asked for a secret (`secret_request`): a card over everything,
 * wherever you are in Jarvis. The value pasted here goes straight to the
 * project's store; the session only learns that it's stored.
 */
export default function SecretRequests({ projectName }: { projectName: (path: string) => string }): React.JSX.Element | null {
  const [list, setList] = useState<Request[]>([])
  const [value, setValue] = useState('')
  useEffect(() => {
    if (typeof window.atelier.secrets?.requests !== 'function') return
    const read = (): void => void window.atelier.secrets.requests().then(setList)
    read()
    const timer = setInterval(read, 1500)
    return () => clearInterval(timer)
  }, [])
  const r = list[0]
  if (!r) return null
  const answer = (v: string | null): void => {
    void window.atelier.secrets.answer(r.id, v).then(() => {
      setValue('')
      setList((l) => l.filter((x) => x.id !== r.id))
    })
  }
  return (
    // shadcn's dialog: the keyboard and the focus come with it; Escape refuses, as « Refuser ».
    <Dialog open onOpenChange={(open) => !open && answer(null)}>
      <DialogContent showCloseButton={false} className="w-[460px] gap-0 p-5">
        <div className="mb-1 flex items-center gap-2 text-note text-muted-foreground">
          <KeyRound className="size-3.5" />
          {t('secretRequest.from', { project: projectName(r.project) })}
        </div>
        <DialogTitle className="text-ui font-medium">{t('secretRequest.asks', { name: r.name })}</DialogTitle>
        <DialogDescription className={r.why ? 'mt-1 text-ui text-muted-foreground' : 'sr-only'}>{r.why || t('secretRequest.never')}</DialogDescription>
        <Input
          autoFocus
          type="password"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && value && answer(value)}
          placeholder={t('secretRequest.paste')}
          className="mt-3"
        />
        <p className="mt-2 text-note text-muted-foreground">{t('secretRequest.never')}</p>
        <div className="mt-4 flex justify-end gap-2">
          <Button size="sm" variant="ghost" className="h-7" onClick={() => answer(null)}>
            {t('secretRequest.refuse')}
          </Button>
          <Button size="sm" className="h-7" disabled={!value} onClick={() => answer(value)}>
            {t('secretRequest.store')}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
