import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowUp,
  ChevronRight,
  CornerDownRight,
  FileText,
  Folder,
  FolderInput,
  FolderPlus,
  PenTool,
  RotateCcw,
  Search,
  Square,
  SquareTerminal,
  X,
} from 'lucide-react'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { cn } from 'cn'
import type { Ask } from '../../shared/entities'
import {
  CREATION_FOLDER_ID,
  CREATION_TERMINAL_KEY,
  isMono,
  nodeOfKey,
  parseKey,
  readinessOf,
  serverOf,
  tokenVarsOf,
  treeOf,
  type CreationMode,
  type Decision,
  type TreeNode,
} from '../../shared/creation'
import { importTreeOf, visibleNodes } from '../../shared/import'
import { aiDone, leftToYou, readyLines } from '../../shared/readiness'
import { Banner } from '@/components/design/banner'
import type { FolderNode } from '../../shared/types'
import type { ProjectSheet } from '../../shared/demo'
import { Checkbox } from '@/components/ui/checkbox'
import { ReadyDetail, ReadyEntry, SheetDetail } from './CreationReady'
import { AddProjectDialog, ImportFolderChoice } from './CreationImport'
import type { ConversationLine } from '../../shared/conversation'
import { planOf, type CreationStepRow } from '../../shared/creationPlan'
/** What the main process reads for this screen (preload: CreationStatus). */
type CreationStatus = Awaited<ReturnType<typeof window.atelier.creation>>
import { formatDuration, formatTokens } from '../../shared/format'
import { t, type MessageKey } from '../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { StateIcon, StateLabel, type StateName } from '@/components/design/state'
import { Shortcut } from '@/components/design/misc'
import { submitOnCmdEnter } from '@/components/design/dialog'
import StackLogo from './StackLogo'
import Terminal from './Terminal'

/**
 * Creating a project with the AI (ticket 15), in the shape of the approved
 * mock-up (`prototype/creation`): the conversation on the left — the creation
 * session, its questions as cards —, the project on the right as the tree of
 * what will exist on disk, and the selected node's decisions, editable in
 * place. Everything is read from the draft and the session's transcript, every
 * second and a half, like the rest of Jarvis. Nothing is created here.
 *
 * The same screen imports an existing project (ticket 17, `mode="import"`):
 * the folder is chosen first, then the session reads it; the tree shows the
 * project as it is, its sub-projects checked, and « Ajouter le projet » ends.
 * Both end with « Prêt pour un premier ticket ».
 */
export default function Creation({
  onClose,
  mode = 'create',
}: {
  onClose: () => void
  mode?: CreationMode
}): React.JSX.Element {
  const [s, setS] = useState<CreationStatus | null>(null)
  const [selected, setSelected] = useState('root')
  const [flash, setFlash] = useState<Set<string>>(new Set())
  const [input, setInput] = useState('')
  const [sendError, setSendError] = useState('')
  const [confirm, setConfirm] = useState(false)
  const [restart, setRestart] = useState(false)
  const [terminal, setTerminal] = useState(false)
  const [env, setEnv] = useState<Record<string, boolean>>({})
  const [adding, setAdding] = useState(false)
  // An imported project's folders, read once its folder is known.
  const [folders, setFolders] = useState<FolderNode[]>([])
  const seen = useRef<Map<string, string> | null>(null)

  // The draft, its session and its conversation: read like the rest, by polling.
  useEffect(() => {
    let alive = true
    const read = (): void =>
      void window.atelier.creation(mode).then((r) => {
        if (!alive) return
        // A decision written since the last read lights up a moment: you see where the AI writes.
        const before = seen.current
        const changed = before ? r.decisions.filter((d) => before.get(d.key) !== d.updated_at).map((d) => d.key) : []
        seen.current = new Map(r.decisions.map((d) => [d.key, d.updated_at]))
        if (changed.length > 0) {
          setFlash(new Set(changed))
          setTimeout(() => alive && setFlash(new Set()), 900)
        }
        setS(r)
      })
    read()
    const timer = setInterval(read, 1500)
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [mode])

  const project = s?.creation.project ?? ''
  useEffect(() => {
    if (mode === 'import' && project) void window.atelier.importFolders().then(setFolders)
  }, [mode, project])

  // Whether each token's variable is set: its presence only, never its value.
  const vars = useMemo(() => tokenVarsOf(s?.decisions ?? []).join(','), [s?.decisions])
  useEffect(() => {
    if (vars) void window.atelier.envHas(vars.split(',')).then(setEnv)
  }, [vars])

  // Esc leaves, unless a dialog or a field has it: the session lives on.
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape' || confirm || restart || adding) return
      const el = e.target as HTMLElement | null
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return
      if (document.querySelector('[role="dialog"], [role="alertdialog"]')) return
      onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [confirm, restart, adding, onClose])

  if (!s) return <div className="fixed inset-0 z-50 bg-surface-travail" />
  // Importing: the folder first.
  if (mode === 'import' && !s.creation.project) return <ImportFolderChoice onClose={onClose} />

  const { creation, decisions, asks, lines, alive, busy } = s
  const folderId = CREATION_FOLDER_ID(creation.id)
  const pending = asks[0] ?? null
  const started = creation.session !== ''
  const importing = mode === 'import'
  const tree = importing ? importTreeOf(decisions, folders) : treeOf(decisions)
  const ready = readyLines(decisions, { mode, declared: s.declared, github: s.github, sheet: s.sheet, env })
  // The AI has written its part and waits: what's left is yours, said once, in the banner.
  const finished = started && !busy && !pending && aiDone(ready)
  const left = finished ? leftToYou(ready) : []
  const status: { state: StateName; label: string; muted: boolean } = pending
    ? { state: 'waitingOnYou', label: t('creation.state.waitingOnYou'), muted: false }
    : busy
      ? { state: 'active', label: t('creation.state.working'), muted: true }
      : !started
        ? { state: 'pending', label: t('creation.state.notStarted'), muted: true }
        : finished
          ? { state: 'done', label: t('creation.state.finished'), muted: false }
          : !alive
            ? { state: 'stopped', label: t('creation.state.stopped'), muted: true }
            : { state: 'pending', label: t('creation.state.yourTurn'), muted: true }
  const primary = importing ? (
    <Button size="sm" className="h-7 gap-1.5 text-ui" onClick={() => setAdding(true)}>
      {t('import.add.open')}
    </Button>
  ) : (
    <Button size="sm" className="h-7 gap-1.5 text-ui" disabled={decisions.length === 0} onClick={() => setConfirm(true)}>
      {t('creation.panel.create')}
    </Button>
  )

  const send = (): void => {
    const text = input.trim()
    if (!text) return
    setInput('')
    setSendError('')
    void window.atelier.creationSend(text, mode).then((r) => {
      if (!r.ok) {
        setInput(text)
        setSendError(t('creation.input.failed', { reason: r.reason }))
      }
    })
  }

  const goTo = (key: string): void => {
    setSelected(nodeOfKey(key))
    setTimeout(() => document.getElementById(`decision-${key}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 50)
    setFlash(new Set([key]))
    setTimeout(() => setFlash(new Set()), 900)
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-surface-travail text-foreground">
      {/* The page header: the title, the facts, the verbs of the moment. */}
      <header
        className="flex h-11 shrink-0 items-center gap-3 border-b pl-24 pr-3"
        style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}
      >
        {importing ? <FolderInput className="size-4 text-muted-foreground" /> : <FolderPlus className="size-4 text-muted-foreground" />}
        <h1 className="text-page font-semibold">{importing ? t('import.title') : t('creation.title')}</h1>
        <span className="flex items-center gap-2 text-note text-muted-foreground">
          <StateLabel state={status.state} label={status.label} muted={status.muted} />
          {started && (
            <>
              <span className="h-3 w-px bg-border" />
              <span className="font-mono">{formatDuration(s.workedMs)}</span>
              <span>·</span>
              <span className="font-mono">{t('creation.tokens', { tokens: formatTokens(s.tokens) })}</span>
            </>
          )}
        </span>
        <span className="flex-1" />
        <span className="flex items-center gap-1" style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}>
          {busy && (
            <Button variant="ghost" size="sm" className="h-7 gap-1.5 text-ui" onClick={() => void window.atelier.creationStop(mode)}>
              <Square className="size-3" /> {t('creation.stop')}
            </Button>
          )}
          {started && (
            <Button variant="ghost" size="sm" className="h-7 gap-1.5 text-ui" onClick={() => setRestart(true)}>
              <RotateCcw className="size-3.5" /> {t('creation.restart')}
            </Button>
          )}
          <Button variant="ghost" size="sm" className="h-7 gap-1.5 text-ui" onClick={onClose}>
            <X className="size-3.5" /> {t('creation.quit')} <Shortcut keys="Esc" />
          </Button>
        </span>
      </header>

      {finished && (
        <Banner
          title={left.length > 0 ? t('ready.left.title', { count: left.length }) : t('ready.left.none')}
          detail={
            left.length > 0 ? (
              <span className="flex items-center gap-1">
                {left.map((l, i) => (
                  <span key={l.id} className="flex items-center gap-1">
                    {i > 0 && <span>·</span>}
                    <button type="button" className="rounded-[4px] px-1 hover:bg-accent/60 hover:text-foreground" onClick={() => setSelected(l.target)}>
                      {l.label}
                    </button>
                  </span>
                ))}
              </span>
            ) : undefined
          }
          action={primary}
        />
      )}

      <div className="flex min-h-0 flex-1">
        {/* Left: the conversation */}
        <section className="flex w-[44%] min-w-[420px] flex-col border-r bg-surface-panneau">
          {alive && (
            <div className="flex h-9 shrink-0 items-center justify-end px-2 shadow-[inset_0_-1px_0_var(--border)]">
              <Button variant="ghost" size="sm" className="h-7 gap-1.5 text-note text-muted-foreground" onClick={() => setTerminal((v) => !v)}>
                <SquareTerminal className="size-3.5" />
                {terminal ? t('creation.showConversation') : t('creation.showTerminal')}
              </Button>
            </div>
          )}
          <div className="relative min-h-0 flex-1">
            {terminal && alive ? (
              <Terminal id={CREATION_TERMINAL_KEY(creation.id)} cwd={creation.folder} slug="" type="feature" active session={creation.session} />
            ) : (
              <Conversation
                key={creation.id}
                empty={importing ? t('import.conversation.empty') : t('creation.conversation.empty')}
                lines={lines}
                ask={pending}
                folderId={folderId}
                thinking={busy && !pending}
                onGo={goTo}
              />
            )}
          </div>
          <div className="border-t p-3">
            {sendError && <p className="mb-2 text-note text-etat-danger-texte">{sendError}</p>}
            <div className="flex items-end gap-2 rounded-md border bg-card px-3 py-2">
              <Textarea
                rows={started ? 1 : 3}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault()
                    send()
                  }
                }}
                placeholder={!started ? t('creation.input.first') : pending ? t('creation.input.question') : t('creation.input.next')}
                className="max-h-40 min-h-0 flex-1 resize-none border-0 bg-transparent p-0 text-ui shadow-none focus-visible:ring-0 dark:bg-transparent"
              />
              <Button size="icon" className="size-6 shrink-0" aria-label={t('creation.input.send')} onClick={send} disabled={!input.trim()}>
                <ArrowUp className="size-3.5" />
              </Button>
            </div>
          </div>
        </section>

        {/* Right: the project being built */}
        <section className="flex min-w-0 flex-1 flex-col">
          <div className="flex h-11 shrink-0 items-center gap-3 border-b px-4">
            <span className="text-ui font-medium">{t('creation.panel.title')}</span>
            {importing && <span className="truncate font-mono text-note text-muted-foreground">{creation.project.replace(/^\/Users\/[^/]+/, '~')}</span>}
            <span className="flex-1" />
            {/* Once finished, the banner carries it: one action, one place. */}
            {!finished && primary}
          </div>
          <div className="flex min-h-0 flex-1">
            <div className="w-[300px] shrink-0 overflow-y-auto border-r px-2 py-3">
              <ProjectTree tree={tree} selected={selected} flash={flash} onSelect={setSelected} importing={importing} />
              <ReadyEntry lines={ready} selected={selected === 'ready'} onSelect={() => setSelected('ready')} />
            </div>
            <div className="min-w-0 flex-1 overflow-y-auto px-5 py-4">
              {selected === 'ready' ? (
                <ReadyDetail lines={ready} />
              ) : selected === 'sheet' ? (
                <SheetDetail decisions={decisions} sheet={s.sheet as ProjectSheet | null} mode={mode} flash={flash} />
              ) : (
                <NodeDetail node={tree.find((n) => n.id === selected) ?? null} flash={flash} env={env} mode={mode} />
              )}
            </div>
          </div>
        </section>
      </div>

      <ConfirmDialog
        open={confirm}
        decisions={decisions}
        env={env}
        state={creation.state}
        run={s.run}
        onClose={() => setConfirm(false)}
        onFinished={() => {
          setConfirm(false)
          onClose()
        }}
      />
      {importing && (
        <AddProjectDialog
          open={adding}
          lines={ready}
          onClose={() => setAdding(false)}
          onAdded={() => {
            setAdding(false)
            onClose()
          }}
        />
      )}

      <AlertDialog open={restart} onOpenChange={(o) => !o && setRestart(false)}>
        <AlertDialogContent
          onKeyDown={submitOnCmdEnter(() => {
            setRestart(false)
            void window.atelier.creationRestart(mode).then(() => {
              seen.current = null
              setSelected('root')
            })
          })}
        >
          <AlertDialogHeader>
            <AlertDialogTitle>{t('creation.restartTitle')}</AlertDialogTitle>
            <AlertDialogDescription>{t('creation.restartDetail')}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="h-7 text-ui">
              {t('creation.confirm.cancel')} <Shortcut keys="Esc" />
            </AlertDialogCancel>
            <Button
              size="sm"
              className="h-7 gap-1.5 text-ui"
              onClick={() => {
                setRestart(false)
                void window.atelier.creationRestart(mode).then(() => {
                  seen.current = null
                  setSelected('root')
                })
              }}
            >
              {t('creation.restartConfirm')} <Shortcut keys="⌘↵" />
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

// ── Left side ─────────────────────────────────────────────────────────────

function Conversation({
  empty,
  lines,
  ask,
  folderId,
  thinking,
  onGo,
}: {
  empty: string
  lines: ConversationLine[]
  ask: Ask | null
  folderId: string
  thinking: boolean
  onGo: (key: string) => void
}): React.JSX.Element {
  const scroller = useRef<HTMLDivElement>(null)
  // Stuck to the bottom until you scroll up to read.
  const stuck = useRef(true)
  useEffect(() => {
    const z = scroller.current
    if (z && stuck.current) z.scrollTop = z.scrollHeight
  }, [lines.length, ask?.qid, thinking])

  return (
    <div
      ref={scroller}
      onScroll={(e) => {
        const z = e.currentTarget
        stuck.current = z.scrollHeight - z.scrollTop - z.clientHeight < 24
      }}
      className="h-full overflow-y-auto px-4 py-4"
    >
      <div className="flex flex-col gap-3">
        {lines.length === 0 && !ask && <p className="text-ui text-muted-foreground">{empty}</p>}
        {lines.map((l, i) => {
          if (l.kind === 'you')
            return (
              <div key={i} className="ml-10 whitespace-pre-wrap rounded-md border bg-card px-3 py-2 text-lecture">
                {l.text}
              </div>
            )
          if (l.kind === 'ai')
            return (
              <div
                key={i}
                className="prose prose-sm max-w-none text-lecture text-foreground prose-p:my-1.5 prose-li:my-0.5 prose-code:rounded prose-code:bg-muted prose-code:px-1 prose-code:py-0.5 prose-code:font-mono prose-code:text-note prose-code:before:content-none prose-code:after:content-none dark:prose-invert"
              >
                <Markdown remarkPlugins={[remarkGfm]}>{l.text}</Markdown>
              </div>
            )
          if (l.kind === 'correction')
            return (
              <div key={i} className="flex items-start gap-2 text-note text-muted-foreground">
                <CornerDownRight className="mt-0.5 size-3 shrink-0" />
                <span>
                  {t('creation.conversation.corrected')} {l.text}
                </span>
              </div>
            )
          if (l.kind === 'research')
            return (
              <div key={i} className="flex h-6 items-center gap-2 px-1 text-note text-muted-foreground">
                <Search className="size-3 shrink-0" />
                <span className="min-w-0 flex-1 truncate font-mono">{l.text}</span>
              </div>
            )
          if (l.kind === 'activity')
            return (
              <button
                key={i}
                type="button"
                disabled={!l.key}
                onClick={() => l.key && onGo(l.key)}
                className="flex h-7 items-center gap-2 rounded-md px-1 text-left text-note text-muted-foreground enabled:hover:bg-accent/60 enabled:hover:text-foreground"
              >
                <StateIcon state={l.refused ? 'error' : 'done'} muted size={12} />
                <span className={cn('min-w-0 flex-1 truncate', l.refused && 'line-through')}>{l.text}</span>
                {l.refused && <span>{t('creation.conversation.refused')}</span>}
                {l.key && <ChevronRight className="size-3" />}
              </button>
            )
          // A question already asked: its answer under it, once it came.
          if (ask && ask.questions.some((q) => q.question === l.text) && l.answer === null) return null
          return (
            <div key={i} className="rounded-md border px-3 py-2">
              <div className="text-note text-muted-foreground">{l.header}</div>
              <div className="text-ui">{l.text}</div>
              {l.answer && (
                <div className="mt-1 flex items-center gap-1.5 text-note text-muted-foreground">
                  <CornerDownRight className="size-3" /> {l.answer}
                </div>
              )}
            </div>
          )
        })}
        {ask && <QuestionCard key={ask.qid} ask={ask} folderId={folderId} />}
        {thinking && (
          <div className="flex items-center gap-2 text-note text-muted-foreground">
            <StateIcon state="active" muted size={12} />
            {t('creation.conversation.thinking')}
          </div>
        )}
      </div>
    </div>
  )
}

/** The agent sticks "(recommandé)" in the label; the card says it its own way. */
const optionLabel = (s: string): string => s.replace(/\s*\((recommand[ée]|recommended)\)\s*$/i, '')

/**
 * The question that waits, in the conversation where you act: one question of
 * the round at a time, the recommended option first, `1`–`4` to pick, ⌘↵ to
 * answer, « Passer » to take the recommendation. The round goes out whole, as
 * for a ticket.
 */
function QuestionCard({ ask, folderId }: { ask: Ask; folderId: string }): React.JSX.Element {
  const [i, setI] = useState(0)
  const [answers, setAnswers] = useState<Record<number, string>>({})
  const q = ask.questions[i]
  const [picked, setPicked] = useState(q ? optionLabel(q.options[0]?.label ?? '') : '')
  const [free, setFree] = useState('')
  const context = (q?.context ?? q?.contexte ?? '').trim()

  const answer = (r: string): void => {
    if (!r) return
    const all = { ...answers, [i]: r }
    setAnswers(all)
    const next = ask.questions.findIndex((_, k) => !all[k])
    if (next >= 0) {
      setI(next)
      setPicked(optionLabel(ask.questions[next].options[0]?.label ?? ''))
      setFree('')
      return
    }
    const text = ask.questions.map((x, k) => `${x.header || `Q${k + 1}`} — ${x.question}\nRéponse : ${all[k]}`).join('\n\n')
    void window.atelier.replyAsk(folderId, ask.qid, text)
  }
  const chosen = free.trim() || picked
  // The card takes the keyboard when a question comes, so ⌘↵ and 1–4 work at
  // once — unless you are typing in the message box.
  const card = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = document.activeElement
    if (el && (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') && !card.current?.contains(el)) return
    card.current?.focus()
  }, [i, ask.qid])

  if (!q) return <></>
  return (
    <div
      ref={card}
      className="overflow-hidden rounded-md border bg-card outline-none"
      onKeyDown={(e) => {
        submitOnCmdEnter(() => answer(chosen), !!chosen)(e)
        const el = e.target as HTMLElement
        if (el.tagName === 'TEXTAREA') return
        const n = Number(e.key)
        if (n >= 1 && n <= Math.min(4, q.options.length)) {
          setPicked(optionLabel(q.options[n - 1].label))
          setFree('')
        }
      }}
      tabIndex={-1}
    >
      <div className="border-b px-3 py-2.5">
        <div className="flex items-center gap-2 text-note text-muted-foreground">
          <StateLabel state="waitingOnYou" />
          <span>·</span>
          <span className="truncate">{q.header}</span>
          {ask.questions.length > 1 && (
            <span className="font-mono">
              {i + 1}/{ask.questions.length}
            </span>
          )}
        </div>
        <div className="mt-1 text-ui font-medium">{q.question}</div>
      </div>
      {context && (
        <div className="prose prose-sm max-w-none border-b px-3 py-2 text-note text-muted-foreground prose-p:my-1 prose-li:my-0 dark:prose-invert">
          <Markdown remarkPlugins={[remarkGfm]}>{context}</Markdown>
        </div>
      )}
      {q.options.map((o, k) => {
        const on = !free.trim() && picked === optionLabel(o.label)
        return (
          <button
            key={o.label}
            type="button"
            onClick={() => {
              setPicked(optionLabel(o.label))
              setFree('')
            }}
            className={cn('flex w-full gap-3 border-b px-3 py-2.5 text-left', on ? 'bg-accent' : 'hover:bg-accent/50')}
          >
            <span className={cn('mt-[3px] flex size-3.5 shrink-0 items-center justify-center rounded-full border-[1.5px]', on ? 'border-foreground' : 'border-trait')}>
              {on && <span className="size-1.5 rounded-full bg-foreground" />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-baseline gap-2">
                <span className="text-ui font-medium">{optionLabel(o.label)}</span>
                {k === 0 && <span className="text-note text-muted-foreground">{t('creation.question.recommended')}</span>}
                {k < 4 && <span className="ml-auto font-mono text-micro text-muted-foreground">{k + 1}</span>}
              </span>
              {o.description && <span className="block text-note text-muted-foreground">{o.description}</span>}
            </span>
          </button>
        )
      })}
      <div className="border-b px-3 py-2">
        <Textarea
          rows={1}
          value={free}
          onChange={(e) => setFree(e.target.value)}
          placeholder={t('creation.question.freeText')}
          className="min-h-0 resize-none text-ui"
        />
      </div>
      <div className="flex items-center gap-2 px-3 py-2">
        <Button
          variant="ghost"
          size="sm"
          className="h-7 text-ui"
          onClick={() => answer(t('creation.question.skipped', { answer: optionLabel(q.options[0]?.label ?? '') }))}
        >
          {t('creation.question.skip')}
        </Button>
        <span className="flex-1" />
        <Button size="sm" className="h-7 gap-1.5 text-ui" disabled={!chosen} onClick={() => answer(chosen)}>
          {t('creation.question.answer')} <Shortcut keys="⌘↵" />
        </Button>
      </div>
    </div>
  )
}

// ── Right side ────────────────────────────────────────────────────────────

function ProjectTree({
  tree,
  selected,
  flash,
  onSelect,
  importing = false,
}: {
  tree: TreeNode[]
  selected: string
  flash: Set<string>
  onSelect: (id: string) => void
  /** an imported project: its folders, opened and closed, its sub-projects checked */
  importing?: boolean
}): React.JSX.Element {
  const hasParts = tree.some((n) => n.id.startsWith('part:'))
  // Opened or closed by you; otherwise as the tree says (a folder holding a sub-project opens).
  const [opened, setOpened] = useState<Record<string, boolean>>({})
  const isOpen = (n: TreeNode): boolean => opened[n.id] ?? n.open ?? false
  const shown = importing ? visibleNodes(tree, isOpen) : tree
  const hasChildren = (i: number): boolean => {
    const n = shown[i]
    const at = tree.indexOf(n)
    return tree[at + 1] !== undefined && tree[at + 1].depth > n.depth && tree[at + 1].path !== undefined
  }
  const check = (n: TreeNode, on: boolean): void => {
    const part = n.decisions[0]
    if (n.id.startsWith('part:') && part) void window.atelier.importKeepPart(part.key, on)
    else if (on && n.path) void window.atelier.importAddFolder(n.path)
  }
  return (
    <div className="flex flex-col">
      {shown.map((n, i) => {
        const lit = n.decisions.some((d) => flash.has(d.key))
        // In an import, the manifest, .mcp.json, Figma and the sheet are always there to open.
        const selectable = n.decisions.length > 0 || n.id === 'root' || (importing && !n.id.startsWith('folder:'))
        const checkable = importing && n.checked !== undefined
        return (
          <div
            key={n.id}
            className={cn(
              'flex min-h-8 items-center gap-1 rounded-md pr-2 transition-colors',
              selected === n.id ? 'bg-accent' : selectable && 'hover:bg-accent/50',
              lit && 'bg-accent/40',
              checkable && !n.checked && 'text-muted-foreground',
            )}
            style={{ paddingLeft: (importing ? 2 : 8) + n.depth * 14 }}
          >
            {importing &&
              (checkable && hasChildren(i) ? (
                <button
                  type="button"
                  aria-label={n.name}
                  aria-expanded={isOpen(n)}
                  onClick={() => setOpened((o) => ({ ...o, [n.id]: !isOpen(n) }))}
                  className="flex size-4 shrink-0 items-center justify-center text-muted-foreground hover:text-foreground"
                >
                  <ChevronRight className={cn('size-3 transition-transform', isOpen(n) && 'rotate-90')} />
                </button>
              ) : (
                <span className="size-4 shrink-0" />
              ))}
            {checkable && (
              <Checkbox checked={n.checked} onCheckedChange={(c) => check(n, c === true)} aria-label={n.path ?? n.name} className="mr-0.5" />
            )}
          <button
            type="button"
            disabled={!selectable}
            onClick={() => onSelect(n.id)}
            className="flex min-h-8 min-w-0 flex-1 items-center gap-1.5 text-left"
          >
            {n.stack ? (
              <StackLogo stack={n.stack} size={13} />
            ) : (
              <span className="flex size-[13px] items-center justify-center text-muted-foreground">
                {n.inJarvis ? <PenTool className="size-3.5" /> : n.file ? <FileText className="size-3.5" /> : <Folder className="size-3.5" />}
              </span>
            )}
            <span className="min-w-0 flex-1">
              {n.name ? (
                <span className={cn('block truncate text-note', !n.inJarvis && 'font-mono', n.depth === 0 && 'font-semibold text-foreground')}>
                  {n.name}
                </span>
              ) : (
                <span className="block truncate text-note text-muted-foreground">{t('creation.tree.unnamed')}</span>
              )}
              {n.meta && <span className="block truncate text-micro text-muted-foreground">{n.meta}</span>}
            </span>
          </button>
          </div>
        )
      })}
      {!hasParts && <p className="px-2 py-1.5 text-ui text-muted-foreground">{t('creation.tree.noParts')}</p>}
      {importing && <p className="px-2 py-1.5 text-note text-muted-foreground">{t('import.tree.hint')}</p>}
    </div>
  )
}

/** A decision's name on screen: the fixed fields by their word, the others by their own label. */
function labelOf(d: Decision): string {
  const k = parseKey(d.key)
  if (!k) return d.key
  switch (k.kind) {
    case 'project':
      return t(`creation.field.${k.field}`)
    case 'stack':
    case 'architecture':
      return t(`creation.field.${k.kind}`)
    case 'manifest':
      return t(`creation.field.${k.part}`)
    case 'mcp':
      return t('creation.field.mcp')
    case 'figma':
      return k.id === 'none' ? t('creation.field.noDesign') : d.label || t('creation.field.figma')
    default:
      return d.label || d.key
  }
}

/** An import's nodes always there, before the session writes them. */
const NODE_EMPTY: Record<string, MessageKey> = {
  agents: 'import.detail.noManifest',
  mcp: 'import.detail.noMcp',
  figma: 'import.detail.noFigma',
}

const NODE_TITLES: Record<string, MessageKey> = {
  root: 'creation.detail.root',
  agents: 'creation.detail.agents',
  mcp: 'creation.detail.mcp',
  figma: 'creation.detail.figma',
}

function NodeDetail({
  node,
  flash,
  env,
  mode,
}: {
  node: TreeNode | null
  flash: Set<string>
  env: Record<string, boolean>
  mode: CreationMode
}): React.JSX.Element {
  if (!node || node.decisions.length === 0)
    return (
      <p className="text-ui text-muted-foreground">
        {node?.id === 'root' ? t('creation.detail.empty') : node && NODE_EMPTY[node.id] ? t(NODE_EMPTY[node.id]) : t('creation.detail.choose')}
      </p>
    )
  const title = NODE_TITLES[node.id]
  return (
    <section>
      <h2 className={cn('mb-1 text-ui font-semibold', !title && 'font-mono')}>{title ? t(title) : node.name}</h2>
      <p className="mb-3 text-note text-muted-foreground">
        {node.id === 'figma' ? `${t('creation.detail.figmaHint')} ` : ''}
        {t('creation.detail.hint')}
      </p>
      <div className="divide-y overflow-hidden rounded-md border bg-card">
        {node.decisions.map((d) => (
          <DecisionRow key={d.key} d={d} lit={flash.has(d.key)} env={env} mode={mode} />
        ))}
      </div>
    </section>
  )
}

function DecisionRow({ d, lit, env, mode }: { d: Decision; lit: boolean; env: Record<string, boolean>; mode: CreationMode }): React.JSX.Element {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(d.value)
  const [error, setError] = useState('')
  const k = parseKey(d.key)
  const long = k?.kind === 'manifest'
  // An imported project is described as it is: its folders and its place don't move.
  const fixed =
    (k?.kind === 'figma' && k.id === 'none') ||
    (mode === 'import' && (k?.kind === 'part' || d.key === 'project.location'))
  const server = serverOf(d)
  const mono = isMono(d.key)

  const save = (): void => {
    const v = draft.trim()
    if (!v || v === d.value) {
      setEditing(false)
      return
    }
    void window.atelier.creationEdit(d.key, v, mode).then((r) => {
      if (r.ok) {
        setEditing(false)
        setError('')
      } else setError(t(`creation.invalid.${r.reason}` as MessageKey))
    })
  }

  const config = server?.config
    ? typeof server.config.url === 'string'
      ? server.config.url
      : [server.config.command, ...((server.config.args as string[] | undefined) ?? [])].filter(Boolean).join(' ')
    : ''

  return (
    <div id={`decision-${d.key}`} className={cn('px-3 py-1.5 transition-colors', lit && 'bg-accent/40')}>
      <div className="flex min-h-7 items-start gap-3">
        <span className="w-28 shrink-0 pt-1 text-note text-muted-foreground">{labelOf(d)}</span>
        {editing ? (
          long ? (
            <Textarea
              autoFocus
              rows={6}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                submitOnCmdEnter(save)(e)
                if (e.key === 'Escape') {
                  e.stopPropagation()
                  setEditing(false)
                }
              }}
              onBlur={() => setEditing(false)}
              className="min-w-0 flex-1 text-ui"
            />
          ) : (
            <input
              autoFocus
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={() => setEditing(false)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') save()
                if (e.key === 'Escape') {
                  e.stopPropagation()
                  setEditing(false)
                }
              }}
              className={cn(
                'h-6 min-w-0 flex-1 rounded-[4px] border bg-background px-1.5 outline-none focus:ring-2 focus:ring-ring/50',
                mono ? 'font-mono text-note' : 'text-ui',
              )}
            />
          )
        ) : (
          <button
            type="button"
            disabled={fixed}
            onClick={() => {
              setDraft(d.value)
              setError('')
              setEditing(true)
            }}
            title={fixed ? undefined : t('creation.detail.edit')}
            className={cn(
              '-mx-1 flex min-h-7 min-w-0 flex-1 items-center gap-1.5 rounded-[4px] px-1 text-left enabled:hover:bg-accent/60',
              mono ? 'font-mono text-note' : 'text-ui',
              long && 'whitespace-pre-wrap py-1',
            )}
          >
            {k?.kind === 'stack' && <StackLogo stack={d.value} size={13} />}
            <span className={cn(!long && 'truncate')}>{k?.kind === 'figma' && fixed ? t('creation.tree.noDesign') : d.value}</span>
          </button>
        )}
        {d.state === 'created' && (
          <span className="flex shrink-0 pt-1.5" title={t('creation.decision.created')}>
            <StateIcon state="done" size={13} />
          </span>
        )}
      </div>
      {error && <div className="pb-0.5 pl-[124px] text-note text-etat-danger-texte">{error}</div>}
      {d.state === 'created' && d.proof && (
        <div className="break-all pb-0.5 pl-[124px] font-mono text-note text-etat-succes-texte">{d.proof}</div>
      )}
      {(d.why || d.by === 'you') && (
        <div className="pb-0.5 pl-[124px] text-note text-muted-foreground">{d.by === 'you' ? t('creation.detail.byYou') : d.why}</div>
      )}
      {server && (
        <div className="flex flex-col gap-0.5 pb-1 pl-[124px] text-note text-muted-foreground">
          <span className="truncate font-mono" title={server.source}>
            {config || t('creation.detail.noConfig')}
          </span>
          {server.vars.map((v) => (
            <span key={v} className="flex items-center gap-1.5">
              <span className="font-mono">{v}</span>
              <StateLabel state={env[v] ? 'done' : 'pending'} label={env[v] ? t('creation.token.set') : t('creation.token.toSet')} muted />
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

/** A step's state, in the language's words. */
const STEP_STATE: Record<CreationStepRow['state'], StateName> = {
  todo: 'pending',
  running: 'active',
  done: 'done',
  failed: 'error',
  skipped: 'stopped',
}

/**
 * « Créer le projet… »: exactly what will run, read from the draft — the only
 * authorization —, then the run itself, one line per step with its state and
 * exit code (ticket 16). A step that fails stops the run and opens; what was
 * done stays listed. Once created: the boxes left to you.
 */
function ConfirmDialog({
  open,
  decisions,
  env,
  state,
  run,
  onClose,
  onFinished,
}: {
  open: boolean
  decisions: Decision[]
  env: Record<string, boolean>
  state: CreationStatus['creation']['state']
  run: CreationStatus['run']
  onClose: () => void
  onFinished: () => void
}): React.JSX.Element {
  const [github, setGithub] = useState(true)
  const [view, setView] = useState<'plan' | 'run'>('plan')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const failed = run?.steps.find((x) => x.state === 'failed') ?? null
  // Reopened after a failure: the run first, where it stopped.
  const hasFailed = failed !== null
  useEffect(() => {
    if (!open) return
    setView(hasFailed ? 'run' : 'plan')
    setError('')
  }, [open, hasFailed])

  const locked = state === 'creating' || state === 'created'
  const showRun = locked || (view === 'run' && run !== null)
  const plan = planOf(decisions, { github, env })
  const proposed = decisions.filter((d) => d.state === 'proposed').length
  const figmaState = readinessOf(decisions, env).figma

  const create = (): void => {
    if (busy || plan.missing.length > 0) return
    setBusy(true)
    setError('')
    void window.atelier
      .creationCreate(
        github,
        plan.steps.map((x) => x.command),
      )
      .then((r) => {
        if (r.ok) setView('run')
        else setError(r.reason === 'changed' ? t('creation.confirm.changed') : t('creation.confirm.refused', { reason: r.reason }))
      })
      .finally(() => setBusy(false))
  }

  return (
    <Dialog open={open || locked} onOpenChange={(o) => !o && !locked && onClose()}>
      <DialogContent className="gap-3 sm:max-w-[720px]" showCloseButton={!locked} onKeyDown={showRun ? undefined : submitOnCmdEnter(create)}>
        {showRun && run ? (
          <RunView
            run={run}
            state={state}
            onResume={() => void window.atelier.creationResume()}
            onReview={() => setView('plan')}
            onClose={() => void window.atelier.creationClose().then(onFinished)}
          />
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>{t('creation.confirm.title')}</DialogTitle>
              <DialogDescription className="text-ui">
                {proposed > 0 ? t('creation.confirm.proposed', { count: proposed }) : t('creation.confirm.allKept')}
              </DialogDescription>
            </DialogHeader>
            <p className="text-note text-muted-foreground">{t('creation.confirm.detail')}</p>
            <div className="max-h-[42vh] divide-y overflow-y-auto rounded-md border">
              {plan.steps.map((x) => (
                <div
                  key={x.id}
                  className={cn('grid grid-cols-[150px_minmax(0,1fr)_auto] items-baseline gap-3 px-3 py-1.5', x.skipped && 'opacity-60')}
                >
                  <span className="truncate text-note">{x.label}</span>
                  <span className={cn('min-w-0 break-all font-mono text-note', x.skipped && 'line-through')}>{x.command}</span>
                  <span className="text-note text-muted-foreground">{x.skipped ? t('creation.run.skipped') : ''}</span>
                </div>
              ))}
            </div>
            <label className="flex items-start gap-2 text-ui">
              <Checkbox className="mt-0.5" checked={github} onCheckedChange={(v) => setGithub(v === true)} />
              <span>
                {t('creation.confirm.github')}
                <span className="block text-note text-muted-foreground">
                  {github ? t('creation.confirm.irreversible') : t('creation.confirm.githubHint')}
                </span>
              </span>
            </label>
            <div>
              <h3 className="mb-1 text-ui font-semibold">{t('creation.confirm.todos')}</h3>
              <ul className="flex flex-col gap-0.5 text-note text-muted-foreground">
                {plan.todos.map((x) => (
                  <li key={x.id}>{x.label}</li>
                ))}
                <li>
                  {figmaState.state === 'linked'
                    ? t('creation.ready.figmaLinked', { count: figmaState.count })
                    : figmaState.state === 'none'
                      ? t('creation.ready.figmaNone')
                      : t('creation.ready.figmaUnasked')}
                </li>
              </ul>
            </div>
            {plan.missing.length > 0 && (
              <p className="text-note text-etat-attention-texte">
                {t('creation.confirm.missing', { fields: plan.missing.map((f) => t(`creation.field.${f}`)).join(', ') })}
              </p>
            )}
            {error && <p className="text-note text-etat-danger-texte">{error}</p>}
            <DialogFooter>
              <Button variant="ghost" size="sm" className="h-7 text-ui" onClick={onClose}>
                {t('creation.confirm.cancel')} <Shortcut keys="Esc" />
              </Button>
              <Button size="sm" className="h-7 gap-1.5 text-ui" disabled={busy || plan.missing.length > 0} onClick={create}>
                {t('creation.confirm.create')} <Shortcut keys="⌘↵" />
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

/** The run: one line per step, GitHub Actions style; the failed one open. */
function RunView({
  run,
  state,
  onResume,
  onReview,
  onClose,
}: {
  run: NonNullable<CreationStatus['run']>
  state: CreationStatus['creation']['state']
  onResume: () => void
  onReview: () => void
  onClose: () => void
}): React.JSX.Element {
  const failed = run.steps.find((x) => x.state === 'failed') ?? null
  const outcome: { state: StateName; title: string; detail: string } =
    state === 'created'
      ? { state: 'done', title: t('creation.run.created'), detail: t('creation.run.createdDetail') }
      : state === 'creating'
        ? { state: 'active', title: t('creation.run.running'), detail: t('creation.confirm.irreversible') }
        : { state: 'error', title: t('creation.run.failed'), detail: t('creation.run.failedDetail') }
  return (
    <>
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2">
          <StateIcon state={outcome.state} /> {outcome.title}
        </DialogTitle>
        <DialogDescription className="text-ui">{outcome.detail}</DialogDescription>
      </DialogHeader>
      <div className="max-h-[50vh] overflow-y-auto rounded-md border">
        {run.steps.map((x) => (
          <StepLine key={x.position} step={x} opened={x.position === failed?.position} />
        ))}
      </div>
      {state === 'created' && run.todos.length > 0 && (
        <div>
          <h3 className="mb-1 text-ui font-semibold">{t('creation.confirm.todos')}</h3>
          <ul className="flex flex-col gap-1">
            {run.todos.map((x) => (
              <li key={x.id}>
                <label className="flex items-start gap-2 text-ui">
                  <Checkbox className="mt-0.5" checked={x.done} onCheckedChange={(v) => void window.atelier.creationTodo(x.id, v === true)} />
                  <span className={cn(x.done && 'text-muted-foreground line-through')}>
                    {x.label}
                    {x.command && <span className="block break-all font-mono text-note text-muted-foreground">{x.command}</span>}
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </div>
      )}
      <DialogFooter>
        {state === 'open' && failed && (
          <>
            <Button variant="ghost" size="sm" className="h-7 text-ui" onClick={onReview}>
              {t('creation.run.review')}
            </Button>
            <Button size="sm" className="h-7 text-ui" onClick={onResume}>
              {t('creation.run.resume')}
            </Button>
          </>
        )}
        {state === 'created' && (
          <Button size="sm" className="h-7 text-ui" onClick={onClose}>
            {t('creation.run.close')}
          </Button>
        )}
      </DialogFooter>
    </>
  )
}

/** A step's line: chevron, state, name, command in mono, exit code at the right; its output inside. */
function StepLine({ step, opened }: { step: CreationStepRow; opened: boolean }): React.JSX.Element {
  // The failed step opens of its own; a choice by hand wins.
  const [choice, setChoice] = useState<boolean | null>(null)
  const open = choice ?? opened
  const duration = step.started_at && step.ended_at ? Date.parse(step.ended_at) - Date.parse(step.started_at) : null
  return (
    <div className="border-b last:border-b-0">
      <button
        type="button"
        onClick={() => setChoice(!open)}
        aria-expanded={open}
        className="flex h-8 w-full items-center gap-2 px-3 text-left hover:bg-accent/40"
      >
        <ChevronRight className={cn('size-3.5 shrink-0 text-trait transition-transform', open && 'rotate-90')} />
        <StateIcon state={STEP_STATE[step.state]} muted size={13} />
        <span className="shrink-0 text-ui">{step.label}</span>
        <span className="min-w-0 flex-1 truncate font-mono text-note text-muted-foreground">{step.command}</span>
        <span className="shrink-0 font-mono text-note tabular-nums text-muted-foreground">
          {step.state === 'skipped' ? t('creation.run.skipped') : step.code !== null ? t('creation.run.code', { code: step.code }) : ''}
          {duration !== null && duration >= 1000 ? ` · ${formatDuration(duration)}` : ''}
        </span>
      </button>
      {open && (
        <pre className="max-h-56 overflow-auto whitespace-pre-wrap break-all bg-muted px-3 py-2 font-mono text-note text-muted-foreground">
          {step.output.trim() || t('creation.run.noOutput')}
        </pre>
      )}
    </div>
  )
}
