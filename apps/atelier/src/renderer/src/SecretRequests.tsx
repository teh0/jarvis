import { useEffect, useState } from 'react'
import { t } from '../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { KeyRound, Locked } from '@/components/design/icons'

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
        <div className="flex flex-col gap-4 px-5 pt-4 pb-5">
          <DialogTitle className="flex items-center gap-2.5 text-heading font-semibold text-[var(--strong-foreground)]">
            <KeyRound className="size-5 shrink-0 text-[var(--bureau-ink-muted)]" aria-hidden />
            {t('secretRequest.from', { project })}
          </DialogTitle>
          <DialogDescription className={r.why ? 'text-body text-[var(--reading-foreground)]' : 'sr-only'}>{r.why || t('secretRequest.never')}</DialogDescription>
          {/* The name as a fact on a 36 px row, the value as a labelled 36 px field. */}
          <div className="flex h-9 items-center gap-3 rounded-[var(--bureau-r-entree)] bg-[var(--bureau-panneau)] px-3">
            <span className="text-body text-[var(--bureau-ink-muted)]">{t('secretRequest.name')}</span>
            <code className="min-w-0 flex-1 truncate font-mono text-body text-[var(--strong-foreground)]">{r.name}</code>
          </div>
          <label className="flex flex-col gap-1.5">
            <span className="text-body font-medium text-[var(--strong-foreground)]">{t('secretRequest.value')}</span>
            <Input
              id="secret-value"
              autoFocus
              type="password"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && value && answer(value)}
              placeholder={t('secretRequest.paste')}
              className="h-9 font-mono"
            />
          </label>
          {r.inEnv.length > 0 && (
            <div className="flex flex-col gap-2 rounded-[var(--bureau-r-entree)] bg-[var(--bureau-panneau)] px-4 py-3">
              <span className="font-mono text-caption font-medium tracking-[0.08em] uppercase text-[var(--bureau-ink-faint)]">{t('secretRequest.inEnvTitle')}</span>
              <p className="text-small leading-snug text-[var(--reading-foreground)]">
                {r.inEnv.length === 1 ? t('secretRequest.inEnv', { name: r.name, file: r.inEnv[0] }) : t('secretRequest.inEnvMany', { name: r.name })}
              </p>
              <div className="flex flex-wrap gap-2">
                {r.inEnv.map((file) => (
                  <Button key={file} variant="outline" size="sm" onClick={() => fromEnv(file)}>
                    {t('secretRequest.fromEnv', { file })}
                  </Button>
                ))}
              </div>
            </div>
          )}
          <p className="text-small leading-snug text-[var(--bureau-ink-muted)]">{t('secretRequest.never')}</p>
          <div className="flex justify-end gap-2 pt-1">
            <Button variant="ghost" size="sm" className="text-[var(--bureau-ink-muted)]" onClick={() => answer(null)}>
              {t('secretRequest.refuse')}
            </Button>
            <Button size="sm" className="min-w-[96px]" disabled={!value} onClick={() => answer(value)}>
              <Locked />
              {t('secretRequest.store')}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
