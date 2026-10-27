import { useEffect, useState } from 'react'
import { t } from '../../shared/i18n'
import { Button } from '@/components/ui/button'
import { AskTile, AskWindow } from '@/components/design/askWindow'
import { KeyRound, Locked } from '@/components/design/icons'

type Request = Awaited<ReturnType<typeof window.atelier.secrets.requests>>[number]

/**
 * A session asked for a secret (`secret_request`): the window a question opens, over everything, wherever you are
 * in Jarvis — a tinted key, the name and the field, « Ranger » and « Ne pas donner » at the foot. The value pasted here goes straight to the project's store; the session only learns that it's
 * stored. When the project's own `.env` files already hold the name, one click takes it from the one you pick (never
 * guessed when there are several): read by the main process, never shown.
 */
export default function SecretRequests({ projectName }: { projectName: (path: string) => string }): React.JSX.Element | null {
  const [list, setList] = useState<Request[]>([])
  useEffect(() => {
    if (typeof window.atelier.secrets?.requests !== 'function') return
    const read = (): void => void window.atelier.secrets.requests().then(setList)
    read()
    const timer = setInterval(read, 1500)
    return () => clearInterval(timer)
  }, [])
  const r = list[0]
  if (!r) return null
  const done = (): void => setList((l) => l.filter((x) => x.id !== r.id))
  return (
    <SecretWindow
      key={r.id}
      request={r}
      project={projectName(r.project)}
      onAnswer={(v) => void window.atelier.secrets.answer(r.id, v).then(done)}
      onFromEnv={(file) => void window.atelier.secrets.answerFromEnv(r.id, file).then((out) => out.ok && done())}
    />
  )
}

/** The window of one request, on what it is given (the System page shows it on a sample). */
export function SecretWindow({
  request: r,
  project,
  onAnswer: answer,
  onFromEnv: fromEnv,
  onClose,
}: {
  request: Pick<Request, 'name' | 'why' | 'inEnv'>
  project: string
  /** the value, or null: refused */
  onAnswer: (value: string | null) => void
  onFromEnv: (file: string) => void
  /** closed without a word (the sample): else closing refuses */
  onClose?: () => void
}): React.JSX.Element {
  const [value, setValue] = useState('')
  return (
    // The question's window (askWindow.tsx): Escape, the × or the veil refuse, as « Ne pas donner ».
    <AskWindow
      open
      onClose={onClose ?? (() => answer(null))}
      face={<AskTile color="var(--state-attention)" icon={KeyRound} />}
      title={t('secretRequest.from', { project })}
      from={t('secretRequest.bar', { project })}
      closeLabel={t('secretRequest.refuse')}
      className="w-[min(560px,calc(100%-2rem))]"
      footer={
        <>
          <span className="flex-1" />
          <Button variant="ghost" size="sm" className="text-[var(--shell-card-meta)]" onClick={() => answer(null)}>
            {t('secretRequest.refuse')}
          </Button>
          <Button size="sm" className="min-w-[96px]" disabled={!value} onClick={() => answer(value)}>
            <Locked />
            {t('secretRequest.store')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {r.why && <p className="text-reading text-[var(--reading-foreground)]">{r.why}</p>}
        {/* The name as a fact, the value as a labelled field. */}
        <div className="flex h-10 items-center gap-3 rounded-control border border-[var(--shell-card-line)] bg-[var(--shell-card)] px-3">
          <span className="text-body text-[var(--shell-card-meta)]">{t('secretRequest.name')}</span>
          <code className="min-w-0 flex-1 truncate font-mono text-body text-[var(--strong-foreground)]">{r.name}</code>
        </div>
        <label className="flex flex-col gap-1.5">
          <span className="text-body font-medium text-[var(--strong-foreground)]">{t('secretRequest.value')}</span>
          <input
            id="secret-value"
            autoFocus
            type="password"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && value && answer(value)}
            placeholder={t('secretRequest.paste')}
            className="h-10 w-full rounded-control border border-shell-hairline bg-shell-side px-3 font-mono text-body text-[var(--strong-foreground)] outline-none transition-colors duration-120 placeholder:font-sans placeholder:text-muted-foreground focus:border-[var(--shell-card-line-strong)]"
          />
        </label>
        {r.inEnv.length > 0 && (
          <div className="flex flex-col gap-2 rounded-card border border-[var(--shell-card-line)] bg-[var(--shell-card)] px-4 py-3">
            <span className="text-small font-semibold text-[var(--strong-foreground)]">{t('secretRequest.inEnvTitle')}</span>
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
        <p className="text-small leading-snug text-[var(--shell-card-meta)]">{t('secretRequest.never')}</p>
      </div>
    </AskWindow>
  )
}
