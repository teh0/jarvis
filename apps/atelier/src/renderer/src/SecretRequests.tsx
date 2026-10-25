import { useEffect, useState } from 'react'
import { t } from '../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'

type Request = Awaited<ReturnType<typeof window.atelier.secrets.requests>>[number]

/**
 * A session asked for a secret (`secret_request`): a dialog over everything, wherever you are in Jarvis — its title
 * bar, the name and the field in rows, « Ranger » and « Ne pas donner » at the foot. The value pasted here goes straight to the project's store; the session only learns that it's
 * stored. When the project's own `.env` files already hold the name, one click takes it from the one you pick (never
 * guessed when there are several): read by the main process, never shown.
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
  const done = (): void => {
    setValue('')
    setList((l) => l.filter((x) => x.id !== r.id))
  }
  const answer = (v: string | null): void => void window.atelier.secrets.answer(r.id, v).then(done)
  const fromEnv = (file: string): void => void window.atelier.secrets.answerFromEnv(r.id, file).then((out) => out.ok && done())
  const project = projectName(r.project)
  return (
    // shadcn's dialog: the keyboard and the focus come with it; Escape refuses, as « Ne pas donner ».
    <Dialog open onOpenChange={(open) => !open && answer(null)}>
      <DialogContent bar={t('secretRequest.bar', { project })} className="w-[440px]" bodyClassName="gap-0 p-0">
        <div className="flex flex-col gap-3 px-4 pt-3 pb-4">
          <DialogTitle className="text-ui font-medium text-[var(--texte-fort)]">{t('secretRequest.from', { project })}</DialogTitle>
          <DialogDescription className={r.why ? 'text-note text-[var(--texte-lecture)]' : 'sr-only'}>{r.why || t('secretRequest.never')}</DialogDescription>
          <div className="grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-2 text-note text-[var(--bureau-encre-douce)]">
            <span>{t('secretRequest.name')}</span>
            <code className="truncate font-mono text-note text-[var(--texte-lecture)]">{r.name}</code>
            <label htmlFor="secret-value">{t('secretRequest.value')}</label>
            <Input
              id="secret-value"
              autoFocus
              type="password"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && value && answer(value)}
              placeholder={t('secretRequest.paste')}
              className="h-7 font-mono text-note"
            />
          </div>
          {r.inEnv.length > 0 && (
            <div className="flex flex-col gap-2 rounded-[var(--bureau-r-controle)] bg-[var(--bureau-panneau)] px-3 py-2.5">
              <span className="font-mono text-note text-[var(--bureau-encre-pale)]">{t('secretRequest.inEnvTitle')}</span>
              <p className="text-note leading-snug text-[var(--texte-lecture)]">
                {r.inEnv.length === 1 ? t('secretRequest.inEnv', { name: r.name, file: r.inEnv[0] }) : t('secretRequest.inEnvMany', { name: r.name })}
              </p>
              <div className="flex flex-wrap gap-2">
                {r.inEnv.map((file) => (
                  <Button key={file} variant="outline" size="xs" className="h-7 px-2.5 text-ui" onClick={() => fromEnv(file)}>
                    {t('secretRequest.fromEnv', { file })}
                  </Button>
                ))}
              </div>
            </div>
          )}
          <p className="text-note leading-snug text-[var(--bureau-encre-douce)]">{t('secretRequest.never')}</p>
          <div className="flex justify-end gap-2 pt-1">
            <Button variant="ghost" size="xs" className="h-7 px-2.5 text-ui" onClick={() => answer(null)}>
              {t('secretRequest.refuse')}
            </Button>
            <Button size="xs" className="h-7 min-w-[80px] px-3 text-ui" disabled={!value} onClick={() => answer(value)}>
              {t('secretRequest.store')}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
