import { useEffect, useState } from 'react'
import { KeyRound } from '@/components/design/icons'
import { t } from '../../shared/i18n'
import { Button } from '@/components/ui/button'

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
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40">
      <div className="mep-enter w-[460px] rounded-lg border bg-surface-elevee p-5 shadow-xl">
        <div className="mb-1 flex items-center gap-2 text-note text-muted-foreground">
          <KeyRound className="size-3.5" />
          {t('secretRequest.from', { project: projectName(r.project) })}
        </div>
        <p className="text-ui font-medium">{t('secretRequest.asks', { name: r.name })}</p>
        {r.why && <p className="mt-1 text-ui text-muted-foreground">{r.why}</p>}
        <input
          autoFocus
          type="password"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && value && answer(value)}
          placeholder={t('secretRequest.paste')}
          className="mt-3 h-9 w-full rounded-md border bg-surface-panneau px-2.5 text-ui outline-none focus:border-foreground/40"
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
      </div>
    </div>
  )
}
