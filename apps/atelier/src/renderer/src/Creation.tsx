import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowUp, ChevronLeft, ChevronRight, CornerDownRight, MessageSquare, MoreHorizontal, RotateCcw, Search, Square, SquareTerminal, X } from 'lucide-react'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { cn } from 'cn'
import type { Ask } from '../../shared/entities'
import { CREATION_FOLDER_ID, CREATION_TERMINAL_KEY, readinessOf, tokenVarsOf, treeOf, type CreationMode, type Decision } from '../../shared/creation'
import { importTreeOf } from '../../shared/import'
import { aiDone, readyLines } from '../../shared/readiness'
import { nextPoint, pointDone, pointsOf, reviewBlocks, withDisk, type PointGroup, type ReviewBlock, type ReviewPoint } from '../../shared/review'
import type { FolderNode } from '../../shared/types'
import { SHEET_FIELDS, type ProjectSheet } from '../../shared/demo'
import { Checkbox } from '@/components/ui/checkbox'
import { AddProjectDialog, ImportFolderChoice } from './CreationImport'
import StackLogo from './StackLogo'
import { DecisionRow, PartRows, ReviewProgress, RunBlock, StructureTree } from './CreationReview'
import { SheetPartRow } from './CreationReady'
import { RowGroup, SettingsSection } from '@/components/design/settings'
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
import { Shortcut } from '@/components/design/misc'
import { submitOnCmdEnter } from '@/components/design/dialog'
import Terminal from './Terminal'

/** The project as the screen reads it: its tree, its blocks, its points. */
function reviewOf(s: CreationStatus, mode: CreationMode, folders: FolderNode[]) {
  const base = mode === 'import' ? importTreeOf(s.decisions, folders) : treeOf(s.decisions)
  const tree = mode === 'import' ? base : withDisk(base, folders)
  const blocks = reviewBlocks(base, s.decisions)
  return { base, tree, blocks, points: pointsOf(blocks) }
}

const GROUP_TITLES: Record<PointGroup, MessageKey> = {
  project: 'steps.project.title',
  sheet: 'steps.sheet.title',
  tools: 'steps.tools.title',
}

/** A point's name, in the list and above it. */
function pointTitle(id: string): string {
  if (id.startsWith('sheet.')) return SHEET_FIELDS.find((f) => `sheet.${f.id}` === id)?.name ?? id
  const keys: Record<string, MessageKey> = {
    root: 'review.block.root',
    parts: 'review.group.parts',
    'manifest.product': 'review.block.product',
    'manifest.tech': 'review.block.tech',
    'manifest.structure': 'review.block.structure',
    choices: 'review.block.choices',
    mcp: 'review.block.mcp',
    figma: 'review.block.figma',
  }
  return keys[id] ? t(keys[id]) : id
}

/**
 * « Mise en place »: creating a project with the AI (ticket 15) or importing
 * one (ticket 17), point by point (Theo, 2026-10-12): one thing on screen at
 * a time — the name and workflow, the sub-projects, what the project is, its
 * choices, each part of the sheet, the servers, the designs — then Ajouter or
 * Créer. On the left the points, as the settings' navigation, each with its
 * state; in the middle the point, « Valider » moving on to the next one left;
 * on the right Jarvis, always there. Everything is read from the draft and the
 * session's transcript, every second and a half, like the rest of Jarvis.
 */
export default function Creation({
  onClose,
  mode = 'create',
}: {
  onClose: () => void
  mode?: CreationMode
}): React.JSX.Element {
  const [s, setS] = useState<CreationStatus | null>(null)
  const [point, setPoint] = useState<string | null>(null)
  const [chat, setChat] = useState(false)
  const [flash, setFlash] = useState<Set<string>>(new Set())
  const [input, setInput] = useState('')
  // The point your next message is about (« En parler »).
  const [about, setAbout] = useState('')
  const [sendError, setSendError] = useState('')
  const [confirm, setConfirm] = useState(false)
  const [restart, setRestart] = useState(false)
  const [terminal, setTerminal] = useState(false)
  const [env, setEnv] = useState<Record<string, boolean>>({})
  const [adding, setAdding] = useState(false)
  // The project's folders: an imported one's, or one being created as Jarvis makes them.
  const [folders, setFolders] = useState<FolderNode[]>([])
  // Every folder in the structure, to check a sub-project the detection missed.
  const [allFolders, setAllFolders] = useState(false)
  const seen = useRef<Map<string, string> | null>(null)
  const composer = useRef<HTMLTextAreaElement>(null)
  // The latest « Valider », for ⌘↵; the latest walk through the points, for ⌥← ⌥→.
  const validateRef = useRef<(() => void) | null>(null)
  const stepRef = useRef<((delta: number) => void) | null>(null)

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

  // The screen opens on the first point left — once: reading a point doesn't move you on.
  // Before Jarvis wrote anything, it stays on « Décrire ».
  useEffect(() => {
    if (!s || point !== null) return
    if (s.creation.state === 'creating' || s.creation.state === 'created') return setPoint('finish')
    const { points } = reviewOf(s, mode, folders)
    if (points.length > 0) setPoint(nextPoint(points, null))
  }, [s, point, mode, folders])

  // ⌘J shows or hides Jarvis, as it does a ticket's session; ⌘↵ validates the point shown.
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.metaKey && e.key.toLowerCase() === 'j') {
        e.preventDefault()
        setChat((v) => !v)
      }
      const el = e.target as HTMLElement | null
      const typing = el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)
      if (e.altKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !typing) {
        e.preventDefault()
        stepRef.current?.(e.key === 'ArrowLeft' ? -1 : 1)
      }
      if (e.metaKey && e.key === 'Enter' && !typing && !document.querySelector('[role="dialog"], [role="alertdialog"]')) {
        e.preventDefault()
        validateRef.current?.()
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
  const { base, tree, blocks, points } = reviewOf(s, mode, folders)
  const current = point ?? 'describe'
  const shown = points.find((p) => p.id === current) ?? null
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
  const finishName = t(importing ? 'steps.finish.titleImport' : 'steps.finish.titleCreate')
  // The points in order, then the end: what « Précédent » and « Suivant » walk.
  const order = [...points.map((p) => p.id), 'finish']
  stepRef.current = (delta: number) => {
    const i = order.indexOf(current)
    const to = order[Math.min(Math.max(i + delta, 0), order.length - 1)]
    if (to) setPoint(to)
  }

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

  /** To a block: the point that holds it. */
  const select = (block: string): void => {
    const where = points.find((p) => p.blocks.some((b) => b.id === block))
    if (where) setPoint(where.id)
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
  /** « Valider »: every proposal of the point kept, then the next point left. */
  const validate = (p: ReviewPoint): void => {
    for (const b of p.blocks) for (const d of b.decisions) if (d.state === 'proposed') void window.atelier.creationAccept(d.key, mode)
    setPoint(order[order.indexOf(p.id) + 1] ?? 'finish')
  }
  validateRef.current = shown && !created && !pointDone(shown) ? () => validate(shown) : null

  const rows = (list: ReviewBlock[]): React.JSX.Element => (
    <RowGroup className="px-2">
      {list.flatMap((b) => b.decisions).map((d) => (
        <DecisionRow key={d.key} d={d} lit={flash.has(d.key)} mode={mode} />
      ))}
    </RowGroup>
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

  /**
   * Where you are and how to move on, in the sticky band: ‹ the point's name ›
   * (the arrows name the point they lead to), its rank in its big step, then
   * « En parler » and « Valider et continuer ».
   */
  const navOf = (shown: ReviewPoint): React.JSX.Element => {
    const done = pointDone(shown)
    const at = order.indexOf(shown.id)
    const prev = at > 0 ? order[at - 1] : null
    const next = order[at + 1] ?? 'finish'
    const nameOf = (id: string): string => (id === 'finish' ? finishName : pointTitle(id))
    const mine = points.filter((p) => p.group === shown.group)
    const title = pointTitle(shown.id)
    return (
      <div className="flex items-center gap-1">
        <Button variant="ghost" size="icon" className="size-8 shrink-0" disabled={!prev} onClick={() => prev && setPoint(prev)} title={prev ? `${nameOf(prev)}  ⌥←` : undefined} aria-label={prev ? nameOf(prev) : undefined}>
          <ChevronLeft className="size-4" />
        </Button>
        <h2 className="min-w-0 truncate text-page font-semibold">{title}</h2>
        <Button variant="ghost" size="icon" className="size-8 shrink-0" onClick={() => setPoint(next)} title={`${nameOf(next)}  ⌥→`} aria-label={nameOf(next)}>
          <ChevronRight className="size-4" />
        </Button>
        <span className="ml-1 shrink-0 font-mono text-note text-muted-foreground">
          {mine.indexOf(shown) + 1}/{mine.length}
        </span>
        <span className="flex-1" />
        <Button variant="ghost" size="icon" className="size-8 text-muted-foreground" title={t('review.talk')} aria-label={t('review.talk')} onClick={() => talk(title)}>
          <MessageSquare className="size-3.5" />
        </Button>
        {created ? null : done ? (
          <>
            <StateLabel state="done" label={t('review.validated')} muted className="mx-2" />
            <Button size="sm" className="h-8 gap-1 text-ui" onClick={() => setPoint(next)}>
              {t('steps.next', { step: nameOf(next) })} <ChevronRight className="size-3.5" />
            </Button>
          </>
        ) : (
          <Button size="sm" className="ml-1 h-8 gap-1.5 text-ui" onClick={() => validate(shown)}>
            {t('review.validateNext')} <Shortcut keys="⌘↵" />
          </Button>
        )}
      </div>
    )
  }

  // ── The point shown ──
  const pane = (): React.JSX.Element => {
    if (current === 'finish')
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
            {(['project', 'sheet', 'tools'] as PointGroup[])
              .map((g) => ({ g, mine: points.filter((p) => p.group === g) }))
              .filter((x) => x.mine.length > 0)
              .map(({ g, mine }) => {
                const done = mine.filter(pointDone).length
                const left = mine.find((p) => !pointDone(p))
                return (
                  <div key={g} className="flex h-10 items-center gap-2.5 px-3">
                    <StateIcon state={left ? 'pending' : 'done'} muted size={14} />
                    <span className="w-28 shrink-0 text-ui">{t(GROUP_TITLES[g])}</span>
                    <span className="min-w-0 flex-1 font-mono text-note text-muted-foreground">
                      {done}/{mine.length}
                    </span>
                    {left && (
                      <Button variant="ghost" size="sm" className="h-7 text-ui" onClick={() => setPoint(left.id)}>
                        {t('steps.finish.review')}
                      </Button>
                    )}
                  </div>
                )
              })}
          </RowGroup>
        </SettingsSection>
      )
    if (!shown) return <p className="pt-2 text-ui text-muted-foreground">{importing ? t('steps.reading') : t('steps.describe.empty')}</p>
    // A point that is one text (a part of the sheet, of the manifest): the text itself, a click corrects it.
    const lone = shown.id.startsWith('sheet.') || shown.id.startsWith('manifest.')
    const text = lone ? (shown.blocks[0]?.decisions[0] ?? null) : null
    const body = lone ? (
      <div>
        <SheetPartRow
          key={shown.id}
          bare
          name=""
          current={shown.id.startsWith('sheet.') ? ((s.sheet as ProjectSheet | null)?.[shown.id.slice('sheet.'.length) as keyof ProjectSheet]?.trim() ?? '') : ''}
          proposal={text}
          mode={mode}
          lit={false}
        />
        {text?.why && <p className="mt-4 font-mono text-note text-muted-foreground">{text.why}</p>}
      </div>
    ) : shown.id === 'parts' ? (
      importing ? (
      <>
        <RowGroup>
          {[...new Set(base.filter((n) => n.id.startsWith('part:')).map((n) => (n.path ?? '').split('/')[0] || '.'))].map((g) => {
            const mine = base.filter((n) => n.id.startsWith('part:') && ((n.path ?? '').split('/')[0] || '.') === g)
            const kept = mine.filter((n) => n.checked !== false).length
            return (
              <div key={g} className="flex h-10 items-center gap-3 px-3">
                <span className="w-28 shrink-0 font-mono text-ui">{g === '.' ? './' : `${g}/`}</span>
                <span className="flex min-w-0 flex-1 items-center gap-1">
                  {[...new Set(mine.flatMap((n) => (n.stack ? [n.stack] : [])))].slice(0, 6).map((x) => (
                    <StackLogo key={x} stack={x} size={13} />
                  ))}
                </span>
                <span className="font-mono text-note text-muted-foreground">{kept === mine.length ? mine.length : `${kept}/${mine.length}`}</span>
              </div>
            )
          })}
        </RowGroup>
        {/* The structure on the right is where they are checked; a missed one, among every folder. */}
        <p className="mt-3 flex flex-wrap items-center gap-1 text-note text-muted-foreground">
          <ChevronRight className="size-3 text-trait" aria-hidden />
          {t('steps.partsHint')}
          <button type="button" onClick={() => setAllFolders((v) => !v)} className="underline decoration-border underline-offset-[3px] hover:text-foreground">
            {allFolders ? t('review.tree.lessFolders') : t('review.tree.allFolders')}
          </button>
        </p>
      </>
    ) : <RowGroup><PartRows blocks={shown.blocks} tree={base} mode={mode} flash={flash} /></RowGroup>
    ) : (
      rows(shown.blocks)
    )
    return body
  }

  // ── Jarvis: a message bar at the bottom of the point; unfolded, the conversation above it (⌘J) ──
  // Functions, not components: the message box keeps its focus as you type.
  const conversation = (): React.JSX.Element =>
    terminal && alive ? (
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
    )
  // What Jarvis said last, on one line: its question, or the first sentence of its last message.
  const lastAi = [...lines].reverse().find((l) => l.kind === 'ai')
  const last = pending
    ? (pending.questions[0]?.question ?? '')
    : busy
      ? t('creation.conversation.thinking')
      : (lastAi?.text ?? '').replace(/[*_`#>]/g, '').split(/(?<=[.:!?])\s|\n/)[0]?.trim() ?? ''
  const messageBox = (): React.JSX.Element => (
    <div className="px-3 pb-3 pt-2">
      {sendError && <p className="mb-2 text-note text-etat-danger-texte">{sendError}</p>}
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
          rows={started ? 1 : 3}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              send()
            }
          }}
          placeholder={!started ? t('creation.input.first') : pending ? t('creation.input.question') : t('steps.writeJarvis')}
          className="max-h-40 min-h-0 flex-1 resize-none border-0 bg-transparent p-0 text-ui shadow-none focus-visible:ring-0 dark:bg-transparent"
        />
        <Button size="icon" className="size-6 shrink-0" aria-label={t('creation.input.send')} onClick={send} disabled={!input.trim()}>
          <ArrowUp className="size-3.5" />
        </Button>
      </div>
    </div>
  )
  const jarvisBar = (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 px-8 pb-4">
      <div className="pointer-events-auto mx-auto max-w-[760px] overflow-hidden rounded-lg border bg-surface-elevee shadow-lg">
        {chat || !started ? (
          <div className={cn('flex flex-col border-b', started ? 'h-[52vh]' : 'h-[40vh]')}>
            {started && (
              <div className="flex h-9 shrink-0 items-center gap-2 px-3 shadow-[inset_0_-1px_0_var(--border)]">
                <span className="text-note font-medium">{t('steps.jarvis')}</span>
                <span className="truncate font-mono text-note tabular-nums text-muted-foreground" title={t('creation.tokens', { tokens: formatTokens(s.tokens) })}>
                  {formatDuration(s.workedMs)} · {formatTokens(s.tokens)}
                </span>
                <span className="flex-1" />
                {alive && (
                  <Button variant="ghost" size="sm" className={cn('h-6 gap-1 px-1.5 text-note', terminal && 'bg-accent')} onClick={() => setTerminal((v) => !v)}>
                    <SquareTerminal className="size-3.5" /> {t('creation.showTerminal')}
                  </Button>
                )}
                <Button variant="ghost" size="sm" className="h-6 gap-1 px-1.5 text-note" onClick={() => setChat(false)}>
                  {t('steps.fold')} <Shortcut keys="⌘J" />
                </Button>
              </div>
            )}
            <div className="relative min-h-0 flex-1">{conversation()}</div>
          </div>
        ) : (
          <button type="button" onClick={() => setChat(true)} className="flex w-full items-center gap-2 px-3 pt-2.5 text-left text-ui hover:text-foreground">
            {pending ? <StateIcon state="waitingOnYou" size={13} /> : busy ? <StateIcon state="active" muted size={13} /> : null}
            <span className="shrink-0 font-semibold">{t('steps.jarvis')}</span>
            <span className="min-w-0 flex-1 truncate text-muted-foreground">{last}</span>
            <span className="flex shrink-0 items-center gap-1 text-note text-muted-foreground">
              {pending ? t('steps.answer') : t('steps.seeConversation')} <Shortcut keys="⌘J" />
            </span>
          </button>
        )}
        {messageBox()}
      </div>
    </div>
  )

  // The action of the moment, in the header.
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
      {/* One line, like a project's page: « Projets › appwin-v2 », its state; Jarvis, the menu, the action. */}
      <header className="flex h-11 shrink-0 items-center gap-2 border-b pl-24 pr-3" style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}>
        <h1 className="flex min-w-0 items-center gap-1 text-page font-semibold" style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}>
          <button
            type="button"
            onClick={onClose}
            title={t('steps.closeKeeps')}
            className="-mx-1 shrink-0 rounded px-1 font-normal text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
          >
            {t('appSidebar.projects')}
          </button>
          <ChevronRight className="size-3.5 shrink-0 text-trait" aria-hidden />
          <span className="truncate">{name || (importing ? t('import.title') : t('creation.title'))}</span>
        </h1>
        <StateLabel state={status.state} label={status.label} muted className="ml-2 text-note" />
        <span className="flex-1" />
        <span className="flex shrink-0 items-center gap-1" style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}>
          {busy && (
            <Button variant="ghost" size="sm" className="h-7 gap-1.5 px-2 text-note" onClick={() => void window.atelier.creationStop(mode)}>
              <Square className="size-2.5 fill-current" /> {t('creation.stop')}
            </Button>
          )}
          {started && creation.state === 'open' && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="size-7" aria-label={t('steps.actions')}>
                  <MoreHorizontal className="size-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuItem onSelect={() => setRestart(true)}>
                  <RotateCcw className="size-3.5" /> {t('creation.restart')}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          <span className="ml-1">{action}</span>
        </span>
      </header>

      <div className="flex min-h-0 flex-1">
        {/* The point, centred at a reading width; Jarvis's bar at its foot. */}
        <div className="relative min-w-0 flex-1">
          <main className="h-full overflow-y-auto px-8 pb-44">
            <div className="mx-auto max-w-[760px]">
              {/* The big steps and their points, then the point shown. */}
              {(points.length > 0 || current === 'finish') && (
                <div className="sticky top-0 z-10 -mx-8 mb-8 border-b bg-surface-travail px-8 pb-3 pt-6">
                  <ReviewProgress
                    current={current}
                    onGo={setPoint}
                    columns={[
                      ...(['project', 'sheet', 'tools'] as PointGroup[])
                        .map((g) => ({
                          id: g,
                          name: t(GROUP_TITLES[g]),
                          points: points.filter((p) => p.group === g).map((p) => ({ id: p.id, done: pointDone(p), name: pointTitle(p.id) })),
                        }))
                        .filter((c) => c.points.length > 0),
                      { id: 'finish', name: finishName, points: [] },
                    ]}
                  />
                  {shown && <div className="mt-4">{navOf(shown)}</div>}
                </div>
              )}
              {pane()}
            </div>
          </main>
          {jarvisBar}
        </div>

        {/* On the right, the structure, always in view: what is on disk, what lives in Jarvis. */}
        <aside className={cn('flex w-[340px] shrink-0 flex-col border-l bg-sidebar', current === 'parts' && 'shadow-[inset_2px_0_0_color-mix(in_oklch,var(--foreground)_35%,transparent)]')}>
          <div className="flex h-9 shrink-0 items-center gap-2 px-3 shadow-[inset_0_-1px_0_var(--border)]">
            <span className={cn('shrink-0 text-note font-medium', current === 'parts' ? 'text-foreground' : 'text-muted-foreground')}>{t('steps.structure')}</span>
            <span className="min-w-0 truncate font-mono text-note text-muted-foreground" title={where}>
              {where.replace(/^\/Users\/[^/]+/, '~')}
            </span>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto py-1">
          <StructureTree
            tree={tree}
            blocks={blocks}
            mode={mode}
            steps={running || failedRun ? runSteps : null}
            root={where}
            selected={shown?.blocks[0]?.id ?? null}
            flash={flash}
            onSelect={select}
            allFolders={allFolders}
            editable={current === 'parts'}
            diskOnly
          />
          </div>
        </aside>
      </div>

      <ConfirmDialog
        open={confirm}
        decisions={decisions}
        env={env}
        onClose={() => setConfirm(false)}
        onCreated={() => {
          setConfirm(false)
          setPoint('finish')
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
              setPoint(null)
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
                  setPoint(null)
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
