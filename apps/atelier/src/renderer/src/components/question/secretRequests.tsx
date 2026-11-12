import { useMemo, useState, useSyncExternalStore } from 'react'
import { cn } from 'cn'
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Prose } from '@/components/content/prose'
import { Shortcut } from '@/components/ui/kbd'
import { StateDot } from '@/components/ui/state-dot'
import { QuestionFrame } from '@/components/question/frame'
import { carriesFiles, SecretFilePick } from '@/components/question/secretFile'
import { FileText, Folder, Globe, KeyRound, Locked } from '@/components/ui/icons'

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
          onAnswer={(v) => window.atelier.secrets.answer(r.id, v).then((out) => (out.ok ? answered(r.id) : undefined, out))}
          onFromEnv={(file) => window.atelier.secrets.answerFromEnv(r.id, file).then((out) => (out.ok ? answered(r.id) : undefined, out))}
          files={{
            pathOf: (f) => window.atelier.pathForFile(f),
            check: (path) => window.atelier.secrets.checkFile(r.id, path),
            give: (path) => window.atelier.secrets.answerFile(r.id, path).then((out) => (out.ok ? answered(r.id) : undefined, out)),
          }}
        />
      ))}
    </div>
  )
}

/** The reasons a stored value can fail with (main/secrets.ts, shared/envFile.mjs), said in words. */
const REASONS = ['file', 'quoting', 'unsafe', 'empty', 'encryption', 'gone', 'not-file', 'too-big', 'binary'] as const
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
  files,
}: {
  request: Pick<Request, 'name' | 'why' | 'inEnv'> & { file?: string | null; scope?: 'project' | 'global'; project?: string; kind?: Request['kind'] }
  /** the value, or null: refused; what it gave, to keep the card with its reason when it failed */
  onAnswer: (value: string | null) => Promise<{ ok: boolean; reason: string }> | void
  onFromEnv: (file: string) => Promise<{ ok: boolean; reason: string }> | void
  /** a secret that is a file: its path on the Mac, checked, then given — read by the main process, never here */
  files?: SecretFiles
}): React.JSX.Element {
  const [value, setValue] = useState('')
  // A failed write (the .env no longer ignored by git, a value it can't hold) keeps the card, said, never a silent drop.
  const [failed, setFailed] = useState('')
  const said = (out: { ok: boolean; reason: string } | void): void => setFailed(out && !out.ok ? out.reason : '')
  const answer = (v: string | null): void => void Promise.resolve(give(v)).then(said)
  const fromEnv = (file: string): void => void Promise.resolve(take(file)).then(said)
  // A secret that is a file (the session said so, `value`): picked or dropped, never a path typed out of the Finder.
  const kind = r.kind && r.kind !== 'text' && files ? r.kind : null
  const [picked, setPicked] = useState<string | null>(null)
  const [over, setOver] = useState(false)
  const [pasting, setPasting] = useState(!kind)
  const pick = (f: File): void => {
    const path = files?.pathOf(f) ?? ''
    if (path) void files?.check(path).then((out) => (out.ok && setPicked(out.path), setFailed(out.ok ? '' : out.reason)))
  }
  const ready = !!picked || !!value
  const store = (): void => {
    if (picked && files) void files.give(picked).then(said)
    else if (kind === 'file-path' && files && value) void files.give(value).then(said)
    else if (value) answer(value)
  }
  const drop = (e: React.DragEvent, enter: boolean | null): void => {
    if (!kind || !carriesFiles(e)) return
    e.preventDefault()
    e.stopPropagation()
    if (enter !== null) setOver(enter)
  }
  // Where it goes, said before it is pasted (Theo, 2026-11-11: « plus clair sur l'enregistrement : global à Jarvis,
  // au projet, ou dans un .env du projet »): a file of the repo, or Jarvis's vault for every project or this one.
  const project = r.project?.split('/').filter(Boolean).pop() ?? ''
  const to = r.file
    ? { icon: FileText, where: t('secretRequest.to.file', { file: r.file }), reach: t('secretRequest.to.fileReach') }
    : r.scope === 'global'
      ? { icon: Globe, where: t('secretRequest.to.vault'), reach: t('secretRequest.to.globalReach') }
      : { icon: Folder, where: t('secretRequest.to.vault'), reach: project ? t('secretRequest.to.projectReach', { project }) : t('secretRequest.to.thisProject') }
  return (
    <div
      onDragEnter={(e) => drop(e, true)}
      onDragOver={(e) => drop(e, null)}
      onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && drop(e, false)}
      onDrop={(e) => {
        drop(e, false)
        const f = kind && carriesFiles(e) ? e.dataTransfer.files[0] : undefined
        if (f) pick(f)
      }}
    >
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
        {kind && <SecretFilePick kind={kind} picked={picked} over={over} onFile={pick} />}
        {kind && !pasting && !picked && (
          <Button variant="link" size="inline" type="button" onClick={() => setPasting(true)} className="-mt-2 w-fit text-xs">
            {t(kind === 'file-path' ? 'secretRequest.file.pastePath' : 'secretRequest.file.pasteText')}
          </Button>
        )}
        {pasting && !picked && (
          <label className="flex h-10 min-w-0 items-center gap-2 rounded-control border border-muted bg-input px-3 transition-colors duration-120 focus-within:border-active">
            <KeyRound className="size-4 shrink-0 text-muted" />
            <input
              type={kind === 'file-path' ? 'text' : 'password'}
              value={value}
              autoFocus={!!kind}
              onChange={(e) => setValue(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && ready && store()}
              placeholder={t(kind === 'file-path' ? 'secretRequest.file.pathPlaceholder' : 'secretRequest.paste')}
              aria-label={r.name}
              className="h-full min-w-0 flex-1 bg-transparent font-mono text-sm text-default outline-none placeholder:font-sans placeholder:text-muted"
            />
          </label>
        )}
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
          <Button size="xs" disabled={!ready} onClick={store} aria-label={t('secretRequest.store')}>
            {t('secretRequest.store')}
            <Shortcut keys="↵" />
          </Button>
        </div>
      </QuestionFrame>
    </div>
  )
}

/** What a card needs for a secret that is a file: its path from a dropped or chosen file, the main process's check, the answer. */
type SecretFiles = {
  pathOf: (f: File) => string
  check: (path: string) => Promise<{ ok: boolean; reason: string; path: string }>
  give: (path: string) => Promise<{ ok: boolean; reason: string } | void>
}
