import { useMemo, useState, useSyncExternalStore } from 'react'
import { cn } from 'cn'
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import { AskTile } from '@/components/question/window'
import { QuestionFrame } from '@/components/question/frame'
import { KeyRound, Locked } from '@/components/ui/icons'

type Request = Awaited<ReturnType<typeof window.atelier.secrets.requests>>[number]

/**
 * The requests waiting, read once for every conversation that shows them, polled while one is on screen.
 */
const waiting = {
  list: [] as Request[],
  hearers: new Set<() => void>(),
  timer: undefined as ReturnType<typeof setInterval> | undefined,
}
const tell = (): void => waiting.hearers.forEach((f) => f())
const read = (): void =>
  void window.atelier.secrets.requests().then((list) => {
    waiting.list = list
    tell()
  })
function hear(f: () => void): () => void {
  waiting.hearers.add(f)
  if (!waiting.timer && typeof window.atelier.secrets?.requests === 'function') {
    read()
    waiting.timer = setInterval(read, 1500)
  }
  return () => {
    waiting.hearers.delete(f)
    if (waiting.hearers.size === 0) clearInterval(waiting.timer), (waiting.timer = undefined)
  }
}
/** The sessions waiting for a secret, for the tabs that show them (shell/taskbar.tsx). */
export function useSecretSessions(): Set<string> {
  const list = useSyncExternalStore(hear, () => waiting.list)
  return useMemo(() => new Set(list.map((r) => r.session)), [list])
}
const answered = (id: number): void => ((waiting.list = waiting.list.filter((x) => x.id !== id)), tell())

/**
 * The secrets a conversation's session waits for (`secret_request`), at the end of its stream (thread.tsx): the form
 * itself, in a question's card — no window over the screen (Theo, 2026-11-08: « directement dans la conversation, un
 * formulaire »), as questions since 2026-11-06. `folder`: the session's own.
 */
export function SecretBlocks({ folder, className }: { folder: string; className?: string }): React.JSX.Element | null {
  const list = useSyncExternalStore(hear, () => waiting.list)
  const mine = list.filter((r) => r.folder === folder)
  if (mine.length === 0) return null
  return (
    <div className={cn('flex flex-col gap-3', className)}>
      {mine.map((r) => (
        <SecretForm
          key={r.id}
          request={r}
          onAnswer={(v) => void window.atelier.secrets.answer(r.id, v).then(() => answered(r.id))}
          onFromEnv={(file) => void window.atelier.secrets.answerFromEnv(r.id, file).then((out) => out.ok && answered(r.id))}
        />
      ))}
    </div>
  )
}

/**
 * One request's form: the key, the name, why, the field, « Ranger » and « Ne pas donner ». The value pasted here goes
 * straight to the project's store; the session only learns that it's stored. When the project's own `.env` files already
 * hold the name, one click takes it from the one you pick (never guessed when there are several): read by the main
 * process, never shown.
 */
export function SecretForm({
  request: r,
  onAnswer: answer,
  onFromEnv: fromEnv,
}: {
  request: Pick<Request, 'name' | 'why' | 'inEnv'>
  /** the value, or null: refused */
  onAnswer: (value: string | null) => void
  onFromEnv: (file: string) => void
}): React.JSX.Element {
  const [value, setValue] = useState('')
  return (
    <QuestionFrame waiting>
      <div className="flex min-w-0 items-start gap-3">
        <AskTile color="var(--warning)" icon={KeyRound} />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="heading-md text-default">{t('secretRequest.block')}</span>
          {r.why && <p className="text-sm text-subtle">{r.why}</p>}
        </div>
      </div>
      <label className="flex flex-col gap-1.5">
        <code className="w-fit max-w-full truncate font-mono text-xs text-subtle">{r.name}</code>
        <input
          type="password"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && value && answer(value)}
          placeholder={t('secretRequest.paste')}
          aria-label={r.name}
          className="h-10 w-full rounded-control border border-muted bg-input px-3 font-mono text-sm text-default outline-none transition-colors duration-120 placeholder:font-sans placeholder:text-muted focus:border-active"
        />
      </label>
      {r.inEnv.length > 0 && (
        <div className="flex flex-col gap-2">
          <p className="text-xs leading-snug text-default">
            {r.inEnv.length === 1 ? t('secretRequest.inEnv', { name: r.name, file: r.inEnv[0] }) : t('secretRequest.inEnvMany', { name: r.name })}
          </p>
          <div className="flex flex-wrap gap-2">
            {r.inEnv.map((file) => (
              <Button key={file} variant="secondary" size="sm" onClick={() => fromEnv(file)}>
                {t('secretRequest.fromEnv', { file })}
              </Button>
            ))}
          </div>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <p className="min-w-0 flex-1 text-xs leading-snug text-subtle">{t('secretRequest.never')}</p>
        <Button variant="ghost" size="sm" className="text-subtle" onClick={() => answer(null)}>
          {t('secretRequest.refuse')}
        </Button>
        <Button size="sm" className="min-w-24" disabled={!value} onClick={() => answer(value)}>
          <Locked />
          {t('secretRequest.store')}
        </Button>
      </div>
    </QuestionFrame>
  )
}
