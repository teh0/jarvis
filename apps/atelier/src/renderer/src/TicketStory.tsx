import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { cn } from 'cn'
import type { Ask } from '../../shared/entities'
import type { Chapter, SubagentCard } from '../../shared/readable'
import { parsePlan } from '../../shared/planTasks'
import { t } from '../../shared/i18n'
import { StateIcon, type StateName } from '@/components/design/state'
import { shadeScroll, useFrameShade } from './Shade'
import { ArrowLeftRight, ChevronRight, CirclePlay, GitCompare, Columns2, FileText, GitPullRequest, ListTodo, MessagesSquare, Square, X } from '@/components/design/icons'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { cardClass, glassClass } from '@/components/ui/card'
import ChatThread, { AgentsElsewhere, AskShownElsewhere, ChatNarrow, ReopenAsk, ComposerStatus, SubagentWork, useAgentNow, type Category, type TrailStep } from './ChatThread'
import { LiveEdits, LiveTerminal, relativeTo, useTrail } from './LiveTrail'
import { PlanFocus } from './PlanView'
import type { TrailEvent } from '../../shared/trail'
import QuestionCard from './QuestionCard'
import { ChangesTool, FileReader } from './ProjectFiles'
import { ToolPortal, useToolChanges, useTools, useToolViews } from './Tools'
import { TabPane, type MenuEntry, type ViewDef } from './Dock'
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '@/components/ui/resizable'
import {
  activatePane,
  closable,
  closeView,
  moveToOtherPane,
  openView,
  openViews,
  placeView,
  readLayout,
  resizePanes,
  splitView,
  toggleSplit,
  type Layout,
  type View,
} from '../../shared/layout'
import { Frame } from '@/components/design/frame'
import { Inline } from './AskView'
import { phasesOf } from './TicketStage'
import { stepOfSkill } from '../../shared/phases'
import { formatDuration } from '../../shared/format'
import { RelativeTime } from '@/components/design/misc'
import type { TicketDemoState } from '../../shared/demo'

type Tool = { id: string; name: string; Icon: React.ComponentType<{ className?: string }>; device?: boolean }

/**
 * The ticket's own documents, tabs beside the conversation (Theo, 2026-10-19: « plus logique de les avoir
 * ici ») — the rail on the right stays for what isn't the ticket's text: its progress, its tools.
 */
export const STORY_DOCS = ['ticket', 'plan', 'demo'] as const
const isDoc = (id: string): boolean => (STORY_DOCS as readonly string[]).includes(id)
const CONVERSATION = 'conversation'
/** The conversation in front, the documents beside it, one pane. */
const storyLayout = (): Layout => ({ panes: [{ tabs: [CONVERSATION, ...STORY_DOCS], active: CONVERSATION }], focus: 0, size: 50, closed: [], known: [] })

/**
 * A ticket as an IDE (Theo, 2026-10-17, after IntelliJ): at the left, the files the ticket changed, as
 * a tree; in the middle, tabs — the conversation with Jarvis first, always there, its question in the
 * thread; then a file you open from the tree. On the right, in the tool area every screen shares
 * (Tools.tsx): the progress — the request, each phase a chapter, the one at work live —, then the
 * plan, the changes, the demo, Figma, the pages and devices its sessions show.
 */
type StoryProps = Parameters<typeof TicketStoryV1>[0]

/**
 * The ticket's page, reworked (Theo, 2026-10-19: « décousu »): one path at the top, the conversation
 * with one « À toi » box, the current phase's document on the right. The page before stays behind
 * `atelier.ticketV1` while the new one settles, then goes.
 */
export default function TicketStory(props: StoryProps): React.JSX.Element {
  let v2 = false
  try {
    v2 = localStorage.getItem('atelier.ticketV1') !== '1'
  } catch {
    v2 = true
  }
  return v2 ? <TicketPage {...props} /> : <TicketStoryV1 {...props} />
}

function TicketStoryV1({
  chatKey,
  project,
  cwd,
  folder,
  ask,
  chapters,
  now,
  life,
  plan,
  shipped,
  merged,
  releaseNote,
  demoState,
  ship,
  pr,
  tools,
  firstView,
  drawer,
  onDrawer,
  contentOf,
  onOpenInside,
  conversation,
}: {
  chatKey: string
  project: string
  cwd: string
  folder: string
  ask: Ask | null
  chapters: Chapter[]
  /** the thread's clock, for the phases' durations */
  now: number
  /** what its session last declared, and when */
  life: { state: string; note: string; at?: string | null } | null
  plan: string
  /** a release took it to production */
  shipped: boolean
  /** its PR is merged, not yet in production */
  merged: boolean
  /** what its session left for the release */
  releaseNote: string
  /** where its demo stands: the Démo phase is green only once it passed */
  demoState: TicketDemoState
  /** at work by what it last said, but its session doesn't run: cut off (Jarvis restarted) */
  interrupted?: boolean
  /** the PR can be opened (demo passed, ticket ready): opens its preview; null otherwise */
  ship: (() => void) | null
  /** its PR, once opened and not merged yet */
  pr: { number: number; url: string } | null
  /** its side views, in the tool area */
  tools: Tool[]
  /** the side view in front on opening, when it was opened for it (a ticket to test: `demo`) */
  firstView?: string
  /** the file in front in the middle (`file:<path>`); null, the conversation */
  drawer: string | null
  onDrawer: (id: string | null) => void
  /** what a tool's tab holds */
  contentOf: (id: string) => React.ReactNode
  /** a web link from the conversation: in Jarvis's browser */
  onOpenInside: (url: string) => void
  /** the session's conversation, opening which resumes it; null without one: it's read from its transcript */
  conversation: React.ReactNode
}): React.JSX.Element {
  // Its side views, in the tool area: the progress first, open the first time the ticket is — or the
  // one it was opened for.
  const area = useTools()
  const docs = tools.filter((x) => isDoc(x.id))
  const aside = tools.filter((x) => !isDoc(x.id))
  useToolViews('ticket', [{ id: 'progress', name: t('ticketStory.progress'), Icon: ListTodo }, ...aside])

  // The middle: the conversation and the ticket's documents in tabs, one pane or two side by side, a
  // tab dragged from one to the other (Theo, 2026-10-19: « comme à l'époque ») — shared/layout.ts, the
  // bench's own; remembered per ticket.
  const layoutKey = `atelier.story.${folder}`
  const [disp, setDisp] = useState<Layout>(() => {
    try {
      const saved = localStorage.getItem(layoutKey)
      if (saved) return readLayout(saved)
    } catch {
      /* storage unavailable: the default layout */
    }
    return storyLayout()
  })
  useEffect(() => {
    try {
      localStorage.setItem(layoutKey, JSON.stringify(disp))
    } catch {
      /* this opening only */
    }
  }, [layoutKey, disp])
  const [dragging, setDragging] = useState(false)
  const exists = (v: View): boolean => v === CONVERSATION || v.startsWith('file:') || docs.some((d) => d.id === v)
  // A document or a file asked from elsewhere (Progression, the demo's banner, a link): shown where it is,
  // or opened in the pane that has focus.
  useEffect(() => {
    if (!drawer) return
    setDisp((d) => openView(d, drawer))
    onDrawer(null)
  }, [drawer])
  // Modifs, the project's tool, reads the ticket's worktree while it's in front.
  useToolChanges(cwd ? { cwd } : null)
  useEffect(() => {
    if (firstView && isDoc(firstView)) setDisp((d) => openView(d, firstView))
    if (firstView && !isDoc(firstView)) area.reveal(firstView)
    else area.revealFirst('progress')
  }, [])
  // A page or a device a session just showed comes up once, without taking the place of what's in front.
  const known = useRef<Set<string> | null>(null)
  useEffect(() => {
    const ids = tools.filter((x) => x.id.startsWith('view:')).map((x) => x.id)
    if (known.current) for (const id of ids) if (!known.current.has(id)) area.reveal(id, true)
    known.current = new Set(ids)
  })
  /** A view asked from the progress or the conversation: a file or a document in the middle, the rest in the area. */
  const open = (id: string | null): void =>
    id === null ? setDisp((d) => openView(d, CONVERSATION)) : id.startsWith('file:') || isDoc(id) ? setDisp((d) => openView(d, id)) : area.reveal(id)
  // A subagent's card in the conversation: its work is in Progression, open and in view.
  const [focus, setFocus] = useState<string | null>(null)
  const showAgent = (callId: string): void => {
    setFocus(null)
    requestAnimationFrame(() => setFocus(callId))
    area.reveal('progress')
  }

  const defOf = (v: View): ViewDef => {
    if (v === CONVERSATION) return { id: v, name: t('setupView.conversation'), Icon: MessagesSquare, category: 'document', keepMounted: true }
    if (v.startsWith('file:')) return { id: v, name: v.slice(5).split('/').pop() ?? v, Icon: FileText, category: 'tool', keepMounted: true }
    const d = docs.find((x) => x.id === v)
    return { id: v, name: d?.name ?? v, Icon: d?.Icon ?? FileText, category: 'document', keepMounted: true }
  }
  const contentOfView = (v: View): React.ReactNode => {
    if (v === CONVERSATION) return conversation ?? <ChatThread chatKey={chatKey} project={project} cwd={cwd} folder={folder} ask={ask} onOpenInside={onOpenInside} scene />
    if (v.startsWith('file:'))
      return (
        <div className="flex min-h-0 flex-1 flex-col bg-background">
          <FileReader cwd={cwd} path={v.slice(5)} against="branche" />
        </div>
      )
    return contentOf(v)
  }
  const menuOf = (v: View): MenuEntry[][] => [
    [{ key: 'close', name: t('ticketCapture.close'), Icon: X, disabled: v === CONVERSATION || !closable(disp, v), run: () => setDisp((d) => closeView(d, v)) }],
    disp.panes.length === 2
      ? [
          { key: 'move', name: t('ticketCapture.menu.moveToOther'), Icon: ArrowLeftRight, run: () => setDisp((d) => moveToOtherPane(d, v)) },
          { key: 'merge', name: t('ticketCapture.menu.merge'), Icon: Square, run: () => setDisp(toggleSplit) },
        ]
      : [{ key: 'split', name: t('ticketCapture.splitRight'), Icon: Columns2, disabled: splitView(disp, v, 'right') === disp, run: () => setDisp((d) => splitView(d, v, 'right')) }],
  ]
  const allViews = [CONVERSATION, ...docs.map((d) => d.id)].map(defOf)
  const openSet = new Set(openViews(disp))
  const pane = (i: number): React.ReactNode => (
    <TabPane
      pane={disp.panes[i]}
      focus={disp.focus === i}
      isSplit={disp.panes.length === 2}
      defs={defOf}
      allViews={allViews}
      openViews={openSet}
      closable={(v) => v !== CONVERSATION && closable(disp, v)}
      dragging={dragging}
      setDragging={setDragging}
      activate={(v) => setDisp((d) => activatePane(d, i, v))}
      open={(v) => setDisp((d) => openView(d, v, i))}
      close={(v) => setDisp((d) => closeView(d, v))}
      place={(v, k) => setDisp((d) => placeView(d, v, i, k))}
      split={(v, side) => setDisp((d) => splitView(d, v, side))}
      toggleSplit={() => setDisp(toggleSplit)}
      reset={() => setDisp(storyLayout())}
      menu={menuOf}
      content={(v) => (exists(v) ? contentOfView(v) : null)}
    />
  )

  return (
    <AgentsElsewhere.Provider value={showAgent}>
    <div className="relative flex min-h-0 flex-1">
      {/* The middle: one pane, or two side by side. */}
      <main className={cn('relative z-10 flex min-h-0 min-w-0 flex-1 flex-col', glassClass)}>
        <ResizablePanelGroup
          orientation="horizontal"
          className="min-h-0 min-w-0 flex-1"
          onLayoutChanged={(l, meta) => {
            if (meta.isUserInteraction && typeof l.gauche === 'number' && disp.panes.length === 2) setDisp((d) => resizePanes(d, l.gauche))
          }}
        >
          <ResizablePanel id="gauche" defaultSize={disp.panes.length === 2 ? String(disp.size) : '100'} minSize="20" className="min-h-0 min-w-0 overflow-hidden">
            {pane(0)}
          </ResizablePanel>
          {disp.panes.length === 2 && (
            <>
              <ResizableHandle />
              <ResizablePanel id="droite" defaultSize={String(100 - disp.size)} minSize="20" className="min-h-0 min-w-0 overflow-hidden">
                {pane(1)}
              </ResizablePanel>
            </>
          )}
        </ResizablePanelGroup>
      </main>

      <ToolPortal id="progress">
        <div className="min-h-0 flex-1 overflow-y-auto px-5 pt-5 pb-10">
          <Progress chapters={chapters} now={now} life={life} plan={plan} shipped={shipped} merged={merged} releaseNote={releaseNote} demoState={demoState} ship={ship} pr={pr} onOpen={open} work={{ chatKey, project, cwd, onOpenInside }} focus={focus} />
        </div>
      </ToolPortal>
      {aside.map((x) => (
        <ToolPortal key={x.id} id={x.id}>
          {contentOf(x.id)}
        </ToolPortal>
      ))}
    </div>
    </AgentsElsewhere.Provider>
  )
}

/**
 * The ticket's progress, at a glance (Theo, 2026-10-17: « à la limite les agents oui, mais pour le
 * reste ? »): what's for you first (to test, in prod); then each phase on one line — its state, its
 * comings and goings, its time, the tasks done for the code —, and under the phase at work only its
 * subagents. The request, the plan, the changes: the rail opens them.
 */
function Progress({
  chapters,
  now,
  life,
  plan,
  shipped,
  merged,
  releaseNote,
  demoState,
  ship,
  pr,
  onOpen,
  work,
  focus,
}: {
  chapters: Chapter[]
  now: number
  life: { state: string; note: string } | null
  plan: string
  shipped: boolean
  merged: boolean
  releaseNote: string
  demoState: TicketDemoState
  ship: (() => void) | null
  pr: { number: number; url: string } | null
  onOpen: (id: string) => void
  /** where its subagents' work is read */
  work: Work
  /** the subagent asked from the conversation: open, and in view */
  focus: string | null
}): React.JSX.Element {
  // What's for you, the furthest first: in prod, the PR open, the PR to open, the test to do.
  const now_ = shipped ? 'shipped' : merged ? 'merged' : pr ? 'pr' : ship ? 'ship' : life?.state === 'to_test' || life?.state === 'ready' ? 'toTest' : null
  const phases = phasesOf(chapters)
  const tasks = plan ? parsePlan(plan).tasks : []
  // How long each phase took, from its chapters.
  const spent = (step: string): number =>
    chapters
      .filter((c) => stepOfSkill(c.skill ?? '') === step)
      .reduce((n, c) => n + Math.max(0, (c.endedAt ? Date.parse(c.endedAt) : now) - Date.parse(c.startedAt)), 0)
  const done = tasks.filter((x) => x.state === 'done').length
  return (
    <>
      {now_ && (
        <Frame className="anim-arrive mb-6 flex flex-col gap-3">
          <span className="font-mono text-note text-muted-foreground">{t(`ticketStage.now.${now_}.eyebrow`)}</span>
          <span className="text-[20px] leading-tight font-medium">{t(`ticketStage.now.${now_}.title`, { n: pr?.number ?? 0 })}</span>
          {(now_ === 'toTest' || now_ === 'ship') && life?.note && (
            <p className="text-ui text-muted-foreground">
              <Inline text={life.note} />
            </p>
          )}
          {/* What its session left for the release (Theo, 2026-10-19): read by it, shown here. */}
          {releaseNote && (now_ === 'ship' || now_ === 'pr' || now_ === 'merged') && (
            <div className="flex flex-col gap-1 border-l border-border pl-3">
              <span className="font-mono text-note text-muted-foreground">{t('ticketStage.releaseNote')}</span>
              <p className="text-ui text-foreground/85">
                <Inline text={releaseNote} />
              </p>
            </div>
          )}
          {now_ === 'toTest' && (
            <Button className="h-8 self-start px-3" onClick={() => onOpen('demo')}>
              {t('ticketStage.openDemo')}
            </Button>
          )}
          {now_ === 'ship' && ship && (
            <Button className="h-8 gap-2 self-start px-3" onClick={ship}>
              <GitPullRequest className="size-3.5" />
              {t('ticketCapture.pr.button')}
            </Button>
          )}
          {now_ === 'pr' && pr && (
            <Button variant="outline" className="h-8 self-start px-3" onClick={() => window.open(pr.url)}>
              {t('ticketStage.now.pr.open')}
            </Button>
          )}
        </Frame>
      )}
      {phases.map((p) => (
        <Beat
          key={p.step}
          state={p.step === 'demo' && p.state !== 'pending' ? DEMO_PHASE[demoState] : p.state}
          label={p.label}
          passes={p.passes}
          spent={p.state === 'pending' ? 0 : spent(p.step)}
          meta={p.step === 'implement' && tasks.length > 0 && p.state !== 'pending' ? `${done}/${tasks.length}` : ''}
          outcome={p.state === 'pending' ? '' : p.step === 'demo' ? t(`ticketStory.outcome.demo_${demoState}`) : outcomeOf(p.step, p.cards, tasks.length)}
          onOpen={p.state === 'pending' ? undefined : () => onOpen(p.step === 'plan' ? 'plan' : p.step === 'demo' ? 'demo' : 'changes')}
        >
          {p.state !== 'pending' && p.cards.length > 0 && <Helpers cards={p.cards} work={work} focus={focus} now={now} />}
        </Beat>
      ))}
    </>
  )
}

/**
 * A chapter of the story: on the thread at the left, its state; its name, the comings and goings;
 * then what it holds. A release's stages are told with it too (Release.tsx).
 */
export function Beat({
  state,
  label,
  passes = 0,
  spent = 0,
  meta = '',
  outcome = '',
  onOpen,
  children,
}: {
  state: StateName
  label: string
  passes?: number
  /** how long the phase took so far, in ms */
  spent?: number
  /** at the end of its line: the tasks done */
  meta?: string
  /** what it gave, in a few words: the plan's tasks, a review's verdict, a demo's outcome */
  outcome?: string
  /** opens its tab: the plan, the changes, the demo */
  onOpen?: () => void
  children?: React.ReactNode
}): React.JSX.Element {
  return (
    <section className="flex gap-3">
      <div className="flex w-4 shrink-0 flex-col items-center">
        <StateIcon state={state} size={14} muted={state === 'pending'} className="mt-[3px] shrink-0" />
        <span className={cn('mt-2 w-px flex-1', state === 'done' ? 'bg-foreground/25' : 'bg-white/[0.07]')} />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-2 pb-6">
        <button
          type="button"
          disabled={!onOpen}
          onClick={onOpen}
          className="group flex flex-col gap-1 text-left enabled:cursor-pointer"
        >
          <span className="flex w-full items-baseline gap-2">
            <span className={cn('text-[15px] leading-tight font-medium group-enabled:group-hover:underline group-enabled:group-hover:underline-offset-4', state === 'pending' && 'text-muted-foreground/60', state === 'active' && 'text-foreground')}>{label}</span>
            {passes > 1 && <span className="font-mono text-note text-muted-foreground">⟳{passes}</span>}
            {spent > 0 && <span className="font-mono text-note text-muted-foreground/70">{formatDuration(spent)}</span>}
            <span className="ml-auto flex items-baseline gap-2">
              {meta && <span className="font-mono text-note text-muted-foreground tabular-nums">{meta}</span>}
              {onOpen && <span className="text-note text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100">→</span>}
            </span>
          </span>
          {outcome && <span className="line-clamp-2 text-note text-muted-foreground">{outcome}</span>}
        </button>
        {children}
      </div>
    </section>
  )
}

/**
 * What a phase gave, in a word: the plan's tasks; the review's verdict, its report's first word
 * (review-brief.md) — never a subagent's raw sentence (Theo, 2026-10-19: « illisible »). The demo's
 * outcome has its tab and the card above.
 */
function outcomeOf(step: string, cards: Chapter['cards'], tasks: number): string {
  if (step === 'plan') return tasks ? t('ticketStory.outcome.plan', { count: tasks }) : ''
  if (step !== 'review') return ''
  const verdict = /^\W*(accepted|to_fix|to_rule)\b/i.exec(cards.findLast((c) => /^\W*(accepted|to_fix|to_rule)\b/i.test(c.result))?.result ?? '')?.[1]
  return verdict ? t(`ticketStory.outcome.${verdict.toLowerCase() as 'accepted' | 'to_fix' | 'to_rule'}`) : ''
}

/**
 * The Démo phase by its demo, not by the subagent that wrote the scenario (Theo, 2026-10-19: « la démo
 * est en vert, c'est chelou »): green once it passed; to play, it waits on you.
 */
const DEMO_PHASE: Record<TicketDemoState, StateName> = {
  none: 'waitingOnYou',
  toTest: 'waitingOnYou',
  running: 'active',
  passed: 'done',
  failed: 'error',
  blocked: 'waitingOnYou',
}

type Work = { chatKey: string; project: string; cwd: string; onOpenInside: (url: string) => void }

/**
 * A phase's subagents, read at a glance (Theo, 2026-10-19: « beaucoup trop de détails, illisible »): the
 * ones at work, open as they go; the finished ones behind one line, opened on a click — or by itself
 * when the conversation asks for one of them.
 */
function Helpers({ cards, work, focus, now, cut = false }: { cards: SubagentCard[]; work: Work; focus: string | null; now: number; /** its session is cut: none of them works any more */ cut?: boolean }): React.JSX.Element {
  // Its session cut off, a subagent never gave its end: it died with it, it doesn't work for ever.
  const shown = cut ? cards.map((c) => (c.endedAt === null ? { ...c, endedAt: c.startedAt, status: c.status || t('ticketStory.v2.cut') } : c)) : cards
  const running = shown.filter((c) => c.endedAt === null)
  const done = shown.filter((c) => c.endedAt !== null)
  const [open, setOpen] = useState(false)
  useEffect(() => {
    if (focus && done.some((c) => c.callId === focus)) setOpen(true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus])
  return (
    <div className="flex flex-col gap-1">
      {running.map((c) => (
        <Helper key={`${c.name}:${c.startedAt}`} card={c} work={work} focus={focus} now={now} />
      ))}
      {done.length > 0 && (
        <button type="button" onClick={() => setOpen(!open)} className="flex items-center gap-1.5 self-start py-0.5 text-note text-muted-foreground hover:text-foreground">
          <ChevronRight className={cn('size-3 transition-transform', open && 'rotate-90')} />
          {t('ticketStory.helpersDone', { count: done.length })}
        </button>
      )}
      {open && done.map((c) => <Helper key={`${c.name}:${c.startedAt}`} card={c} work={work} focus={focus} now={now} />)}
    </div>
  )
}

/**
 * A subagent of the phase (Theo, 2026-10-19: « mettre plus en évidence le travail des sous-agents »): its
 * task, its kind, its time, what it gave; opened, its work as it goes — open by itself while it works,
 * or when the conversation's card asks for it.
 */
function Helper({ card, work, focus, now }: { card: SubagentCard; work: Work; focus: string | null; now: number }): React.JSX.Element {
  const running = card.endedAt === null
  const [open, setOpen] = useState(running)
  const row = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (running) setOpen(true)
  }, [running])
  useEffect(() => {
    if (!focus || focus !== card.callId) return
    setOpen(true)
    row.current?.scrollIntoView({ block: 'start', behavior: 'smooth' })
  }, [focus])
  const took = card.duration ?? (running ? now - Date.parse(card.startedAt) : null)
  return (
    <div ref={row} className="min-w-0">
      <button type="button" onClick={() => setOpen(!open)} className="group flex w-full min-w-0 items-center gap-2 py-0.5 text-left">
        <StateIcon state={running ? 'active' : card.status ? 'error' : 'done'} size={10} muted={!running} className="shrink-0" />
        <span className="min-w-0 truncate text-ui text-foreground/85" title={card.description}>
          {card.description || card.name}
        </span>
        <span className="shrink-0 font-mono text-micro text-muted-foreground">{card.agentType}</span>
        <span className="flex-1" />
        {took != null && took > 0 && <span className="shrink-0 font-mono text-micro text-muted-foreground tabular-nums">{formatDuration(took)}</span>}
        <ChevronRight className={cn('size-3 shrink-0 text-muted-foreground transition-transform', open && 'rotate-90')} />
      </button>
      {open && card.callId && (
        <div className={cn('mt-1.5 mb-2 border-l pl-3', running ? 'border-etat-actif/40' : 'border-border')}>
          <SubagentWork chatKey={work.chatKey} project={work.project} cwd={work.cwd} callId={card.callId} running={running} onOpenInside={work.onOpenInside} />
        </div>
      )}
    </div>
  )
}

// ── The page reworked ───────────────────────────────────────────────────────

/** The box's note, two lines; the rest a click away (Theo, 2026-10-19: « il est gros ce pavé »). */
function BoxNote({ text }: { text: string }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const long = text.length > 160 || text.includes('\n')
  return (
    <div className="flex flex-col items-start gap-0.5 text-note text-muted-foreground">
      <p className={cn('whitespace-pre-line', !open && 'line-clamp-2')}>
        <Inline text={text} />
      </p>
      {long && (
        <button type="button" onClick={() => setOpen(!open)} className="text-foreground/70 hover:text-foreground">
          {open ? t('ticketStory.v2.less') : t('ticketStory.v2.more')}
        </button>
      )}
    </div>
  )
}

type Doc = 'ticket' | 'plan' | 'changes' | 'demo'
const DOC_OF_STEP: Record<string, Doc> = { plan: 'plan', implement: 'changes', review: 'changes', demo: 'demo' }

/**
 * Three places, one role each (Theo, 2026-10-19: « ça me semble décousu »): at the top, the ticket's path
 * — Plan, Code, Relecture, Démo, PR —, each step its state, a click opens it; in the middle, the
 * conversation, and over its box the one thing to do now; on the right, the current step's document,
 * following on its own — the plan, the changes, the demo —, its subagents at work in it.
 */
function TicketPage({
  chatKey,
  project,
  cwd,
  folder,
  ask,
  chapters,
  life,
  plan,
  shipped,
  merged,
  releaseNote,
  demoState,
  interrupted = false,
  ship,
  pr,
  tools,
  contentOf,
  onOpenInside,
  conversation,
}: StoryProps): React.JSX.Element {
  // The tools stay in the rail (a page, a device, Figma); the documents are the page's own.
  const aside = tools.filter((x) => !isDoc(x.id))
  useToolViews('ticket', aside)
  useToolChanges(cwd ? { cwd } : null)

  const phases = phasesOf(chapters)
  const tasks = plan ? parsePlan(plan).tasks : []
  const stateOf = (p: (typeof phases)[number]): StateName => (p.step === 'demo' && p.state !== 'pending' ? DEMO_PHASE[demoState] : p.state)
  // Its PR opened, the ticket is done (Theo, 2026-10-19): what happens to it next is the release's.
  // The test's steps, its latest attempt: one landing each.
  const demoSteps = useDemoSteps(folder, phases.find((p) => p.step === 'demo')?.state !== 'pending')
  const prState: StateName = shipped || merged || pr ? 'done' : ship ? 'waitingOnYou' : 'pending'
  // The landings, from the bottom: the plan, each of its tasks (Code until it has some), the review, the demo, the PR.
  const implement = phases.find((p) => p.step === 'implement')
  const firstOpen = tasks.findIndex((x) => x.state !== 'done')
  // A task's subagents: those that name it (« Tâche 2 »), the others with the task at hand.
  const taskOfCard = (c: SubagentCard): number => Number(/(?:t[âa]che|task)\s*(\d+)/i.exec(`${c.description} ${c.name}`)?.[1] ?? (tasks[firstOpen < 0 ? tasks.length - 1 : firstOpen]?.n ?? 0))
  const climbed: Landing[] = [
    ...phases.flatMap((p): Landing[] =>
      p.step === 'implement' && tasks.length
        ? tasks.map((x, k) => ({
            id: `task-${x.n}`,
            label: t('ticketStory.v3.task', { n: x.n }),
            detail: x.title,
            // The first open task is at work as soon as the code is: its phase says so, or the session working past
            // the plan (« je code la 8e ») before any of its boxes is ticked.
            state: x.state === 'done' ? 'done' : k === firstOpen && (implement?.state === 'active' || (life?.state === 'working' && !interrupted && phases.find((q) => q.step === 'plan')?.state === 'done')) ? 'active' : x.state === 'inProgress' ? 'active' : 'pending',
            // A click on it opens the plan on this task (Theo, 2026-10-20).
            doc: 'plan',
            // Its steps on the line, the line the guarantor of where it stands (Theo, 2026-10-20).
            marks: x.steps.map((st) => ({ label: markLabel(st), done: st.checked })),
            cards: p.cards.filter((c) => taskOfCard(c) === x.n),
          }))
        : p.step === 'demo' && demoSteps.length
          ? // Each step of the test a landing (Theo, 2026-10-20: « une étape de démo à tester peut représenter un jalon »).
            demoSteps.map((x, k): Landing => ({
              id: `demo-${x.n}`,
              label: t('ticketStory.v3.test', { n: x.n }),
              detail: x.action,
              state:
                x.status === 'ok' ? 'done' : x.status === 'failed' ? 'error' : x.status === 'blocked' ? 'waitingOnYou'
                : k === demoSteps.findIndex((y) => y.status === 'todo') && stateOf(p) !== 'pending' ? (demoState === 'toTest' ? 'waitingOnYou' : 'active')
                : 'pending',
              doc: 'demo',
              cards: k === 0 ? p.cards : [],
              step: x,
            }))
          : [{ id: p.step, label: p.label, detail: p.step === 'demo' && p.state !== 'pending' ? t(`ticketStory.outcome.demo_${demoState}`) : '', state: stateOf(p), doc: DOC_OF_STEP[p.step] ?? 'ticket', cards: p.cards }],
    ),
    { id: 'pr', label: 'PR', detail: shipped ? t('ticketStory.v2.inProd') : merged ? t('ticketStory.v2.merged') : pr ? `#${pr.number}` : '', state: prState, url: pr?.url },
  ]
  // A landing under one that's done is done too, whatever the thread says: a thread read short (Jarvis just
  // restarted) never sends the line back to the plan under four ticked tasks (Theo, 2026-10-20).
  const lastDone = climbed.map((x) => x.state === 'done').lastIndexOf(true)
  const landings = climbed.map((x, k): Landing => (k < lastDone && x.state !== 'done' && x.state !== 'error' ? { ...x, state: 'done' } : x))
  // The step at work: its work shows, live, in the story; a click on the path opens a document on the side.
  const open = landings.findIndex((x) => x.state !== 'done')
  // The landing at hand, where the line stands: the first not done once begun, else the last one done.
  const at = open < 0 ? landings.length - 1 : open > 0 && landings[open].state === 'pending' ? open - 1 : open
  const here = landings[at]
  // The live view follows the landing at hand, so it never tells another story than the line.
  const live = here.id.startsWith('task-') ? 'implement' : here.id.startsWith('demo') ? 'demo' : here.id !== 'pr' ? here.id : (phases.find((p) => p.state === 'active')?.step ?? [...phases].reverse().find((p) => p.state !== 'pending')?.step ?? 'plan')
  const [side, setSide] = useState<Doc | 'conversation'>('conversation')
  // The subagents at work in the step at hand: the newest launches, those whose end hasn't come.
  // Its subagents at work, only while the session works: a stopped one has none, whatever its thread says.
  const runningCards = life?.state === 'working' && !interrupted ? (phases.find((p) => p.step === live)?.cards ?? []).filter((c) => c.endedAt === null).slice(-2) : []

  // The one thing to do now, over the box; nothing when nothing waits on you.
  const toTest = life?.state === 'to_test'
  // Only what waits on you: a PR opened ends the ticket, and nothing waits any more.
  // Cut off first: what it last said isn't true any more, and only you can set it going again.
  const box: { title: string; note?: string; actions: React.ReactNode } | null = interrupted
    ? {
        title: t('ticketStory.v2.box.interrupted'),
        actions: (
          <Button size="sm" className="h-7" onClick={() => void window.atelier.chat.send(chatKey, t('ticketStory.v2.resumeMessage'))}>
            {t('ticketStory.v2.resume')}
          </Button>
        ),
      }
    : shipped || merged || pr
    ? null
    : ship
          ? {
              title: t('ticketStory.v2.box.ship'),
              note: releaseNote,
              actions: (
                <Button size="sm" className="h-7 gap-1.5" onClick={ship}>
                  <GitPullRequest className="size-3.5" />
                  {t('ticketCapture.pr.button')}
                </Button>
              ),
            }
          : toTest && demoState === 'passed'
            ? {
                title: t('ticketStory.v2.box.demoPassed'),
                
                actions: (
                  <Button size="sm" className="h-7" onClick={() => void window.atelier.ticketApproveDemo(folder)}>
                    {t('demo.toTest.approve')}
                  </Button>
                ),
              }
            : toTest && (demoState === 'failed' || demoState === 'blocked')
              ? { title: t(demoState === 'failed' ? 'ticketStory.v2.box.demoFailed' : 'ticketStory.v2.box.demoBlocked'),  actions: <Button size="sm" variant="outline" className="h-7" onClick={() => setSide('demo')}>{t('ticketStory.v2.see')}</Button> }
              : // Waiting with nothing to click: my sentence, the page's title, says it (Theo: « encore trop de texte »).
                life?.state === 'waiting'
                ? null
              : toTest
                ? {
                    // The test's own buttons are in it, under the box (the Démo tab): said once.
                    title: t('ticketStory.v2.box.toPlay'),
                    note: live === 'demo' ? t('ticketStory.v2.box.toPlayBelow') : undefined,
                    actions:
                      live === 'demo' ? null : (
                        <Button size="sm" variant="outline" className="h-7" onClick={() => setSide('demo')}>
                          {t('ticketStory.v2.see')}
                        </Button>
                      ),
                  }
                : null
  const status = box ? (
    <div className="flex flex-col gap-2 border border-etat-attention/40 bg-etat-attention/[0.06] px-3.5 py-2.5 text-foreground">
      <div className="flex items-center gap-2">
        <StateIcon state="waitingOnYou" size={12} />
        <span className="text-ui font-medium">{box.title}</span>
        <span className="flex-1" />
        {box.actions}
      </div>
      {box.note && <BoxNote text={box.note} />}
    </div>
  ) : null

  const DOCS: { id: Doc | 'conversation'; name: string }[] = [
    { id: 'conversation', name: t('setupView.conversation') },
    { id: 'ticket', name: t('ticketStory.v2.docs.ticket') },
    { id: 'plan', name: t('ticketStory.v2.docs.plan') },
    { id: 'changes', name: t('ticketStory.v2.docs.changes') },
    { id: 'demo', name: t('ticketStory.v2.docs.demo') },
  ]

  // A wave from Jarvis at each action of an agent at work: the terrain stirs with it.
  const [waves, setWaves] = useState<{ id: string; kind: Category | '' }[]>([])
  const wave = (id: string, kind: Category | ''): void => setWaves((w) => (w.some((x) => x.id === id) ? w : [...w, { id, kind }].slice(-4)))
  // What I say right now, in my own words: the question that waits, a cut session, or my sentence.
  // The question itself is in its card, under: the title doesn't say it twice.
  const saying = interrupted ? t('ticketStory.v2.box.interrupted') : life?.note || (ask ? t('ticketStory.v3.asking') : '')
  // The plan's task a landing's click asks for (PlanView's PlanFocus).
  const [planFocus, setPlanFocus] = useState<number | null>(null)
  // A question opens over the page, once (Theo, 2026-10-20: « un système de popup »); closed, a block in
  // the conversation and a button under the title open it again.
  const [askOpen, setAskOpen] = useState(false)
  const askSeen = useRef('')
  useEffect(() => {
    if (ask && ask.qid !== askSeen.current) {
      askSeen.current = ask.qid
      setAskOpen(true)
    }
    if (!ask) setAskOpen(false)
  }, [ask])
  // The ticket's documents go in its top bar (TicketCapture leaves them a place): they're the ticket's, not a landing's.
  const [docsSlot, setDocsSlot] = useState<HTMLElement | null>(null)
  useEffect(() => {
    setDocsSlot(document.getElementById('ticket-docs'))
  }, [])
  const mood: StateName = interrupted || ask || box || life?.state === 'waiting' ? 'waitingOnYou' : life?.state === 'working' ? 'active' : 'done'
  const working = life?.state === 'working' && !interrupted
  // The terrain shows more here, as in the mock-up (Theo: « sur la maquette c'est un gris, j'aime beaucoup l'effet »).
  useFrameShade({ activity: waves.length, busy: working, waiting: mood === 'waitingOnYou', strength: 1.7 })
  // What my sessions read, write and run, as it happens (LiveTrail.tsx): the notches on the way, the code, the terminal.
  const { events: trail, since } = useTrail(folder)
  const steps = stepsByLanding(landings, trail, cwd)
  const chatWidth = useChatWidth()

  return (
    <AgentsElsewhere.Provider value={null}>
      <AskShownElsewhere.Provider value>
       <ReopenAsk.Provider value={() => setAskOpen(true)}>
        <ComposerStatus.Provider value={null}>
          {/* The climb in the middle (Theo, 2026-10-20: « centrer la ligne, la conversation en plus petit »): the
              line rising through the page, one landing per step, a notch per file read or written on the
              way, the view riding up with me; on its right, what waits on you and the landing's work as
              it's made; the conversation on the left, what I'm doing at its head. */}
          <div className="relative z-10 min-h-0 flex-1">
            <Climb landings={landings} working={working} steps={steps} lineX={lineXOf(chatWidth)} onOpen={(x) => {
              if (x.url) return void window.open(x.url)
              setPlanFocus(x.id.startsWith('task-') ? Number(x.id.slice(5)) : null)
              if (x.doc) setSide(x.doc)
            }} />
            <div className="absolute inset-y-0 right-0 overflow-x-hidden overflow-y-auto" style={{ left: lineXOf(chatWidth) + 40 }}>
              <div className="flex h-full min-h-[640px] max-w-[1600px] flex-col gap-4 pt-6 pr-8 pb-6">
                {/* The landing at hand, the page's title: its name above, then what I say about it, large
                    (Theo, 2026-10-20: « pas de vraie hiérarchie »). The ticket and its documents sit in the top bar. */}
                <div className="flex flex-col gap-2">
                  <div className="flex items-baseline gap-2 font-mono text-micro tracking-[0.06em] text-muted-foreground uppercase">
                    <span className="shrink-0 whitespace-nowrap">{here.label}</span>
                    {here.detail && <span className="min-w-0 truncate tracking-normal normal-case">{here.detail}</span>}
                    <span className="flex-1" />
                    {!ask && !interrupted && life?.at && <RelativeTime date={life.at} className="shrink-0 tracking-normal normal-case" />}
                  </div>
                  {saying && (
                    <h2 className="text-titre leading-snug font-medium text-balance text-foreground">
                      <Inline text={saying} />
                    </h2>
                  )}
                  {!interrupted && runningCards.map((c) => <AgentNow key={c.callId || c.name} card={c} chatKey={chatKey} project={project} cwd={cwd} onAction={wave} />)}
                </div>
                {/* The one prompt: what waits on you. */}
                {ask ? (
                  <Button className="h-9 self-start px-4" onClick={() => setAskOpen(true)}>
                    {t('chatView.askReopen')}
                  </Button>
                ) : interrupted ? (
                  <Button className="h-9 self-start px-4" onClick={() => void window.atelier.chat.send(chatKey, t('ticketStory.v2.resumeMessage'))}>
                    {t('ticketStory.v2.resume')}
                  </Button>
                ) : (
                  status
                )}
                {/* The landing's work, large: what's being made right now. */}
                {/* The landing's work takes the height left; the commands keep a strip under it, in sight. */}
                <div className="flex min-h-0 flex-1 flex-col">
                  <LiveWork step={live} plan={plan} cwd={cwd} working={working} asking={!!ask} demo={contentOf('demo')} demoStep={here.step ?? demoSteps.find((x) => x.status !== 'ok') ?? demoSteps.at(-1)} demoTotal={demoSteps.length} onAllDemo={() => setSide('demo')} trail={trail} since={since} />
                </div>
                {live !== 'implement' && live !== 'review' && <LiveTerminal events={trail} since={since} />}
              </div>
            </div>
            {/* The conversation, a block on the left: the thread alone, what I say now is the page's title. */}
            <div style={{ width: chatWidth }} className="discussion-serree absolute top-4 bottom-4 left-4 z-10 flex flex-col overflow-hidden border border-foreground/[0.08] bg-surface-panneau/80 shadow-[0_10px_40px_rgba(0,0,0,0.35)] backdrop-blur-md [&_.prose]:text-[14px]! [&_.prose]:leading-[1.6]! [&_.prose_:where(li)]:my-[0.1em]! [&_.prose_:where(p,ul,ol)]:my-[0.45em]!">
              <ChatNarrow.Provider value>
                <div className="flex min-h-0 flex-1 flex-col">{conversation ?? <ChatThread chatKey={chatKey} project={project} cwd={cwd} folder={folder} ask={ask} onOpenInside={onOpenInside} />}</div>
              </ChatNarrow.Provider>
            </div>
          </div>

          <Sheet open={side !== 'conversation'} onOpenChange={(o) => !o && setSide('conversation')}>
            <SheetContent side="right" className="flex w-[min(720px,90vw)] flex-col gap-0 p-0 sm:max-w-[min(720px,90vw)]">
              <SheetHeader className="border-b px-5 py-3">
                <SheetTitle className="text-page">{DOCS.find((d) => d.id === side)?.name}</SheetTitle>
              </SheetHeader>
              <PlanFocus.Provider value={side === 'plan' ? planFocus : null}>
                <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">{side === 'changes' ? <ChangesTool cwd={cwd} /> : side !== 'conversation' ? contentOf(side) : null}</div>
              </PlanFocus.Provider>
            </SheetContent>
          </Sheet>
          {docsSlot &&
            createPortal(
              DOCS.filter((d) => d.id !== 'conversation').map((d) => {
                const Icon = DOC_ICON[d.id as Doc]
                return (
                  <Button key={d.id} size="sm" variant="outline" className="h-7 px-2 text-note" onClick={() => setSide(d.id)}>
                    <Icon className="size-3.5" />
                    {d.name}
                  </Button>
                )
              }),
              docsSlot,
            )}
          {aside.map((x) => (
            <ToolPortal key={x.id} id={x.id}>
              {contentOf(x.id)}
            </ToolPortal>
          ))}
        </ComposerStatus.Provider>
          {ask && (
            <Dialog open={askOpen} onOpenChange={setAskOpen}>
              <DialogContent className="flex max-h-[85vh] flex-col gap-4 overflow-y-auto rounded-none p-6 sm:max-w-[680px]">
                <DialogTitle className="flex items-center gap-2 text-page font-medium">
                  <StateIcon state="waitingOnYou" size={12} />
                  {t('ticketStory.v3.asking')}
                </DialogTitle>
                <QuestionCard key={ask.qid} ask={ask} folderId={folder} bare onSent={() => setAskOpen(false)} />
              </DialogContent>
            </Dialog>
          )}
       </ReopenAsk.Provider>
      </AskShownElsewhere.Provider>
    </AgentsElsewhere.Provider>
  )
}

/**
 * The work of the step at hand, as it's made (Theo, 2026-10-20: « voir en direct les changements des
 * fichiers »): the plan's tasks as they're written; the files created, changed, deleted, one after the
 * other; the test's steps.
 */
function LiveWork({ step, plan, cwd, working, asking = false, demo, demoStep, demoTotal = 0, onAllDemo = () => {}, trail, since }: { step: string; plan: string; cwd: string; working: boolean; /** a question waits: the plan is its context, no « when it's ready » */ asking?: boolean; demo: React.ReactNode; /** the test's step at hand, shown alone */ demoStep?: DemoStep; demoTotal?: number; onAllDemo?: () => void; trail: TrailEvent[]; since: number }): React.JSX.Element | null {
  const tasks = plan ? parsePlan(plan).tasks : []
  if (step === 'plan')
    return (
      <section className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto">
        <span className="text-note text-muted-foreground">{asking ? t('ticketStory.v2.live.planReady') : t('ticketStory.v2.live.plan')}</span>
        {!asking && <p className="text-ui text-muted-foreground">{t('ticketStory.v2.live.planNext')}</p>}
        {tasks.length === 0 ? (
          <p className="text-ui text-muted-foreground">{t('ticketStory.v2.live.planEmpty')}</p>
        ) : (
          <ol className={cn('flex flex-col', cardClass)}>
            {tasks.map((x) => (
              <li key={x.n} className="anim-arrive flex items-start gap-3 border-b border-border/60 px-4 py-2.5 text-ui last:border-b-0">
                <span className="w-5 pt-px font-mono text-note text-muted-foreground">{x.n}</span>
                <span className="min-w-0 flex-1 text-foreground">
                  <Inline text={x.title} />
                </span>
              </li>
            ))}
          </ol>
        )}
      </section>
    )
  if (step === 'implement' || step === 'review')
    return (
      <section className="flex min-h-0 flex-1 flex-col gap-2">
        {/* The task at hand, its steps as the plan ticks them (Theo, 2026-10-20: « la preview des sous-tâches
            faites pour la tâche en cours »): where I am in it, above what I'm touching. */}
        {/* The code and the terminal, the same size (Theo, 2026-10-20): one under the other in a narrow
            column, side by side and as tall in a wide one. The code window only while I work or once code was
            written: an empty one says nothing. */}
        <div className="@container flex min-h-0 flex-1 flex-col gap-2">
          <span className="text-note text-muted-foreground">{t('ticketStory.v2.live.files')}</span>
          <div className="grid min-h-0 flex-1 auto-rows-fr gap-4 *:min-w-0 @[1000px]:auto-cols-fr @[1000px]:grid-flow-col">
            {(working || trail.some((e) => e.kind === 'edit')) && (
              <div className="flex min-h-[260px] flex-col">
                <LiveEdits events={trail} since={since} cwd={cwd} working={working} />
              </div>
            )}
            <LiveTerminal events={trail} since={since} fill />
          </div>
        </div>
      </section>
    )
  if (step === 'demo')
    return (
      <section className="flex min-h-0 flex-1 flex-col gap-2">
        <span className="text-note text-muted-foreground">{t('ticketStory.v2.live.demo')}</span>
        {demoStep ? <DemoStepView step={demoStep} total={demoTotal} onAll={onAllDemo} /> : <div className={cn('flex min-h-0 flex-1 flex-col overflow-hidden', cardClass)}>{demo}</div>}
      </section>
    )
  return null
}

/** A subagent at work, in one line that moves: who, what it does right now, for how long. */
function AgentNow({ card, chatKey, project, cwd, onAction }: { card: SubagentCard; chatKey: string; project: string; cwd: string; /** each new action, for Jarvis's waves */ onAction?: (id: string, kind: Category | '') => void }): React.JSX.Element {
  const now = useAgentNow(chatKey, project, cwd, card.callId, true)
  const doing = now.text
  useEffect(() => {
    if (now.id) onAction?.(now.id, now.kind)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now.id])
  const started = Date.parse(card.startedAt)
  return (
    <div className="-mt-3 flex min-w-0 items-center gap-2 text-ui text-muted-foreground">
      <StateIcon state="active" size={11} />
      <span className="shrink-0 text-foreground/85">{card.description || card.name}</span>
      {doing && <span className="min-w-0 truncate font-mono text-note">· {doing}</span>}
      {Number.isFinite(started) && <RelativeTime date={card.startedAt} className="ml-auto" />}
    </div>
  )
}

type DemoStep = Awaited<ReturnType<Window['atelier']['demo']>>['attempts'][number]['steps'][number]
type Landing = {
  id: string
  label: string
  detail?: string
  state: StateName
  doc?: Doc
  url?: string
  cards?: SubagentCard[]
  step?: DemoStep
  /** a task's steps, as the plan ticks them: small marks on the way up to it */
  marks?: { label: string; done: boolean }[]
}

/** A step's name on the line: its own (« Rouge », « Commité »), else its first words. */
const markLabel = (x: { label: string; text: string }): string => {
  if (x.label) return x.label
  const plain = x.text.split('\n')[0].replace(/[`*_]/g, '').trim()
  return plain.length > 16 ? `${plain.slice(0, 15).trimEnd()}…` : plain
}

/** The steps of a ticket's latest test, read again while it may move (the Démo panel reads them the same way). */
function useDemoSteps(ticket: string, on: boolean): DemoStep[] {
  const [steps, setSteps] = useState<DemoStep[]>([])
  useEffect(() => {
    if (!on || !ticket) return
    let alive = true
    const read = (): void => void window.atelier.demo(ticket).then((d) => alive && setSteps(d.attempts[0]?.steps ?? []))
    read()
    const timer = setInterval(read, 1500)
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [ticket, on])
  return steps
}

/**
 * The step of the test at hand, alone (Theo: « pas besoin d'afficher tout d'un coup »): what to do, what one
 * must see, what was seen, its screenshot. The whole test is in the Démo panel.
 */
function DemoStepView({ step, total, onAll }: { step: DemoStep; total: number; onAll: () => void }): React.JSX.Element {
  return (
    <div className={cn('flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-5', cardClass)}>
      <div className="flex items-center gap-2 text-note text-muted-foreground">
        <span className={cn('size-[7px]', step.status === 'ok' ? 'bg-etat-succes' : step.status === 'failed' ? 'bg-etat-danger' : step.status === 'blocked' ? 'bg-etat-attention' : 'animate-pulse bg-etat-actif')} />
        {t('demo.toTest.stepOf', { n: step.n, total })}
        <span className="flex-1" />
        <Button size="sm" variant="ghost" className="h-6 px-2 text-note" onClick={onAll}>
          {t('ticketStory.v3.wholeTest')}
        </Button>
      </div>
      <div className="flex flex-col gap-1">
        <span className="text-note text-muted-foreground">{t('demo.toTest.do')}</span>
        <p className="text-lecture text-foreground">{step.action}</p>
      </div>
      <div className="flex flex-col gap-1 border-l-2 border-foreground/15 pl-3">
        <span className="text-note text-muted-foreground">{t('demo.toTest.see')}</span>
        <p className="text-lecture text-foreground">{step.expected}</p>
      </div>
      {step.note && (
        <div className="flex flex-col gap-1">
          <span className="text-note text-muted-foreground">{t('demo.seen')}</span>
          <p className={cn('text-lecture', step.status === 'failed' && 'text-etat-danger-texte')}>{step.note}</p>
        </div>
      )}
      {step.screenshot && <img src={`atelier://demo/${step.id}?v=${encodeURIComponent(step.ended_at ?? '')}`} alt={t('demo.screenshotAlt', { n: step.n })} className="max-h-[420px] w-auto self-start border object-contain" />}
    </div>
  )
}

/** Between two landings, as in the mock-up (Theo: « plus espacé, ça donne l'impression d'un plus grand chemin »). */
// The documents' marks, on their buttons over the work.
const DOC_ICON: Record<Doc, typeof FileText> = { ticket: FileText, plan: ListTodo, changes: GitCompare, demo: CirclePlay }

const GAP = 460
/** The conversation's block, then the line close by it (Theo: « colle la ligne pas trop loin du bloc de chat »): room for the landings' names between. */
const lineXOf = (chatWidth: number): number => 16 + chatWidth + 112

/**
 * The conversation's width with the screen (Theo, 2026-10-20: « augmente la taille du chat en fonction de
 * l'écran », then « le chat aussi fin n'aide pas à lire »): a third of it, 480 px to 680.
 */
function useChatWidth(): number {
  const of = (): number => Math.round(Math.min(680, Math.max(480, window.innerWidth * 0.33)))
  const [w, setW] = useState(of)
  useEffect(() => {
    const on = (): void => setW(of())
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [])
  return w
}

/**
 * Each landing's reads and writes, for its notches: a subagent's go to the landing that started it, the
 * session's own to the landing at work at that time (the last whose first subagent had started).
 */
function stepsByLanding(landings: Landing[], trail: TrailEvent[], cwd: string): Record<string, TrailStep[]> {
  const byCall = new Map<string, string>()
  const starts: { id: string; at: number }[] = []
  for (const x of landings) {
    for (const c of x.cards ?? []) byCall.set(c.callId, x.id)
    const first = Math.min(...(x.cards ?? []).map((c) => Date.parse(c.startedAt)).filter((n) => !Number.isNaN(n)))
    if (Number.isFinite(first)) starts.push({ id: x.id, at: first })
  }
  const out: Record<string, TrailStep[]> = {}
  for (const e of trail) {
    if (e.kind === 'command') continue
    const id = byCall.get(e.call) ?? starts.filter((x) => x.at <= e.at).at(-1)?.id ?? landings[0]?.id
    if (!id) continue
    // One notch per file and landing (Theo, 2026-10-20: « c'est quoi ces barres vertes ? »): a file written
    // ten times is one file written; written once, its reads don't count any more.
    const list = (out[id] ??= [])
    const file = relativeTo(cwd, e.file)
    const was = list.find((x) => x.file === file)
    if (!was) list.push({ kind: e.kind, file })
    else if (e.kind === 'edit') was.kind = 'edit'
  }
  return out
}

/**
 * The climb, drawn as in the mock-up (Theo, 2026-10-20: « une ligne droite qui part du bas de l'écran et qui
 * monte rejoindre des paliers », then « la différence de lisibilité est folle avec la maquette »): one
 * landing per step, a level across the page, a small square on the line, its name on the left;
 * on the way up, a notch per file a subagent read (blue) or wrote (green, longer), fading in; the way done,
 * white and glowing, light running up it; above, dotted, the way left; me at its end, a bright cell with a
 * slow pulse while I work, gliding on, creeping between two things I do. The view rides up with me. A
 * landing's name, once reached, opens its document.
 */
function Climb({ landings, working, steps: stepsOf, lineX: lineAt, onOpen }: { landings: Landing[]; working: boolean; steps: Record<string, TrailStep[]>; lineX: number; onOpen: (x: Landing) => void }): React.JSX.Element {
  const n = landings.length
  const y = (k: number): number => (k < 0 ? 0 : (k + 1) * GAP)
  const notches = landings.flatMap((x, k) => {
    const steps = (stepsOf[x.id] ?? []).map((s, j) => ({ ...s, key: `${x.id}:${j}` }))
    const step = steps.length ? Math.min(9, (GAP - 34) / steps.length) : 0
    return steps.map((s, j) => ({ ...s, at: y(k - 1) + 14 + j * step }))
  })
  const open = landings.findIndex((x) => x.state !== 'done')
  const cur = open < 0 ? n - 1 : open > 0 && landings[open].state === 'pending' ? open - 1 : open
  // The line stands on the landing the page names (Theo, 2026-10-20: « il faut la tâche 1 mais reste sur le
  // plan ? »): on it as soon as it's begun, its reads and writes the way up below; while the next one waits,
  // on the last one done.
  // A task's steps between it and the one before, evenly; in a task begun, the line stands on the step at hand.
  const markAt = (k: number, j: number, count: number): number => y(k - 1) + ((j + 1) * GAP) / (count + 1)
  const marks = landings[cur]?.marks ?? []
  const atMark = landings[cur] && landings[cur].state !== 'done' && landings[cur].state !== 'pending' ? marks.findIndex((m) => !m.done) : -1
  const head = cur === 0 && landings[0].state === 'pending' ? y(-1) : atMark >= 0 ? markAt(cur, atMark, marks.length) : y(cur)
  const target = useRef({ landings, notches, head, working, cur, lineAt, atMark })
  target.current = { landings, notches, head, working, cur, lineAt, atMark }
  const canvas = useRef<HTMLCanvasElement>(null)
  const hits = useRef<{ k: number; x0: number; x1: number; y0: number; y1: number }[]>([])

  useEffect(() => {
    const el = canvas.current
    const g = el?.getContext('2d')
    if (!el || !g) return
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const css = getComputedStyle(el)
    const v = (name: string): string => css.getPropertyValue(name).trim()
    const ink = v('--foreground') || '#ececef'
    const ok = v('--etat-succes') || '#4fbf74'
    const read = v('--etat-actif') || '#4f8ff7'
    const watch = v('--etat-attention') || '#d9a54a'
    const mono = `500 11px ${v('--font-mono') || 'ui-monospace, monospace'}`
    const small = `400 10px ${v('--font-mono') || 'ui-monospace, monospace'}`
    const seen = new Map<string, number>()
    let frame = 0
    let before = performance.now()
    let shown = 0
    let offset = 0
    const draw = (now: number): void => {
      const dt = Math.min(0.1, Math.max(0, (now - before) / 1000))
      before = now
      const t = target.current
      const w = el.clientWidth
      const h = el.clientHeight
      const ratio = window.devicePixelRatio || 1
      if (el.width !== Math.round(w * ratio) || el.height !== Math.round(h * ratio)) {
        el.width = Math.round(w * ratio)
        el.height = Math.round(h * ratio)
      }
      g.setTransform(ratio, 0, 0, ratio, 0, 0)
      g.clearRect(0, 0, w, h)
      // Where I am: gliding to it, the view following.
      shown += (t.head - shown) * (still ? 1 : 1 - Math.exp(-dt * 2.2))
      // The line's end stays put, two thirds down; the world comes down to it — the landings, the notches,
      // the terrain behind (Theo: « c'est le jalon qui vient à elle, mais ça donne le sentiment que c'est la ligne qui bouge »).
      offset = shown - h * 0.38
      shadeScroll.y = -offset
      const lineX = t.lineAt + 0.5
      const SY = (wy: number): number => h - wy + offset
      const nl = t.landings.length
      // Landings: a level across, a small square on the line, the name on the left.
      g.font = mono
      g.textBaseline = 'middle'
      g.textAlign = 'right'
      const boxes: typeof hits.current = []
      // Near the bottom, a landing passed fades from the line (its trace at the bottom right went: « pas indispensable »).
      const floor = h - 56
      t.landings.forEach((x, k) => {
        const ly = SY((k + 1) * GAP)
        if (ly < -40 || ly > h + 40) return
        const leaving = Math.max(0, Math.min(1, (floor - ly) / 90))
        if (leaving <= 0) return
        const reached = x.state === 'done' || x.state === 'error'
        const here = k === t.cur
        const tone = x.state === 'error' || x.state === 'waitingOnYou' ? watch : ok
        // No level across the page any more (Theo, 2026-10-20: « enlève la barre horizontale, ça n'apporte rien »):
        // a landing is its square and its name.
        // Its steps on the way up to it: a small square each, green once ticked; the one at hand named.
        const count = x.marks?.length ?? 0
        x.marks?.forEach((m, j) => {
          const my = SY(y(k - 1) + ((j + 1) * GAP) / (count + 1))
          if (my < -20 || my > h + 20) return
          const fade = Math.max(0, Math.min(1, (floor - my) / 90))
          if (fade <= 0) return
          const active = here && j === t.atMark
          const rr = active ? 3 : 2.5
          g.fillStyle = getComputedStyle(document.body).backgroundColor || '#000'
          g.fillRect(lineX - rr, my - rr, rr * 2, rr * 2)
          g.globalAlpha = (m.done ? 1 : active ? 0.9 : 0.4) * fade
          if (m.done) {
            g.fillStyle = ok
            g.fillRect(lineX - rr, my - rr, rr * 2, rr * 2)
          } else {
            g.strokeStyle = ink
            g.strokeRect(lineX - rr + 0.5, my - rr + 0.5, rr * 2 - 1, rr * 2 - 1)
          }
          // Named, the step at hand only: there's little room between the conversation and the line.
          if (active) {
            g.font = small
            g.globalAlpha = 0.9 * fade
            g.fillStyle = ink
            g.fillText(m.label, lineX - 12, my)
            g.font = mono
            boxes.push({ k, x0: lineX - 16 - g.measureText(m.label).width, x1: lineX + 6, y0: my - 8, y1: my + 8 })
          }
          g.globalAlpha = 1
        })
        const r = here ? 4.5 : 3.5
        g.fillStyle = getComputedStyle(document.body).backgroundColor || '#000'
        g.fillRect(lineX - r, ly - r, r * 2, r * 2)
        g.globalAlpha = (reached || here ? 0.9 : 0.35) * leaving
        g.strokeStyle = here && !reached && x.state === 'waitingOnYou' ? watch : ink
        g.strokeRect(lineX - r + 0.5, ly - r + 0.5, r * 2 - 1, r * 2 - 1)
        g.globalAlpha = leaving
        if (reached) {
          g.fillStyle = tone
          g.fillRect(lineX - r + 2, ly - r + 2, r * 2 - 4, r * 2 - 4)
        }
        g.globalAlpha = (reached || here ? 0.85 : 0.5) * leaving
        g.fillStyle = ink
        g.fillText(x.label.toLowerCase(), lineX - 18, ly)
        g.globalAlpha = 1
        const tw = g.measureText(x.label).width
        boxes.push({ k, x0: lineX - 22 - tw, x1: lineX - 10, y0: ly - 12, y1: ly + 12 })
      })
      hits.current = boxes
      // The way left: dotted, up to the last landing.
      g.strokeStyle = ink
      g.globalAlpha = 0.25
      g.lineWidth = 1.5
      g.setLineDash([2, 6])
      g.beginPath()
      g.moveTo(lineX, SY(shown))
      g.lineTo(lineX, SY(nl * GAP))
      g.stroke()
      g.setLineDash([])
      // The way done: white, glowing, light running up it.
      g.globalAlpha = 0.85
      g.shadowColor = ink
      g.shadowBlur = 8
      g.lineWidth = 1.25
      g.beginPath()
      g.moveTo(lineX, h + 10)
      g.lineTo(lineX, SY(shown))
      g.stroke()
      g.shadowBlur = 0
      if (!still) {
        g.globalAlpha = 1
        g.setLineDash([2, 80])
        g.lineDashOffset = (now / 1000) * 80
        g.lineWidth = 2
        g.strokeStyle = '#fff'
        g.beginPath()
        g.moveTo(lineX, h + 10)
        g.lineTo(lineX, SY(shown))
        g.stroke()
        g.setLineDash([])
        g.lineDashOffset = 0
      }
      // The notches: what was read, what was written, on the way.
      g.lineWidth = 1
      for (const s of t.notches) {
        if (s.at > shown + 2) continue
        const ny = SY(s.at)
        if (ny < -10 || ny > h + 10) continue
        if (!seen.has(s.key)) seen.set(s.key, now)
        const L = s.kind === 'edit' ? 5 : 2.5
        g.globalAlpha = Math.min(1, (now - (seen.get(s.key) ?? now)) / 600) * (s.kind === 'edit' ? 0.6 : 0.45)
        g.strokeStyle = s.kind === 'edit' ? ok : read
        g.beginPath()
        g.moveTo(lineX - L, ny)
        g.lineTo(lineX + L, ny)
        g.stroke()
      }
      g.globalAlpha = 1
      // Me, at the end of the way: a bright cell, a slow pulse, while I work.
      if (t.working) {
        const hy = SY(shown)
        const pulse = still ? 0 : ((now / 1000) * 0.7) % 1
        const R = 5 + pulse * 18
        g.globalAlpha = 0.35 * (1 - pulse)
        g.strokeStyle = ink
        g.lineWidth = 0.75
        g.strokeRect(lineX - R, hy - R, R * 2, R * 2)
        g.globalAlpha = 1
        g.shadowColor = '#fff'
        g.shadowBlur = 14
        g.fillStyle = '#fff'
        g.fillRect(lineX - 3, hy - 3, 6, 6)
        g.shadowBlur = 0
      }
      frame = requestAnimationFrame(draw)
    }
    frame = requestAnimationFrame(draw)
    return () => {
      cancelAnimationFrame(frame)
      shadeScroll.y = 0
    }
  }, [])

  const hit = (e: React.MouseEvent<HTMLCanvasElement>): Landing | null => {
    const b = e.currentTarget.getBoundingClientRect()
    const mx = e.clientX - b.left
    const my = e.clientY - b.top
    const box = hits.current.find((x) => mx >= x.x0 && mx <= x.x1 && my >= x.y0 && my <= x.y1)
    const x = box ? landings[box.k] : null
    return x && x.state !== 'pending' && (x.doc || x.url) ? x : null
  }
  return (
    <canvas
      ref={canvas}
      aria-label={landings.map((x) => x.label).join(', ')}
      className="absolute inset-0 size-full"
      onMouseMove={(e) => (e.currentTarget.style.cursor = hit(e) ? 'pointer' : '')}
      onClick={(e) => {
        const x = hit(e)
        if (x) onOpen(x)
      }}
    />
  )
}
