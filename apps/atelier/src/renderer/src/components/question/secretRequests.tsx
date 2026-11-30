import { useMemo, useState, useSyncExternalStore } from 'react'
import { cn } from 'cn'
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Prose } from '@/components/content/prose'
import { Shortcut } from '@/components/ui/kbd'
import { StateDot } from '@/components/ui/state-dot'
import { QuestionFrame } from '@/components/question/frame'
import { Eye, EyeOff, FileText, Folder, Globe, KeyRound, Locked } from '@/components/ui/icons'
import { poll, same } from '@/lib/poll'

type Request = Awaited<ReturnType<typeof window.atelier.secrets.requests>>[number]

/**
 * The requests waiting, read once for every conversation that shows them, polled while one is on screen.
 */
const waiting = {
  list: [] as Request[],
  hearers: new Set<() => void>(),
  stop: undefined as (() => void) | undefined,
}
const tell = (): void => waiting.hearers.forEach((f) => f())
// The same requests as before tell no one: every conversation and the shell would be drawn again (lib/poll.ts).
const read = (): void =>
  void window.atelier.secrets.requests().then((list) => {
    if (same(waiting.list, list)) return
    waiting.list = list
    tell()
  })
function hear(f: () => void): () => void {
  waiting.hearers.add(f)
  if (!waiting.stop && typeof window.atelier.secrets?.requests === 'function') waiting.stop = poll(read, 1500)
  return () => {
    waiting.hearers.delete(f)
    if (waiting.hearers.size === 0) waiting.stop?.(), (waiting.stop = undefined)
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
          onAnswer={(v) => window.atelier.secrets.answer(r.id, v).then((out) => (out.ok ? answered(r.id) : undefined, out))}
          onFromEnv={(file) => window.atelier.secrets.answerFromEnv(r.id, file).then((out) => (out.ok ? answered(r.id) : undefined, out))}
        />
      ))}
    </div>
  )
}

/** The reasons a stored value can fail with (main/secrets.ts, shared/envFile.mjs), said in words. */
const REASONS = ['file', 'quoting', 'unsafe', 'empty', 'encryption', 'gone'] as const
type Reason = (typeof REASONS)[number] | 'other'
const reasonOf = (r: string): Reason => ((REASONS as readonly string[]).includes(r) ? (r as Reason) : 'other')

/**
 * One request's form: the key, the name, why, the field, « Ranger » and « Ne pas donner ». The value pasted here goes
 * straight where it belongs — Jarvis's vault, or the app's `.env` file —; the session only learns that it's there. When
 * the project's own `.env` files already hold the name, one click confirms the one you pick (never guessed when there
 * are several): one value, one place — nothing is copied, the session is told to load that file.
 */
export function SecretForm({
  request: r,
  onAnswer: give,
  onFromEnv: take,
}: {
  request: Pick<Request, 'name' | 'why' | 'inEnv'> & { file?: string | null; scope?: 'project' | 'global'; project?: string }
  /** the value, or null: refused; what it gave, to keep the card with its reason when it failed */
  onAnswer: (value: string | null) => Promise<{ ok: boolean; reason: string }> | void
  onFromEnv: (file: string) => Promise<{ ok: boolean; reason: string }> | void
}): React.JSX.Element {
  const [value, setValue] = useState('')
  // What was pasted, shown on demand to check it before giving it (Theo, 2026-11-30).
  const [shown, setShown] = useState(false)
  // A failed write (the .env no longer ignored by git, a value it can't hold) keeps the card, said, never a silent drop.
  const [failed, setFailed] = useState('')
  const answer = (v: string | null): void => void Promise.resolve(give(v)).then((out) => setFailed(out && !out.ok ? out.reason : ''))
  const fromEnv = (file: string): void => void Promise.resolve(take(file)).then((out) => setFailed(out && !out.ok ? out.reason : ''))
  // Where it goes, said before it is pasted (Theo, 2026-11-11: « plus clair sur l'enregistrement : global à Jarvis,
  // au projet, ou dans un .env du projet »): a file of the repo, or Jarvis's vault for every project or this one.
  const project = r.project?.split('/').filter(Boolean).pop() ?? ''
  const to = r.file
    ? { icon: FileText, where: t('secretRequest.to.file', { file: r.file }), reach: t('secretRequest.to.fileReach') }
    : r.scope === 'global'
      ? { icon: Globe, where: t('secretRequest.to.vault'), reach: t('secretRequest.to.globalReach') }
      : { icon: Folder, where: t('secretRequest.to.vault'), reach: project ? t('secretRequest.to.projectReach', { project }) : t('secretRequest.to.thisProject') }
  return (
    <QuestionFrame waiting>
      {/* The head of a question card (question/card.tsx): an amber dot, what it is, and where the value goes — said
          before anything is pasted. */}
      <span className="-mb-2 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
        <StateDot state="attention" size="md" />
        <span className="flex-1 truncate text-xs font-medium text-muted">{t('secretRequest.eyebrow')}</span>
        <span className="flex min-w-0 items-center gap-1.5 text-xs" data-secret-to>
          <to.icon className="size-3.5 shrink-0 text-muted" />
          <span className="truncate text-default">{to.where}</span>
          <span className="shrink-0 text-muted">· {to.reach}</span>
        </span>
      </span>
      <div className="flex min-w-0 flex-col gap-2">
        <span className="heading-md truncate font-mono text-default">{r.name}</span>
        {r.why && <Prose text={r.why} className="text-sm text-subtle" />}
      </div>
      <label className="flex h-10 min-w-0 items-center gap-2 rounded-control border border-muted bg-input px-3 transition-colors duration-120 focus-within:border-active">
        <KeyRound className="size-4 shrink-0 text-muted" />
        <input
          type={shown ? 'text' : 'password'}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && value && answer(value)}
          placeholder={t('secretRequest.paste')}
          aria-label={r.name}
          className="h-full min-w-0 flex-1 bg-transparent font-mono text-sm text-default outline-none placeholder:font-sans placeholder:text-muted"
        />
        <Button type="button" variant="quiet" size="icon-xs" className="-mr-1.5 text-muted" title={t(shown ? 'secretRequest.hide' : 'secretRequest.show')} aria-label={t(shown ? 'secretRequest.hide' : 'secretRequest.show')} aria-pressed={shown} onClick={() => setShown((v) => !v)}>
          {shown ? <EyeOff /> : <Eye />}
        </Button>
      </label>
      {r.inEnv.length > 0 && (
        <div className="flex flex-col gap-2">
          <p className="text-xs leading-snug text-subtle">
            {r.inEnv.length === 1 ? t('secretRequest.inEnv', { name: r.name, file: r.inEnv[0] }) : t('secretRequest.inEnvMany', { name: r.name })}
          </p>
          <div className="flex flex-wrap gap-2">
            {r.inEnv.map((file) => (
              <Button key={file} variant="secondary" size="xs" onClick={() => fromEnv(file)}>
                <FileText />
                {t('secretRequest.fromEnv', { file })}
              </Button>
            ))}
          </div>
        </div>
      )}
      {failed && <p className="text-xs leading-snug text-danger-text">{t('secretRequest.failed', { reason: t(`secretRequest.reason.${reasonOf(failed)}`) })}</p>}
      <div className="flex flex-wrap items-center gap-1">
        <Button variant="quiet" size="xs" type="button" onClick={() => answer(null)} className="px-2 font-normal text-subtle">
          {t('secretRequest.refuse')}
        </Button>
        <span className="flex min-w-0 flex-1 items-center justify-end gap-1.5 truncate pr-2 text-xs text-muted">
          <Locked className="size-3 shrink-0" />
          {r.file ? t('secretRequest.toFile') : t('secretRequest.never')}
        </span>
        <Button size="xs" disabled={!value} onClick={() => answer(value)} aria-label={t('secretRequest.store')}>
          {t('secretRequest.store')}
          <Shortcut keys="↵" />
        </Button>
      </div>
    </QuestionFrame>
  )
}
