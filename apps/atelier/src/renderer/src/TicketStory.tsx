import { useEffect, useRef, useState } from 'react'
import { cn } from 'cn'
import type { Ask } from '../../shared/entities'
import type { Chapter, SubagentCard } from '../../shared/readable'
import { parsePlan } from '../../shared/planTasks'
import { t } from '../../shared/i18n'
import { StateIcon, type StateName } from '@/components/design/state'
import { ArrowLeftRight, ChevronRight, Columns2, FileText, GitPullRequest, ListTodo, MessagesSquare, Square, X } from '@/components/design/icons'
import { Button } from '@/components/ui/button'
import { glassClass } from '@/components/ui/card'
import ChatThread, { AgentsElsewhere, SubagentWork } from './ChatThread'
import { FileReader } from './ProjectFiles'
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
export default function TicketStory({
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
  life: { state: string; note: string } | null
  plan: string
  /** a release took it to production */
  shipped: boolean
  /** its PR is merged, not yet in production */
  merged: boolean
  /** what its session left for the release */
  releaseNote: string
  /** where its demo stands: the Démo phase is green only once it passed */
  demoState: TicketDemoState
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
function Helpers({ cards, work, focus, now }: { cards: SubagentCard[]; work: Work; focus: string | null; now: number }): React.JSX.Element {
  const running = cards.filter((c) => c.endedAt === null)
  const done = cards.filter((c) => c.endedAt !== null)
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
