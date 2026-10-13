import { useEffect, useRef, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import {
  AlertTriangle,
  Check,
  File as FileIcon,
  Folder,
  GitBranch,
  Globe,
  RotateCcw,
  Smartphone,
  Sparkles,
  Square,
  SquareTerminal,
  X,
} from 'lucide-react'
import { cn } from 'cn'
import type { Ask } from '../../shared/entities'
import type { Project } from '../../shared/types'
import { SETUP_PIECES, type Activity, type Check as CheckRow, type SetupState } from '../../shared/setupPieces'
import { t } from '../../shared/i18n'
import { ProjectIcon } from '@/components/design/projectIcon'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import Terminal from './Terminal'

/**
 * The setup of a project, piece by piece (docs/design/maquettes/mise-en-place-fondation.html).
 * The foundation leads, not the conversation: the seven pieces on top, the piece
 * in the middle as its file stands on disk, the repo on the right where the
 * foundation's files appear, and Jarvis at the foot, in a line or a closed
 * question. Everything shown is read (the worktree, the transcript, Jarvis's
 * own proof of the commands); the person's gestures are said to the session.
 */
export default function SetupView({
  project,
  revision = false,
  onClose,
}: {
  project: Project
  /** a revision: the foundation exists; the AI rereads each piece against today's code */
  revision?: boolean
  onClose: () => void
}): React.JSX.Element {
  const [s, setS] = useState<SetupState | null>(null)
  const [folderId, setFolderId] = useState('')
  const [asks, setAsks] = useState<Ask[]>([])
  const [answers, setAnswers] = useState<Record<number, string>>({})
  const [failure, setFailure] = useState('')
  const [fixing, setFixing] = useState(false)
  const [fixText, setFixText] = useState('')
  const [conversation, setConversation] = useState(false)
  const [freeAnswer, setFreeAnswer] = useState('')
  // The piece just validated or passed: its button waits for the disk to follow.
  const [sent, setSent] = useState<string | null>(null)

  useEffect(() => {
    void window.atelier.startProjectSession(project.path, 'setup', revision).then((r) => !r.ok && setFailure(r.reason))
    void window.atelier.projectSession(project.path, 'setup').then((d) => d && setFolderId(d.folder))
  }, [project.path])

  useEffect(() => {
    const read = (): void => void window.atelier.setupView.state(project.path).then((x) => x && setS(x))
    read()
    const timer = setInterval(read, 1000)
    return () => clearInterval(timer)
  }, [project.path])

  useEffect(() => {
    if (!folderId) return
    void window.atelier.openDraft(folderId).then((d) => setAsks(d.asks))
    return window.atelier.onDraftChange((which, d) => which === folderId && setAsks(d.asks))
  }, [folderId])

  const current = s?.current ?? 0
  const piece = current >= 0 ? SETUP_PIECES[current] : null
  const status = s && current >= 0 ? s.statuses[current] : 'todo'
  useEffect(() => setSent(null), [current, status])

  // ⌘↵ validates, like the button.
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && piece && status === 'draft' && !sent) validate()
      if (e.key === 'j' && (e.metaKey || e.ctrlKey)) setConversation((c) => !c)
      // 1, 2, 3 answer the question, outside a text field.
      const n = Number(e.key)
      const field = (e.target as HTMLElement | null)?.closest('input, textarea, .xterm')
      if (question && !field && n >= 1 && n <= question.options.length) answer(question.options[n - 1].label)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const ask = asks[0]
  const qi = ask ? ask.questions.findIndex((_, i) => answers[i] === undefined) : -1
  const question = ask && qi >= 0 ? ask.questions[qi] : null
  const answer = (label: string): void => {
    if (!ask) return
    const next = { ...answers, [qi]: label }
    if (ask.questions.every((_, i) => next[i] !== undefined)) {
      const text = ask.questions.map((q, i) => `${q.header || `Q${i + 1}`} — ${q.question}\nRéponse : ${next[i]}`).join('\n\n')
      void window.atelier.replyAsk(folderId, ask.qid, text)
      setAsks((l) => l.filter((x) => x.qid !== ask.qid))
      setAnswers({})
    } else setAnswers(next)
  }

  const validate = (): void => {
    if (!piece) return
    setSent(piece.id)
    void window.atelier.setupView.validate(project.path, piece.id)
  }
  const pass = (): void => {
    if (!piece) return
    setSent(piece.id)
    void window.atelier.setupView.skip(project.path, piece.id)
  }
  const sendFix = (): void => {
    if (!piece || !fixText.trim()) return
    void window.atelier.setupView.fix(project.path, piece.id, fixText)
    setFixText('')
    setFixing(false)
  }

  // « Jarvis travaille » only while the session answers (its own hooks say so); otherwise it's yours.
  const mode: 'work' | 'ask' | 'idle' = question ? 'ask' : sent ? 'work' : !s?.alive || !s.busy ? 'idle' : status === 'draft' ? 'idle' : 'work'
  // Working: what Jarvis is doing right now. Otherwise, what it last said (often the why of a question).
  const doing = s?.activity?.at(-1)
  const said = (s?.last ?? '').split('\n').find((l) => l.trim())
  const line = mode === 'work' && doing ? actionText(doing) : (said ?? t('setupView.reading'))

  return (
    <div className="absolute inset-0 z-30 flex flex-col bg-surface-travail">
      <div className="flex h-11 shrink-0 items-center gap-2 border-b px-3">
        <Button variant="ghost" size="icon" className="size-7 text-muted-foreground" onClick={onClose} aria-label={t('common.close')}>
          <X className="size-4" />
        </Button>
        <ProjectIcon project={project.path} name={project.name} size={16} />
        <span className="text-page font-medium">{t('setupSession.title')}</span>
        <span className="text-page text-muted-foreground">· {project.name}</span>
        <span className="ml-2 inline-flex items-center gap-1.5 text-note text-muted-foreground">
          {current === -1 ? (
            <>
              <Check className="size-3.5" />
              {t('setupView.state.done')}
            </>
          ) : (
            <>
              <i className={cn('mep-pulse', mode === 'ask' && 'mep-ask', mode === 'idle' && 'mep-idle')} />
              {t(`setupView.state.${mode}`)}
            </>
          )}
        </span>
        <span className="flex-1" />
        {s?.alive ? (
          <Button variant="ghost" size="sm" className="h-7 gap-1.5 text-ui" onClick={() => void window.atelier.stopProjectSession(project.path, 'setup')}>
            <Square className="size-3" />
            {t('discussion.stop')}
          </Button>
        ) : (
          <Button variant="outline" size="sm" className="h-7 gap-1.5 text-ui" onClick={() => void window.atelier.startProjectSession(project.path, 'setup')}>
            <RotateCcw className="size-3.5" />
            {t('setupView.resume')}
          </Button>
        )}
      </div>

      <div className="flex min-h-0 flex-1">
        <div className="relative flex min-w-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 overflow-auto px-8 pb-44">
            <div className="mx-auto max-w-[760px]">
              {/* The progression, then the piece and its actions: held at the top while a long
                  draft scrolls under them (a sticky stepper, actions on the title's line). */}
              <div className="sticky top-0 z-10 -mx-2 mb-4 bg-surface-travail px-2 pt-6 pb-3">
                <div className="mb-5 grid gap-1.5" style={{ gridTemplateColumns: `repeat(${SETUP_PIECES.length}, minmax(0, 1fr))` }}>
                  {SETUP_PIECES.map((p, i) => {
                    const st = s?.statuses[i] ?? 'todo'
                    return (
                      <div
                        key={p.id}
                        className={cn(
                          'flex min-w-0 flex-col gap-1.5',
                          st === 'done' && 'mep-done',
                          st === 'skip' && 'mep-skip',
                          i === current && 'mep-on',
                          i === current && mode === 'work' && 'mep-writing',
                        )}
                      >
                        <span className={cn('truncate text-note', i === current ? 'font-medium text-foreground' : 'text-muted-foreground')}>
                          {p.name}
                          {p.optional && <span className="text-trait"> ·</span>}
                        </span>
                        <div className="mep-bar" />
                      </div>
                    )
                  })}
                </div>
                {piece && s && (
                  <div className="flex items-end gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="mb-1 font-mono text-note text-muted-foreground">
                        {current + 1}/{SETUP_PIECES.length}
                        {piece.optional ? ` · ${t('setupView.optional')}` : ''}
                      </div>
                      <div className="flex items-baseline gap-2">
                        <h2 className="text-[15px] font-semibold">{piece.title}</h2>
                        <span className="truncate font-mono text-note text-muted-foreground">{piece.file}</span>
                      </div>
                    </div>
                    {piece.optional && (
                      <Button variant="ghost" size="sm" className="h-7 text-ui text-muted-foreground" disabled={!!sent} onClick={pass}>
                        {t('setupView.pass')}
                      </Button>
                    )}
                    <Button variant="ghost" size="sm" className="h-7 text-ui" disabled={status !== 'draft'} onClick={() => setFixing((f) => !f)}>
                      {t('setupView.fix')}
                    </Button>
                    <Button size="sm" className="h-7 gap-1.5 text-ui" disabled={status !== 'draft' || !!sent} onClick={validate}>
                      {sent ? t('setupView.committing') : current === SETUP_PIECES.length - 1 ? t('setupView.validateLast') : t('setupView.validate')}
                      <kbd className="rounded border border-black/20 px-1 font-mono text-micro">⌘↵</kbd>
                    </Button>
                  </div>
                )}
              </div>

              {failure && (
                <p className="mb-4 flex items-center gap-2 text-ui text-etat-danger-texte">
                  <AlertTriangle className="size-4" />
                  {failure}
                </p>
              )}

              {piece && s ? (
                <section key={piece.id} className="mep-enter">
                  {fixing && (
                    <div className="mb-3.5 flex gap-2">
                      <input
                        autoFocus
                        value={fixText}
                        onChange={(e) => setFixText(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && sendFix()}
                        placeholder={t('setupView.fixPlaceholder')}
                        className="h-8 flex-1 rounded-md border bg-surface-panneau px-2.5 text-ui outline-none focus:border-foreground/40"
                      />
                      <Button size="sm" variant="outline" className="h-8" onClick={sendFix}>
                        {t('setupView.send')}
                      </Button>
                    </div>
                  )}
                  {piece.id === 'parts' ? (
                    <Parts s={s} />
                  ) : s.text.trim() && !sent ? (
                    <div className="rounded-md border bg-card px-5 py-3.5">
                      <Blocks text={s.text} reset={piece.id} />
                    </div>
                  ) : (
                    <Writing activity={s.activity ?? []} />
                  )}

                </section>
              ) : s && revision && s.alive ? (
                <section className="mep-enter">
                  <div className="mb-3.5 text-[15px] font-semibold">{t('setupView.revising')}</div>
                  <Writing activity={s.activity ?? []} />
                </section>
              ) : s ? (
                <Done s={s} onPr={() => void window.atelier.setupView.say(project.path, t('setupView.prMessage'))} />
              ) : null}
            </div>
          </div>

          {/* Jarvis: a line, or a closed question; the conversation folded behind ⌘J. */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 px-8 pb-4">
            <div
              className={cn(
                'pointer-events-auto mx-auto max-w-[760px] overflow-hidden rounded-lg border bg-surface-elevee shadow-[0_8px_30px_rgb(0_0_0/0.35)]',
                question && 'ring-1 ring-etat-attention/50',
              )}
            >
              {conversation && s?.alive && (
                <div className="h-[46vh] border-b">
                  <Terminal id={s.key} cwd={s.cwd} slug={project.name} type="feature" active session={s.session} />
                </div>
              )}
              {question && (
                <div className="mep-enter px-3 pt-3">
                  {/* A question reads on its own: its subject, the question whole, then each
                      answer with what it means. */}
                  <div className="text-note text-muted-foreground">{question.header}</div>
                  <p className="mt-0.5 mb-2.5 text-ui font-medium">{question.question}</p>
                  {question.context && (
                    <p className="-mt-1 mb-2.5 text-note whitespace-pre-line text-muted-foreground">{question.context}</p>
                  )}
                  <div className="grid gap-1.5">
                    {question.options.map((o, i) => (
                      <button
                        key={o.label}
                        onClick={() => answer(o.label)}
                        className={cn(
                          'flex items-start gap-2.5 rounded-md border bg-card px-3 py-2 text-left hover:border-foreground/40',
                          i === 0 && 'border-foreground/40',
                        )}
                      >
                        <span className="mt-px font-mono text-micro text-muted-foreground">{i + 1}</span>
                        <span className="min-w-0">
                          <span className="block text-ui">{o.label}</span>
                          {o.description && <span className="block text-note text-muted-foreground">{o.description}</span>}
                        </span>
                      </button>
                    ))}
                  </div>
                  {/* The right answer isn't necessarily in the list it came up with. */}
                  <Input
                    value={freeAnswer}
                    onChange={(e) => setFreeAnswer(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key !== 'Enter' || !freeAnswer.trim()) return
                      e.preventDefault()
                      answer(freeAnswer.trim())
                      setFreeAnswer('')
                    }}
                    placeholder={t('setupView.freeAnswer')}
                    className="mt-1.5 h-8"
                  />
                </div>
              )}
              <div className="flex items-center gap-2 px-3 py-2.5 text-ui">
                <span className="inline-flex shrink-0 items-center gap-1.5 font-semibold">
                  <i className={cn('mep-pulse', mode === 'ask' && 'mep-ask', mode === 'idle' && 'mep-idle')} />
                  Jarvis
                </span>
                <span key={line} className="mep-block min-w-0 flex-1 truncate text-muted-foreground">
                  {line}
                </span>
                <button onClick={() => setConversation((c) => !c)} className="flex shrink-0 items-center gap-1 text-note text-muted-foreground hover:text-foreground">
                  {conversation ? t('setupView.fold') : t('setupView.conversation')}
                  <kbd className="rounded border px-1 font-mono text-micro">⌘J</kbd>
                </button>
              </div>
            </div>
          </div>
        </div>

        {s && <Repo s={s} />}
      </div>
    </div>
  )
}

/** An action of the AI, in words: « Lit app/lib/main.dart ». */
const actionText = (a: Activity): string => `${t(`setupView.verb.${a.verb}`)}${a.target ? ` ${a.target}` : ''}`

/**
 * Waiting for the draft: lines that draw themselves where the text will be, and
 * the AI's last actions sliding in underneath — what it reads, searches, runs.
 */
function Writing({ activity = [] }: { activity?: Activity[] }): React.JSX.Element {
  const last = activity.slice(-4)
  return (
    <div className="rounded-md border bg-card px-5 py-4">
      <div className="flex flex-col gap-2.5">
        <div className="mep-skel w-[86%]" />
        <div className="mep-skel w-[72%]" style={{ animationDelay: '120ms' }} />
        <div className="mep-skel w-[80%]" style={{ animationDelay: '240ms' }} />
      </div>
      {last.length > 0 && (
        <ul className="mt-4 flex flex-col gap-1 border-t pt-3">
          {last.map((a, i) => (
            <li
              key={a.id}
              className={cn(
                'mep-act relative flex items-center gap-2 truncate pl-3 font-mono text-note',
                i === last.length - 1 ? 'mep-now text-foreground/90' : 'text-muted-foreground',
              )}
            >
              <span className="font-sans">{t(`setupView.verb.${a.verb}`)}</span>
              <span className="truncate">{a.target}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/**
 * The piece's text, block by block. A block that appears is written in, blurred
 * then sharp, one after the other; a block rewritten after an answer shimmers.
 */
function Blocks({ text, reset }: { text: string; reset: string }): React.JSX.Element {
  const seen = useRef<{ piece: string; blocks: Set<string>; count: number }>({ piece: '', blocks: new Set(), count: 0 })
  if (seen.current.piece !== reset) seen.current = { piece: reset, blocks: new Set(), count: 0 }
  const blocks = text
    .replace(/^# .*\n+/, '')
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean)
  const firstTime = seen.current.blocks.size === 0
  let fresh = 0
  const out = blocks.map((b, i) => {
    const isNew = !seen.current.blocks.has(b)
    const delay = isNew ? fresh++ * 140 : 0
    return (
      <div
        key={`${i}:${b}`}
        className={cn('doc', isNew && (firstTime ? 'mep-block' : 'mep-fresh'))}
        style={isNew ? { animationDelay: `${delay}ms` } : undefined}
      >
        <ReactMarkdown>{b}</ReactMarkdown>
      </div>
    )
  })
  useEffect(() => {
    blocks.forEach((b) => seen.current.blocks.add(b))
  })
  return <div className="flex flex-col gap-2.5 text-[14px] leading-[23px]">{out}</div>
}

const SEE_ICON: Record<string, React.ReactNode> = {
  simulator: <Smartphone className="size-3" />,
  browser: <Globe className="size-3" />,
  terminal: <SquareTerminal className="size-3" />,
}

/** The parts, from jarvis.yaml, and Jarvis's proof of each command. */
function Parts({ s }: { s: SetupState }): React.JSX.Element {
  if (s.partsError) return <p className="rounded-md border bg-card px-4 py-3 text-ui text-etat-attention-texte">{s.partsError}</p>
  if (!s.parts) return <Writing activity={s.activity ?? []} />
  const red = s.checks.filter((c) => c.status === 'red')
  const running = s.checks.some((c) => c.status === 'running' || c.status === 'pending')
  return (
    <div className="overflow-hidden rounded-md border bg-card">
      {s.parts.map((p, i) => (
        <div
          key={p.path}
          className="mep-block grid grid-cols-[170px_1fr_auto] items-center gap-3 border-b px-3.5 py-2.5 last:border-b-0"
          style={{ animationDelay: `${i * 160}ms` }}
        >
          <div className="min-w-0">
            <div className="truncate font-mono text-ui">{p.path}</div>
            <div className="mt-0.5 inline-flex items-center gap-1 text-note text-muted-foreground">
              {SEE_ICON[p.see]}
              {t(`setupView.see.${p.see as 'simulator' | 'browser' | 'terminal' | 'none'}`)}
            </div>
          </div>
          <div className="min-w-0 text-ui text-foreground/80">{p.role}</div>
          <div className="flex gap-1.5">
            {s.checks
              .filter((c) => c.part === p.path)
              .map((c) => (
                <Chip key={c.kind} c={c} />
              ))}
          </div>
        </div>
      ))}
      {(red.length > 0 || running) && (
        <div className="mep-block flex items-start gap-2 border-t px-3.5 py-2.5 text-note text-muted-foreground">
          {running ? (
            t('setupView.proving')
          ) : (
            <>
              <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-etat-attention" />
              <span>{t('setupView.red', { list: red.map((c) => `${c.kind} (${c.part})`).join(', ') })}</span>
            </>
          )}
        </div>
      )}
    </div>
  )
}

function Chip({ c }: { c: CheckRow }): React.JSX.Element {
  return (
    <span
      title={c.log || t(`setupView.check.${c.status}`)}
      className={cn(
        'inline-flex h-[22px] items-center gap-1 rounded-full border px-2 font-mono text-micro text-muted-foreground transition-colors',
        c.status === 'running' && 'mep-chip-run border-etat-actif/50 text-foreground',
        c.status === 'ok' && 'border-etat-succes/40 text-etat-succes-texte',
        c.status === 'red' && 'border-etat-attention/40 bg-etat-attention/10 text-etat-attention-texte',
        c.status === 'later' && 'border-dashed',
      )}
    >
      <span key={c.status} className={cn('mep-ic grid size-3 place-items-center', (c.status === 'ok' || c.status === 'red') && 'mep-pop')}>
        {c.status === 'ok' && <Check className="size-3" />}
        {c.status === 'red' && <AlertTriangle className="size-3" />}
      </span>
      {c.kind}
    </span>
  )
}

/** The repo: what the AI read lights up; the foundation's files appear as they're committed. */
function Repo({ s }: { s: SetupState }): React.JSX.Element {
  const before = useRef<Set<string>>(new Set())
  const flashing = s.read.filter((r) => !before.current.has(r))
  // What the AI is reading right now: its first-level entry is marked.
  const now = s.activity?.at(-1)
  const nowEntry =
    now && (now.verb === 'read' || now.verb === 'search' || now.verb === 'write')
      ? (() => {
          const parts = now.target.replace(/^« .* » dans /, '').split('/')
          return parts.length > 1 ? `${parts[0]}/` : parts[0]
        })()
      : ''
  useEffect(() => {
    s.read.forEach((r) => before.current.add(r))
  })
  const foundation = SETUP_PIECES.filter((p, i) => p.file.startsWith('.jarvis/') && s.statuses[i] !== 'todo' && s.statuses[i] !== 'skip')
  const agentsNew = s.statuses[SETUP_PIECES.length - 1] === 'done'
  return (
    <aside className="flex w-[300px] shrink-0 flex-col border-l bg-sidebar">
      <div className="flex h-9 shrink-0 items-center gap-2 px-3 text-note text-muted-foreground shadow-[inset_0_-1px_0_var(--border)]">
        <span className="font-medium text-foreground/80">{t('setupView.repo')}</span>
        <span className="flex-1" />
        <span className="font-mono text-micro">jarvis/setup</span>
      </div>
      <div className="min-h-0 flex-1 overflow-auto py-1">
        {foundation.length > 0 && (
          <>
            <Row icon={<Folder className="size-3.5 text-trait" />} name=".jarvis/" fresh />
            {foundation.map((p) => (
              <Row
                key={p.id}
                indent
                fresh
                icon={<Sparkles className="size-3.5 text-etat-actif-texte" />}
                name={p.file.replace('.jarvis/', '')}
                badge={s.statuses[SETUP_PIECES.indexOf(p)] === 'done' ? t('setupView.new') : t('setupView.draft')}
              />
            ))}
          </>
        )}
        {s.tree
          .filter((e) => e.name !== '.jarvis')
          .map((e) => {
            const key = e.dir ? `${e.name}/` : e.name
            return (
              <Row
                key={key}
                icon={e.dir ? <Folder className="size-3.5 text-trait" /> : <FileIcon className="size-3.5 text-trait" />}
                name={key}
                read={s.read.includes(key)}
                flash={flashing.includes(key)}
                now={key === nowEntry}
                badge={key === 'AGENTS.md' && agentsNew ? t('setupView.new') : undefined}
              />
            )
          })}
      </div>
      <div className="flex shrink-0 items-center gap-1.5 px-3 py-2.5 text-note text-muted-foreground shadow-[inset_0_1px_0_var(--border)]">
        <GitBranch className="size-3.5" />
        {t('setupView.commits', { count: s.commits })}
      </div>
    </aside>
  )
}

function Row({
  icon,
  name,
  indent,
  read,
  flash,
  fresh,
  badge,
  now,
}: {
  icon: React.ReactNode
  name: string
  indent?: boolean
  read?: boolean
  flash?: boolean
  fresh?: boolean
  badge?: string
  now?: boolean
}): React.JSX.Element {
  return (
    <div
      className={cn(
        'relative flex h-[30px] items-center gap-2 pr-3 text-foreground/80',
        indent ? 'pl-7' : 'pl-3',
        flash && 'mep-read',
        fresh && 'mep-new',
        now && 'mep-now bg-accent/40 text-foreground',
      )}
    >
      {icon}
      <span className="truncate font-mono text-[12.5px]">{name}</span>
      {badge ? (
        <span className="ml-auto rounded border px-1 text-[10px] text-muted-foreground">{badge}</span>
      ) : read ? (
        <i className="ml-auto size-1.5 rounded-full bg-trait" title={t('setupView.read')} />
      ) : null}
    </div>
  )
}

/** The end: the foundation assembles, then waits for the PR. */
function Done({ s, onPr }: { s: SetupState; onPr: () => void }): React.JSX.Element {
  const written = SETUP_PIECES.filter((_, i) => s.statuses[i] === 'done')
  const passed = SETUP_PIECES.filter((_, i) => s.statuses[i] === 'skip')
  return (
    <div className="mep-enter rounded-md border bg-card px-6 pt-9 pb-7 text-center">
      <div className="mep-orb mx-auto mb-4 grid size-14 place-items-center rounded-full bg-surface-elevee ring-1 ring-border">
        <svg viewBox="0 0 24 24" className="size-6 fill-none stroke-current stroke-2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M20 6 9 17l-5-5" />
        </svg>
      </div>
      <h2 className="mb-1.5 text-[18px] font-semibold">{t('setupView.doneTitle')}</h2>
      <p className="mx-auto max-w-[52ch] text-ui text-muted-foreground">
        {t('setupView.doneText', { count: written.length })}
        {passed.length > 0 && ` ${t('setupView.donePassed', { list: passed.map((p) => p.name).join(', ') })}`}
      </p>
      <div className="mx-auto mt-5 max-w-[460px] overflow-hidden rounded-md border text-left">
        {written.map((p, i) => (
          <div key={p.id} className="mep-rise flex h-[34px] items-center gap-2.5 border-b px-3.5 last:border-b-0" style={{ animationDelay: `${350 + i * 90}ms` }}>
            <Check className="size-3.5 text-etat-succes" />
            <span className="font-mono text-note">{p.file}</span>
            <span className="ml-auto text-note text-muted-foreground">{t('setupView.committed')}</span>
          </div>
        ))}
      </div>
      <div className="mt-5 flex items-center justify-center gap-3">
        {s.pr ? (
          <>
            <span className="text-ui text-muted-foreground">{t('setupView.prOpened', { number: s.pr.number })}</span>
            <Button size="sm" className="h-7 text-ui" onClick={() => window.open(s.pr!.url, '_blank')}>
              {t('setupView.seePr')}
            </Button>
          </>
        ) : (
          <Button size="sm" className="h-7 text-ui" onClick={onPr}>
            {t('setupView.openPr')}
          </Button>
        )}
      </div>
    </div>
  )
}
