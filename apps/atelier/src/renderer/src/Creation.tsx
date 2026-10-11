import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowUp, ChevronRight, CornerDownRight, FolderInput, FolderPlus, MessageSquare, Search, Square, SquareTerminal, X } from 'lucide-react'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { cn } from 'cn'
import type { Ask } from '../../shared/entities'
import { CREATION_FOLDER_ID, CREATION_TERMINAL_KEY, readinessOf, tokenVarsOf, treeOf, type CreationMode, type Decision } from '../../shared/creation'
import { importTreeOf } from '../../shared/import'
import { aiDone, readyLines } from '../../shared/readiness'
import { firstStep, isSeen, reviewBlocks, stepsOf, withDisk, type ReviewBlock, type ReviewStep, type StepId } from '../../shared/review'
import type { FolderNode } from '../../shared/types'
import { SHEET_FIELDS, type ProjectSheet } from '../../shared/demo'
import { Checkbox } from '@/components/ui/checkbox'
import { AddProjectDialog, ImportFolderChoice } from './CreationImport'
import { DecisionRow, PartRows, RunBlock, SheetTabs, StructureTree } from './CreationReview'
import { Banner } from '@/components/design/banner'
import { EmptyRow, RowGroup, SettingsSection } from '@/components/design/settings'
import type { ConversationLine } from '../../shared/conversation'
import { planOf } from '../../shared/creationPlan'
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
import { Copyable, Shortcut } from '@/components/design/misc'
import { submitOnCmdEnter } from '@/components/design/dialog'
import Terminal from './Terminal'

/** The project as the screen reads it: its tree, its blocks, its steps. */
function reviewOf(s: CreationStatus, mode: CreationMode, folders: FolderNode[]) {
  const base = mode === 'import' ? importTreeOf(s.decisions, folders) : treeOf(s.decisions)
  const tree = mode === 'import' ? base : withDisk(base, folders)
  const blocks = reviewBlocks(base, s.decisions)
  const steps = stepsOf(mode, blocks, { started: s.creation.session !== '' })
  return { base, tree, blocks, steps }
}

const STEP_TITLES: Record<StepId, MessageKey> = {
  describe: 'steps.describe.title',
  project: 'steps.project.title',
  sheet: 'steps.sheet.title',
  tools: 'steps.tools.title',
  finish: 'steps.finish.titleImport',
}

/**
 * « Mise en place »: creating a project with the AI (ticket 15) or importing
 * one (ticket 17), in steps you can skip (docs/design/maquettes/
 * mise-en-place-etapes.html): Décrire (to create), Le projet, La fiche, Les
 * outils, then Ajouter or Créer. The step bar is always in view and says
 * where each one stands; one screen shows one thing. Jarvis fills them all
 * behind; its conversation is a panel you open, open of itself when it asks.
 * Everything is read from the draft and the session's transcript, every
 * second and a half, like the rest of Jarvis.
 */
export default function Creation({
  onClose,
  mode = 'create',
}: {
  onClose: () => void
  mode?: CreationMode
}): React.JSX.Element {
  const [s, setS] = useState<CreationStatus | null>(null)
  const [step, setStep] = useState<StepId | null>(null)
  const [chat, setChat] = useState(false)
  // The part of the sheet shown in its tabs.
  const [sheetTab, setSheetTab] = useState<string | null>(null)
  const [flash, setFlash] = useState<Set<string>>(new Set())
  const [input, setInput] = useState('')
  // The block your next message is about (« En parler »).
  const [about, setAbout] = useState('')
  const [sendError, setSendError] = useState('')
  const [confirm, setConfirm] = useState(false)
  const [restart, setRestart] = useState(false)
  const [terminal, setTerminal] = useState(false)
  const [env, setEnv] = useState<Record<string, boolean>>({})
  const [adding, setAdding] = useState(false)
  // The project's folders: an imported one's, or one being created as Jarvis makes them.
  const [folders, setFolders] = useState<FolderNode[]>([])
  const seen = useRef<Map<string, string> | null>(null)
  const composer = useRef<HTMLTextAreaElement>(null)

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
        // While Jarvis creates the project, the tree follows the disk.
        if (mode === 'create' && (r.creation.state === 'creating' || r.creation.state === 'created'))
          void window.atelier.importFolders('create').then((f) => alive && setFolders(f))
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
    if (mode === 'import' && project) void window.atelier.importFolders('import').then(setFolders)
  }, [mode, project])

  // The screen opens on the first step left to do — once: reading a step doesn't move you on.
  useEffect(() => {
    if (!s || step !== null) return
    const running = s.creation.state === 'creating' || s.creation.state === 'created'
    setStep(running ? 'finish' : firstStep(reviewOf(s, mode, folders).steps))
  }, [s, step, mode, folders])

  // ⌘J opens or closes Jarvis, as it does a ticket's session.
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.metaKey && e.key.toLowerCase() === 'j') {
        e.preventDefault()
        setChat((v) => !v)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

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

  const { creation, decisions, asks, lines, alive, busy, run } = s
  const folderId = CREATION_FOLDER_ID(creation.id)
  const pending = asks[0] ?? null
  const started = creation.session !== ''
  const importing = mode === 'import'
  const { base, tree, blocks, steps } = reviewOf(s, mode, folders)
  const current = step ?? firstStep(steps)
  const at = steps.findIndex((x) => x.id === current)
  const ready = readyLines(decisions, { mode, declared: s.declared, github: s.github, sheet: s.sheet, env })
  const running = !importing && run !== null && creation.state !== 'open'
  const failedRun = !importing && run !== null && creation.state === 'open' && run.steps.some((x) => x.state === 'failed')
  const created = creation.state === 'created'
  const finished = started && !busy && !pending && aiDone(ready)
  const status: { state: StateName; label: string; muted: boolean } =
    creation.state === 'creating'
      ? { state: 'active', label: t('review.state.creating'), muted: false }
      : created
        ? { state: 'done', label: t('review.state.created'), muted: false }
        : pending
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
  const name = decisions.find((d) => d.key === 'project.name')?.value ?? ''
  const runSteps = run?.steps ?? []
  const describing = current === 'describe'

  const send = (): void => {
    const text = input.trim()
    if (!text) return
    const message = about ? t('review.about', { title: about, text }) : text
    setInput('')
    setAbout('')
    setSendError('')
    void window.atelier.creationSend(message, mode).then((r) => {
      if (!r.ok) {
        setInput(text)
        setSendError(t('creation.input.failed', { reason: r.reason }))
      }
    })
  }

  /** To a block: its step, its tab for a part of the sheet, open, in view. */
  const select = (block: string): void => {
    const where = steps.find((x) => x.blocks.some((b) => b.id === block))
    if (where) setStep(where.id)
    if (block.startsWith('sheet.')) setSheetTab(block)
    const id = block.startsWith('sheet.') ? 'sheet' : block
    setTimeout(() => document.getElementById(`block-${id}`)?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 80)
  }
  const goTo = (key: string): void => {
    const block = blocks.find((b) => b.decisions.some((d) => d.key === key))
    if (block) select(block.id)
    setFlash(new Set([key]))
    setTimeout(() => setFlash(new Set()), 900)
  }
  const talk = (title: string): void => {
    setAbout(title)
    setTerminal(false)
    setChat(true)
    setTimeout(() => composer.current?.focus(), 50)
  }
  /** « C'est juste » for a whole step: every block of it, accepted. */
  const acceptAll = (list: ReviewBlock[]): void => {
    for (const b of list) for (const d of b.decisions) if (d.state === 'proposed') void window.atelier.creationAccept(d.key, mode)
  }

  // ── The pieces each step is made of ──
  const stepOf = (id: StepId): ReviewStep => steps.find((x) => x.id === id)!
  /** A step's mark in its tab, in mono: what is read, out of what there is. */
  const mark = (x: ReviewStep): string => {
    const parts = base.filter((n) => n.id.startsWith('part:')).length
    switch (x.id) {
      case 'project':
        return parts > 0 ? String(parts) : ''
      case 'sheet':
        return x.blocks.length > 0 ? `${x.blocks.filter(isSeen).length}/${x.blocks.length}` : ''
      case 'tools':
        return String(x.blocks.reduce((n, b) => n + b.decisions.filter((d) => d.key !== 'figma.none').length, 0) || '')
      case 'finish':
        return running || failedRun ? `${runSteps.filter((r) => r.state === 'done' || r.state === 'skipped').length}/${runSteps.length}` : ''
      default:
        return ''
    }
  }
  const stepName = (id: StepId): string => (id === 'finish' ? t(importing ? 'steps.finish.titleImport' : 'steps.finish.titleCreate') : t(STEP_TITLES[id]))

  /** A section's actions: talk about it with Jarvis, and validate it — or that it is validated. */
  const actions = (title: string, list: ReviewBlock[], accept?: () => void): React.JSX.Element => (
    <span className="flex items-center gap-1">
      <Button variant="ghost" size="icon" className="size-7 text-muted-foreground" title={t('review.talk')} aria-label={t('review.talk')} onClick={() => talk(title)}>
        <MessageSquare className="size-3.5" />
      </Button>
      {!created &&
        (list.every(isSeen) ? (
          <StateLabel state="done" label={t('review.validated')} muted />
        ) : (
          <Button variant="outline" size="sm" className="h-7 text-ui" onClick={accept ?? (() => acceptAll(list))}>
            {t('review.validate')}
          </Button>
        ))}
    </span>
  )
  const rows = (list: ReviewBlock[]): React.JSX.Element => (
    <RowGroup className="px-2">
      {list.flatMap((b) => b.decisions).map((d) => (
        <DecisionRow key={d.key} d={d} lit={flash.has(d.key)} mode={mode} />
      ))}
    </RowGroup>
  )
  const section = (title: string, list: ReviewBlock[], body?: React.JSX.Element): React.JSX.Element | null =>
    list.length === 0 ? null : (
      <SettingsSection title={title} action={actions(title, list)}>
        {body ?? rows(list)}
      </SettingsSection>
    )
  const tree0 = (
    <RowGroup className="py-1">
      <StructureTree
        tree={tree}
        blocks={blocks}
        mode={mode}
        steps={running || failedRun ? runSteps : null}
        root={importing ? creation.project : (decisions.find((d) => d.key === 'project.location')?.value ?? '')}
        selected={null}
        flash={flash}
        onSelect={select}
        diskOnly
      />
    </RowGroup>
  )
  const onwards = (): React.JSX.Element | null => {
    const next = steps[at + 1]
    return next ? (
      <Button variant="ghost" size="sm" className="-ml-2 h-7 gap-1 text-ui text-muted-foreground" onClick={() => setStep(next.id)}>
        {t('steps.next', { step: stepName(next.id) })} <ChevronRight className="size-3.5" />
      </Button>
    ) : null
  }

  const pane = (): React.JSX.Element => {
    switch (current) {
      case 'describe':
        return <div className="flex h-full flex-col">{chatPane()}</div>
      case 'project': {
        const x = stepOf('project')
        const of = (g: string): ReviewBlock[] => x.blocks.filter((b) => b.group === g)
        const parts = of('parts')
        return (
          <>
            {section(t('review.block.root'), of('settings'))}
            {section(
              t('review.group.parts'),
              parts,
              importing ? tree0 : <RowGroup><PartRows blocks={parts} tree={base} mode={mode} flash={flash} /></RowGroup>,
            )}
            {section(t('review.block.manifest'), x.blocks.filter((b) => b.id === 'manifest'))}
            {section(t('review.block.choices'), x.blocks.filter((b) => b.id === 'choices'))}
            {x.blocks.length === 0 && <EmptyRow>{t('steps.project.empty')}</EmptyRow>}
          </>
        )
      }
      case 'sheet': {
        const x = stepOf('sheet')
        if (x.blocks.length === 0) return <RowGroup><EmptyRow>{t('steps.sheet.writing')}</EmptyRow></RowGroup>
        const shown = x.blocks.find((b) => b.id === sheetTab) ?? x.blocks.find((b) => !isSeen(b)) ?? x.blocks[0]
        // « Valider » takes the part shown, then the next one left, as « Viewed » on GitHub.
        const accept = (): void => {
          acceptAll([shown])
          const i = x.blocks.indexOf(shown)
          const next = [...x.blocks.slice(i + 1), ...x.blocks.slice(0, i)].find((b) => !isSeen(b))
          if (next) setSheetTab(next.id)
        }
        const name = SHEET_FIELDS.find((f) => `sheet.${f.id}` === shown.id)?.name ?? ''
        return (
          <SettingsSection title={t('steps.sheet.title')} action={actions(name, [shown], accept)}>
            <SheetTabs parts={x.blocks} current={shown} onCurrent={setSheetTab} mode={mode} sheet={s.sheet as ProjectSheet | null} flash={flash} />
          </SettingsSection>
        )
      }
      case 'tools': {
        const x = stepOf('tools')
        return (
          <>
            {section(t('review.block.mcp'), x.blocks.filter((b) => b.id === 'mcp'))}
            {section(t('review.block.figma'), x.blocks.filter((b) => b.id === 'figma'))}
            {x.blocks.length === 0 && <RowGroup><EmptyRow>{t('steps.tools.none')}</EmptyRow></RowGroup>}
          </>
        )
      }
      default:
        return run && (running || failedRun) ? (
          <>
            <SettingsSection title={t('steps.finish.run')}>
              <RunBlock steps={run.steps} todos={run.todos} state={creation.state} onResume={() => void window.atelier.creationResume()} />
            </SettingsSection>
            <SettingsSection title={t('review.group.parts')}>{tree0}</SettingsSection>
          </>
        ) : (
          <SettingsSection title={t(importing ? 'steps.finish.summaryImport' : 'steps.finish.summaryCreate')}>
            <RowGroup>
              {steps
                .filter((x) => x.id !== 'finish' && x.id !== 'describe')
                .map((x) => (
                  <div key={x.id} className="flex h-10 items-center gap-2.5 px-3">
                    <StateIcon state={x.done ? 'done' : 'pending'} muted size={14} />
                    <span className="w-28 shrink-0 text-ui">{stepName(x.id)}</span>
                    <span className="min-w-0 flex-1 font-mono text-note text-muted-foreground">{mark(x)}</span>
                    <span className="text-note text-muted-foreground">{x.done ? t('review.validated') : t('steps.finish.left')}</span>
                    {!x.done && (
                      <Button variant="ghost" size="sm" className="h-7 text-ui" onClick={() => setStep(x.id)}>
                        {t('steps.finish.review')}
                      </Button>
                    )}
                  </div>
                ))}
            </RowGroup>
          </SettingsSection>
        )
    }
  }

  // ── Jarvis: the conversation, its questions, your message ──
  // A function, not a component: the message box keeps its focus as you type.
  const chatPane = (): React.JSX.Element => (
    <>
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
      <div className="p-3 pt-0">
        {sendError && <p className="mb-2 text-note text-etat-danger-texte">{sendError}</p>}
        <div className="rounded-md border bg-card px-3 py-2">
          {about && (
            <span className="mb-1.5 inline-flex h-5 items-center gap-1 rounded-[4px] bg-accent px-1.5 text-note text-secondary-foreground">
              {t('review.aboutChip', { title: about })}
              <button type="button" aria-label={t('creation.confirm.cancel')} onClick={() => setAbout('')} className="hover:text-foreground">
                <X className="size-3" />
              </button>
            </span>
          )}
          <div className="flex items-end gap-2">
            <Textarea
              ref={composer}
              rows={started ? 2 : 4}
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
      </div>
    </>
  )

  // The action of the moment, in the header: the last step's verb.
  const action = importing ? (
    <Button size="sm" className="h-7 text-ui" onClick={() => setAdding(true)}>
      {t('import.add.open')}
    </Button>
  ) : created ? (
    <Button size="sm" className="h-7 text-ui" onClick={() => void window.atelier.creationClose().then(onClose)}>
      {t('review.close')}
    </Button>
  ) : creation.state === 'creating' || failedRun ? null : (
    <Button size="sm" className="h-7 text-ui" disabled={decisions.length === 0} onClick={() => setConfirm(true)}>
      {t('creation.panel.create')}
    </Button>
  )
  const where = importing ? creation.project : (decisions.find((d) => d.key === 'project.location')?.value ?? '')

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-surface-travail text-foreground">
      {/* The object header, like a ticket's: close, the name, the verbs of the moment; then the facts. */}
      <header className="shrink-0 border-b" style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}>
        <div className="flex h-11 items-center gap-2 pl-24 pr-3">
          <Button
            variant="ghost"
            size="icon"
            className="size-7 shrink-0"
            onClick={onClose}
            title={t('steps.closeKeeps')}
            aria-label={t('creation.quit')}
            style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
          >
            <X className="size-4" />
          </Button>
          <h1 className="min-w-0 flex-1 truncate text-page font-medium">
            {name || <span className="text-muted-foreground">{importing ? t('import.title') : t('creation.title')}</span>}
          </h1>
          <span className="flex shrink-0 items-center gap-1.5" style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}>
            {busy && (
              <Button variant="ghost" size="sm" className="h-7 gap-1.5 px-2 text-note" onClick={() => void window.atelier.creationStop(mode)}>
                <Square className="size-2.5 fill-current" /> {t('creation.stop')}
              </Button>
            )}
            {started && creation.state === 'open' && (
              <Button variant="ghost" size="sm" className="h-7 px-2 text-note" onClick={() => setRestart(true)}>
                {t('creation.restart')}
              </Button>
            )}
            {!describing && (
              <Button variant="ghost" size="sm" className={cn('h-7 px-2 text-note', chat && 'bg-accent')} onClick={() => setChat((v) => !v)}>
                {chat ? t('steps.hideJarvis') : t('steps.jarvis')} <Shortcut keys="⌘J" />
              </Button>
            )}
            {action}
          </span>
        </div>
        {/* The facts: the state, what this is, the folder; then the figures. */}
        <div className="flex h-7 min-w-0 items-center gap-3 overflow-hidden pb-1 pl-[132px] pr-4 text-note text-muted-foreground">
          <StateLabel state={status.state} label={status.label} muted={status.muted} />
          {/* Unnamed yet, the title already says it is a new project. */}
          {(name || importing) && <span className="flex shrink-0 items-center gap-1">
            {importing ? <FolderInput className="size-3 text-trait" aria-hidden /> : <FolderPlus className="size-3 text-trait" aria-hidden />}
            {importing ? t('steps.kind.import') : t('steps.kind.create')}
          </span>}
          {where && <Copyable text={where.replace(/^\/Users\/[^/]+/, '~')} className="max-w-[360px]" />}
          {started && (
            <>
              <span className="h-3 w-px shrink-0 bg-border" aria-hidden />
              <span className="shrink-0 font-mono tabular-nums">{formatDuration(s.workedMs)}</span>
              <span className="text-trait" aria-hidden>
                ·
              </span>
              <span className="shrink-0 font-mono tabular-nums">{t('creation.tokens', { tokens: formatTokens(s.tokens) })}</span>
            </>
          )}
        </div>
      </header>

      {/* Jarvis asks: the one amber line, with the one thing to do. */}
      {pending && (
        <Banner
          title={t('steps.asks')}
          detail={pending.questions[0]?.question}
          action={
            <Button size="sm" className="h-7 text-ui" onClick={() => setChat(true)}>
              {t('steps.answer')}
            </Button>
          }
        />
      )}

      {/* The steps, as the document tabs of a ticket: a word, its state, a mark in mono. */}
      <nav className="flex h-9 shrink-0 items-stretch overflow-x-auto bg-surface-panneau shadow-[inset_0_-1px_0_var(--border)] [scrollbar-width:none]">
        {steps.map((x, k) => {
          const on = x.id === current
          return (
            <div
              key={x.id}
              className={cn(
                'flex shrink-0 items-center px-0.5 pb-px',
                on && (k === 0 ? 'bg-surface-travail shadow-[inset_-1px_0_0_var(--border)]' : 'bg-surface-travail shadow-[inset_1px_0_0_var(--border),inset_-1px_0_0_var(--border)]'),
              )}
            >
              <button
                type="button"
                aria-current={on ? 'step' : undefined}
                onClick={() => setStep(x.id)}
                className={cn('flex h-7 items-center gap-1.5 rounded px-2 text-ui leading-none hover:bg-accent', on ? 'font-medium text-foreground' : 'text-muted-foreground')}
              >
                {x.id !== 'finish' && <StateIcon state={x.done ? 'done' : 'pending'} muted size={12} />}
                {stepName(x.id)}
                {mark(x) && <span className="font-mono text-note font-normal text-muted-foreground">{mark(x)}</span>}
              </button>
            </div>
          )
        })}
      </nav>

      <div className="flex min-h-0 flex-1">
        <main className={cn('min-w-0 flex-1', describing ? 'flex flex-col px-4 pt-4' : 'overflow-y-auto px-4 py-5')}>
          <div className={cn('max-w-[720px]', describing && 'flex h-full w-full flex-col')}>
            {pane()}
            {!describing && <div className="mt-6">{onwards()}</div>}
          </div>
        </main>

        {/* Jarvis, like a ticket's session: a panel you open, ⌘J. */}
        {chat && !describing && (
          <aside className="flex w-[360px] shrink-0 flex-col border-l bg-surface-panneau">
            <div className="flex h-9 shrink-0 items-center gap-2 px-3 shadow-[inset_0_-1px_0_var(--border)]">
              <span className="text-note font-medium text-muted-foreground">{t('steps.jarvis')}</span>
              <span className="flex-1" />
              {alive && (
                <Button variant="ghost" size="sm" className={cn('h-6 gap-1 px-1.5 text-note', terminal && 'bg-accent')} onClick={() => setTerminal((v) => !v)}>
                  <SquareTerminal className="size-3.5" /> {t('creation.showTerminal')}
                </Button>
              )}
            </div>
            <div className="flex min-h-0 flex-1 flex-col pt-1">{chatPane()}</div>
          </aside>
        )}
      </div>

      <ConfirmDialog
        open={confirm}
        decisions={decisions}
        env={env}
        onClose={() => setConfirm(false)}
        onCreated={() => {
          setConfirm(false)
          setStep('finish')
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
              setStep(null)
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
                  setStep(null)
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

// ── Jarvis, on the right ──────────────────────────────────────────────────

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

/**
 * « Créer le projet… »: exactly what will run, read from the draft — the only
 * authorization (ticket 16). Once you say « Créer », the dialog closes and the
 * screen follows the run: the tree fills, the steps run in the middle.
 */
function ConfirmDialog({
  open,
  decisions,
  env,
  onClose,
  onCreated,
}: {
  open: boolean
  decisions: Decision[]
  env: Record<string, boolean>
  onClose: () => void
  /** « Créer » went through: the screen follows the run */
  onCreated: () => void
}): React.JSX.Element {
  const [github, setGithub] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (open) setError('')
  }, [open])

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
        if (r.ok) onCreated()
        else setError(r.reason === 'changed' ? t('creation.confirm.changed') : t('creation.confirm.refused', { reason: r.reason }))
      })
      .finally(() => setBusy(false))
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="gap-3 sm:max-w-[720px]" onKeyDown={submitOnCmdEnter(create)}>
        <DialogHeader>
          <DialogTitle>{t('creation.confirm.title')}</DialogTitle>
          <DialogDescription className="text-ui">
            {proposed > 0 ? t('creation.confirm.proposed', { count: proposed }) : t('creation.confirm.allKept')}
          </DialogDescription>
        </DialogHeader>
        <p className="text-note text-muted-foreground">{t('creation.confirm.detail')}</p>
        <div className="max-h-[42vh] divide-y overflow-y-auto rounded-md border">
          {plan.steps.map((x) => (
            <div key={x.id} className={cn('grid grid-cols-[150px_minmax(0,1fr)_auto] items-baseline gap-3 px-3 py-1.5', x.skipped && 'opacity-60')}>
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
            <span className="block text-note text-muted-foreground">{github ? t('creation.confirm.irreversible') : t('creation.confirm.githubHint')}</span>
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
      </DialogContent>
    </Dialog>
  )
}
