import { useEffect, useState } from 'react'
import { t } from '../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Og } from '@/components/bureau/og'
import { GroupBox } from '@/components/bureau/groupBox'

type Request = Awaited<ReturnType<typeof window.atelier.secrets.requests>>[number]

/**
 * A session asked for a secret (`secret_request`): a dialog over everything, wherever you are in Jarvis, drawn as XP's
 * « Connexion à » (docs/design/references-xp.md): the keys in a band on top, the name and the field in rows, OK and
 * Cancel at the foot. The value pasted here goes straight to the project's store; the session only learns that it's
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
      <DialogContent bar={t('secretRequest.bar', { project })} barIcon={<Og name="key" size={16} />} className="w-[440px]" bodyClassName="gap-0 p-0">
        <div className="bureau-bandeau flex items-center gap-3 px-4 py-3">
          <Og name="key" size={32} />
          <DialogTitle className="text-[12.5px] font-normal">{t('secretRequest.from', { project })}</DialogTitle>
        </div>
        <div className="flex flex-col gap-3 px-4 pt-3 pb-4 text-[12px]">
          <DialogDescription className={r.why ? 'text-[12px] leading-snug text-[var(--bureau-encre)]' : 'sr-only'}>{r.why || t('secretRequest.never')}</DialogDescription>
          <div className="grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-2">
            <span>{t('secretRequest.name')}</span>
            <code className="truncate font-[family-name:var(--bureau-mono)] text-[12px]">{r.name}</code>
            <label htmlFor="secret-value">{t('secretRequest.value')}</label>
            <Input
              id="secret-value"
              autoFocus
              type="password"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && value && answer(value)}
              placeholder={t('secretRequest.paste')}
              className="h-7 text-[12px]"
            />
          </div>
          {r.inEnv.length > 0 && (
            <GroupBox title={t('secretRequest.inEnvTitle')}>
              <p className="leading-snug">
                {r.inEnv.length === 1 ? t('secretRequest.inEnv', { name: r.name, file: r.inEnv[0] }) : t('secretRequest.inEnvMany', { name: r.name })}
              </p>
              <div className="flex flex-wrap gap-2">
                {r.inEnv.map((file) => (
                  <Button key={file} variant="gel" size="xs" onClick={() => fromEnv(file)}>
                    {t('secretRequest.fromEnv', { file })}
                  </Button>
                ))}
              </div>
            </GroupBox>
          )}
          <p className="text-[11.5px] leading-snug text-[var(--bureau-encre-douce)]">{t('secretRequest.never')}</p>
          <div className="flex justify-end gap-2 pt-1">
            <Button className="h-6 min-w-[75px] text-[12px]" disabled={!value} onClick={() => answer(value)}>
              {t('secretRequest.store')}
            </Button>
            <Button variant="gel" className="h-6 min-w-[75px] text-[12px]" onClick={() => answer(null)}>
              {t('secretRequest.refuse')}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
