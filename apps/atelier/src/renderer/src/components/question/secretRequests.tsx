import { useState, useSyncExternalStore } from 'react'
import { cn } from 'cn'
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import { AskTile, AskWindow } from '@/components/question/window'
import { QuestionFrame } from '@/components/question/frame'
import { KeyRound, Locked } from '@/components/ui/icons'

type Request = Awaited<ReturnType<typeof window.atelier.secrets.requests>>[number]

/**
 * The requests waiting, read once for every screen that shows them (the window, the conversations' blocks), and those put
 * aside for later — the window closed (Theo, 2026-11-02: « si je quitte cette fenêtre car je n'ai pas eu le temps de
 * trouver le code »): the session still waits; its block in the conversation brings the window back.
 */
const waiting = {
  list: [] as Request[],
  aside: new Set<number>(),
  hearers: new Set<() => void>(),
  timer: undefined as ReturnType<typeof setInterval> | undefined,
}
const tell = (): void => waiting.hearers.forEach((f) => f())
const read = (): void =>
  void window.atelier.secrets.requests().then((list) => {
    waiting.list = list
    for (const id of waiting.aside) if (!list.some((r) => r.id === id)) waiting.aside.delete(id)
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
let seen = { list: waiting.list, aside: 0 }
const snapshot = (): typeof seen => (seen.list === waiting.list && seen.aside === waiting.aside.size ? seen : (seen = { list: waiting.list, aside: waiting.aside.size }))
/** The requests waiting, and whether each was put aside. */
function useWaiting(): { list: Request[]; aside: (id: number) => boolean } {
  const s = useSyncExternalStore(hear, snapshot)
  return { list: s.list, aside: (id) => waiting.aside.has(id) }
}
const putAside = (id: number): void => (waiting.aside.add(id), tell())
const bringBack = (id: number): void => (waiting.aside.delete(id), tell())
const answered = (id: number): void => ((waiting.list = waiting.list.filter((x) => x.id !== id)), tell())

/**
 * A session asked for a secret (`secret_request`): the window a question opens, over everything, wherever you are
 * in Jarvis — a tinted key, the name and the field, 'Store' and 'Don't give' at the foot. The value pasted here goes straight to the project's store; the session only learns that it's
 * stored. When the project's own `.env` files already hold the name, one click takes it from the one you pick (never
 * guessed when there are several): read by the main process, never shown.
 */
export default function SecretRequests({ projectName }: { projectName: (path: string) => string }): React.JSX.Element | null {
  const w = useWaiting()
  const r = w.list.find((x) => !w.aside(x.id))
  if (!r) return null
  return (
    <SecretWindow
      key={r.id}
      request={r}
      project={projectName(r.project)}
      onAnswer={(v) => void window.atelier.secrets.answer(r.id, v).then(() => answered(r.id))}
      onFromEnv={(file) => void window.atelier.secrets.answerFromEnv(r.id, file).then((out) => out.ok && answered(r.id))}
      onClose={() => putAside(r.id)}
    />
  )
}

/**
 * The secrets a conversation's session waits for, as blocks at the end of its stream (thread.tsx), as a question's card:
 * the key, the name, why; « Fournir » brings the window back, « Ne pas donner » refuses. `folder`: the session's own.
 */
export function SecretBlocks({ folder, className }: { folder: string; className?: string }): React.JSX.Element | null {
  const w = useWaiting()
  const mine = w.list.filter((r) => r.folder === folder)
  if (mine.length === 0) return null
  return (
    <div className={cn('flex flex-col gap-3', className)}>
      {mine.map((r) => (
        <QuestionFrame key={r.id} waiting>
          <div className="flex min-w-0 items-start gap-3">
            <AskTile color="var(--warning)" icon={KeyRound} />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="heading-md text-default">{t('secretRequest.block')}</span>
              <code className="w-fit max-w-full truncate rounded-xs bg-input px-1.5 py-0.5 font-mono text-xs text-default">{r.name}</code>
              {r.why && <p className="text-sm text-subtle">{r.why}</p>}
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button variant="ghost" size="sm" className="text-subtle" onClick={() => void window.atelier.secrets.answer(r.id, null).then(() => answered(r.id))}>
              {t('secretRequest.refuse')}
            </Button>
            <Button size="sm" onClick={() => bringBack(r.id)}>
              <Locked />
              {t('secretRequest.give')}
            </Button>
          </div>
        </QuestionFrame>
      ))}
    </div>
  )
}

/** The window of one request, on what it is given. */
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
  /** closed without a word: put aside for later (its block stays in the conversation), or nothing (the sample) */
  onClose: () => void
}): React.JSX.Element {
  const [value, setValue] = useState('')
  return (
    // The question's window (askWindow.tsx): Escape, the × or the veil put it aside for later; « Ne pas donner » refuses.
    <AskWindow
      open
      onClose={onClose}
      // He keeps watch over it in person, dark glasses on (question/peek.tsx): no tile in its head.
      peek="secret"
      title={t('secretRequest.from', { project })}
      from={t('secretRequest.bar', { project })}
      closeLabel={t('secretRequest.later')}
      className="w-[min(560px,calc(100%-2rem))]"
      footer={
        <>
          <span className="flex-1" />
          <Button variant="ghost" size="sm" className="text-subtle" onClick={() => answer(null)}>
            {t('secretRequest.refuse')}
          </Button>
          <Button size="sm" className="min-w-24" disabled={!value} onClick={() => answer(value)}>
            <Locked />
            {t('secretRequest.store')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {r.why && <p className="text-sm text-default">{r.why}</p>}
        {/* The name as a fact, the value as a labelled field. */}
        <div className="flex h-10 items-center gap-3 rounded-control border border-normal bg-surface-highest px-3">
          <span className="text-sm text-subtle">{t('secretRequest.name')}</span>
          <code className="min-w-0 flex-1 truncate font-mono text-sm text-default">{r.name}</code>
        </div>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-default">{t('secretRequest.value')}</span>
          <input
            id="secret-value"
            autoFocus
            type="password"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && value && answer(value)}
            placeholder={t('secretRequest.paste')}
            className="h-10 w-full rounded-control border border-muted bg-input px-3 font-mono text-sm text-default outline-none transition-colors duration-120 placeholder:font-sans placeholder:text-muted focus:border-active"
          />
        </label>
        {r.inEnv.length > 0 && (
          <div className="flex flex-col gap-2 rounded-card border border-normal bg-surface-highest px-4 py-3">
            <span className="text-xs font-medium text-default">{t('secretRequest.inEnvTitle')}</span>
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
        <p className="text-xs leading-snug text-subtle">{t('secretRequest.never')}</p>
      </div>
    </AskWindow>
  )
}
