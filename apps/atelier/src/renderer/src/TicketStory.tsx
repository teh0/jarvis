import { useState } from 'react'
import { createPortal } from 'react-dom'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from 'cn'
import type { Ask } from '../../shared/entities'
import type { Chapter } from '../../shared/readable'
import { parsePlan } from '../../shared/planTasks'
import { t } from '../../shared/i18n'
import { StateIcon, type StateName } from '@/components/design/state'
import { useFrameShade } from './Shade'
import { ChevronRight, GitPullRequest } from '@/components/design/icons'
import { Button } from '@/components/ui/button'
import ChatThread, { ComposerStatus, SessionCut } from './ChatThread'
import { PlanFocus } from './PlanView'
import { ToolPortal, useStageBlocks, useToolChanges, useTools, useToolViews } from './Tools'
import { Inline } from './AskView'
import { phasesOf } from './TicketStage'
import { RelativeTime } from '@/components/design/misc'
import type { TicketDemoState } from '../../shared/demo'

type Tool = { id: string; name: string; Icon: React.ComponentType<{ className?: string }>; device?: boolean }

export type StoryProps = {
  chatKey: string
  project: string
  cwd: string
  folder: string
  ask: Ask | null
  chapters: Chapter[]
  /** what its session last declared, and when */
  life: { state: string; note: string; at?: string | null } | null
  plan: string
  /** a release took it to production */
  shipped: boolean
  /** its PR is merged, not yet in production */
  merged: boolean
  /** what its session left for the release */
  releaseNote: string
  /** where its demo stands: the Démo step is green only once it passed */
  demoState: TicketDemoState
  /** at work by what it last said, but its session doesn't run: cut off (Jarvis restarted) */
  interrupted?: boolean
  /** never launched: no session of its own, nothing to wait for before showing it */
  untouched?: boolean
  /** the PR can be opened (demo passed, ticket ready): opens its preview; null otherwise */
  ship: (() => void) | null
  /** its PR, once opened and not merged yet */
  pr: { number: number; url: string } | null
  /** its documents and tools, blocks of the tool area */
  tools: Tool[]
  /** what a block holds */
  contentOf: (id: string) => React.ReactNode
  /** a web link from the conversation: in Jarvis's browser */
  onOpenInside: (url: string) => void
  /** the session's conversation, opening which resumes it; null without one: it's read from its transcript */
  conversation: React.ReactNode
  /** its place in the ticket's bar, for its progress */
  progressSlot: HTMLElement | null
}

const DEMO_PHASE: Record<TicketDemoState, StateName> = {
  none: 'waitingOnYou',
  toTest: 'waitingOnYou',
  running: 'active',
  passed: 'done',
  failed: 'error',
  blocked: 'waitingOnYou',
}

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

/**
 * The ticket's page (Theo, 2026-10-21: « la repenser pour qu'elle soit plus simple »): the conversation as a
 * discussion's, where it stands in one line over it, and on the right the blocks its step needs.
 */
export default function TicketPage({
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
  untouched = false,
  ship,
  pr,
  tools: views,
  contentOf,
  onOpenInside,
  conversation,
  progressSlot,
}: StoryProps): React.JSX.Element {
  // A ticket as a discussion (Theo, 2026-10-21: « la timeline apporte une complexité inutile »): the
  // conversation the whole width, where it stands in one line, its documents and tools as blocks of the
  // tool area — the ones its step needs open by themselves.
  const area = useTools()
  useToolViews('ticket', views)
  useToolChanges(cwd ? { cwd } : null)

  const phases = phasesOf(chapters)
  const tasks = plan ? parsePlan(plan).tasks : []
  const current = phases.find((p) => p.state === 'active') ?? [...phases].reverse().find((p) => p.state !== 'pending') ?? null
  const toTest = life?.state === 'to_test'
  // « ready »: tested and accepted, the PR to open — its step is the PR's.
  const stage: Stage = shipped || merged || pr || life?.state === 'ready' ? 'pr' : toTest ? 'demo' : (current?.step ?? 'ticket')
  // The blocks a step needs, open by themselves when it begins (Theo, 2026-10-21: « l'affichage de quelques
  // blocs par défaut »); closed or added after, your choice holds until the next step.
  // Its step's blocks (Tools' useStageBlocks), once the ticket is read — before, it would say « framing » a moment
  // and its blocks would open, then change at once (Theo, 2026-10-21: « l'onglet de droite s'update très brut »).
  // The test needs room: its steps and the one at hand side by side.
  // Never launched, it has only itself to show: its block opens, to read it before « Lancer » (Theo, 2026-10-22: « on
  // ne peut pas consulter le ticket »).
  const read = life !== null || chapters.length > 0 || untouched
  useStageBlocks(
    read ? stage : null,
    BLOCKS_OF[stage].filter((id) => (id === 'changes' ? !!cwd : views.some((v) => v.id === id))),
    stage === 'demo' ? Math.round(Math.min(760, window.innerWidth * 0.45)) : undefined,
  )

  // Where it stands, in one line: the step, then the task at hand or how the test went.
  const [planFocus, setPlanFocus] = useState<{ n: number; at: number } | null>(null)
  const detail =
    stage === 'pr'
      ? shipped
        ? t('ticketStory.v2.inProd')
        : merged
          ? t('ticketStory.v2.merged')
          : pr
            ? `#${pr.number}`
            : ''
      : stage === 'demo'
        ? t(`ticketStory.outcome.demo_${demoState}`)
        : ''

  // Only what waits on you, with its gesture: a cut session, the PR to open, the test to look at.
  // A cut session isn't one of them: the conversation says it, and its box resumes it (SessionCut).
  const box: { title: string; note?: string; actions: React.ReactNode } | null = interrupted
    ? null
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
          : toTest
            ? {
                title: t(demoState === 'failed' ? 'ticketStory.v2.box.demoFailed' : demoState === 'blocked' ? 'ticketStory.v2.box.demoBlocked' : 'ticketStory.v2.box.toPlay'),
                actions: (
                  <Button size="sm" variant="outline" className="h-7" onClick={() => area.reveal('demo')}>
                    {t('ticketStory.v2.see')}
                  </Button>
                ),
              }
            : null

  const working = life?.state === 'working' && !interrupted
  const mood: StateName = interrupted ? 'stopped' : ask || box || life?.state === 'waiting' ? 'waitingOnYou' : working ? 'active' : 'done'
  // Cut, the terrain dims and stills: nothing lives until it's picked up again.
  useFrameShade({ activity: 0, busy: working, waiting: mood === 'waitingOnYou', ...(interrupted ? { strength: 0.35 } : {}) })
  // What I say right now, in my own words, over the box where you write.
  // Cut, the box over it says so: not twice.
  const saying = interrupted ? '' : life?.note || ''

  return (
    <SessionCut.Provider value={interrupted ? { resume: () => void window.atelier.chat.send(chatKey, t('ticketStory.v2.resumeMessage')) } : null}>
    <ComposerStatus.Provider
      value={
        // What waits on you, right over the box where you answer (Theo, 2026-10-21: « plus proche du chat »).
        box ? (
          <div className="flex flex-col gap-2 border border-etat-attention/40 bg-[color-mix(in_oklab,var(--etat-attention)_8%,var(--background))] px-3.5 py-2.5 text-foreground">
            <div className="flex items-center gap-2">
              <StateIcon state="waitingOnYou" size={12} />
              <span className="text-ui font-medium">{box.title}</span>
              <span className="flex-1" />
              {box.actions}
            </div>
            {box.note && <BoxNote text={box.note} />}
          </div>
        ) : saying ? (
          <span className="flex items-start gap-2">
            <StateIcon state={mood === 'waitingOnYou' ? 'waitingOnYou' : working ? 'active' : 'done'} size={10} className="mt-[5px] shrink-0" />
            <span className="min-w-0 text-foreground/85">
              <Inline text={saying} />
            </span>
          </span>
        ) : null
      }
    >
      {/* Once the ticket is read: before, it would say « framing » for a moment. */}
      {read && progressSlot && createPortal(
        // In the ticket's bar, beside « Ouvrir » (TicketCapture leaves it a place).
        <TicketProgress
            stage={stage}
            phases={phases.map((p) => ({ step: p.step, state: p.step === 'demo' && p.state !== 'pending' ? DEMO_PHASE[demoState] : p.state }))}
            tasks={tasks}
            detail={detail}
            at={life?.at ?? null}
            prState={shipped || merged || pr ? 'done' : ship ? 'waitingOnYou' : 'pending'}
            onTask={(n) => {
              setPlanFocus({ n, at: Date.now() })
              area.reveal('plan')
            }}
            onDoc={(id) => area.reveal(id)}
          />
        ,
        progressSlot,
      )}
      <div className="relative z-10 flex min-h-0 flex-1 flex-col">
        {/* The conversation, as a discussion's: what I say, what I change and run, my questions. */}
        <div className="relative min-h-0 flex-1">
          {conversation ?? <ChatThread chatKey={chatKey} project={project} cwd={cwd} folder={folder} ask={ask} onOpenInside={onOpenInside} scene />}
        </div>
      </div>
      {views.map((x) => (
        <ToolPortal key={x.id} id={x.id}>
          {x.id === 'plan' ? <PlanFocus.Provider value={planFocus}>{contentOf(x.id)}</PlanFocus.Provider> : contentOf(x.id)}
        </ToolPortal>
      ))}
    </ComposerStatus.Provider>
    </SessionCut.Provider>
  )
}

type Stage = 'ticket' | 'plan' | 'implement' | 'review' | 'demo' | 'pr'

/**
 * Where the ticket stands (Theo, 2026-10-21: « un petit panneau flottant, réduit par défaut ; agrandi, le
 * détail plus global »): small, the step and the task at hand over a bar; open, every step with its state,
 * the plan's tasks under the code — one clicked opens the plan on it —, how the test went.
 */
function TicketProgress({
  stage,
  phases,
  tasks,
  detail,
  at,
  prState,
  onTask,
  onDoc,
}: {
  stage: Stage
  phases: { step: string; state: StateName }[]
  tasks: ReturnType<typeof parsePlan>['tasks']
  detail: string
  at: string | null
  prState: StateName
  onTask: (n: number) => void
  onDoc: (id: string) => void
}): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const done = tasks.filter((x) => x.state === 'done').length
  const firstOpen = tasks.findIndex((x) => x.state !== 'done')
  const coding = stage === 'implement' || stage === 'review'
  // The whole way, in order: framing, then each step, then the PR.
  const begun = phases.some((p) => p.state !== 'pending')
  const steps: { id: Stage; state: StateName }[] = [
    { id: 'ticket', state: begun ? 'done' : 'active' },
    ...phases.map((p) => ({ id: p.step as Stage, state: p.state })),
    { id: 'pr', state: prState },
  ]
  const reached = steps.filter((x) => x.state === 'done').length
  const small = coding && tasks.length ? t('ticketStory.v4.task', { n: Math.min(tasks.length, (firstOpen < 0 ? tasks.length : firstOpen + 1)), total: tasks.length }) : detail
  // In the ticket's bar, one line (Theo, 2026-10-21: « le bloc de progression obstrue l'affichage »): the step, where in
  // it, a cell a step; a click opens the whole way under it, closed like a menu.
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          title={t('ticketStory.v4.progress')}
          className="flex h-7 max-w-[320px] min-w-0 items-center gap-2 border border-foreground/12 px-2.5 text-ui hover:border-foreground/30 data-[state=open]:border-foreground/30 data-[state=open]:bg-accent/50"
        >
          <span className="shrink-0 font-medium text-[var(--texte-fort)]">{t(`ticketStory.v4.stage.${stage}`)}</span>
          {small && <span className="min-w-0 truncate text-muted-foreground">· {small}</span>}
          <span className="flex shrink-0 gap-[2px]">
            {steps.map((x) => (
              <span key={x.id} className={cn('h-1.5 w-2.5', x.state === 'done' ? 'bg-etat-succes/80' : x.state === 'active' ? 'bg-etat-actif' : x.state === 'waitingOnYou' ? 'bg-etat-attention' : x.state === 'error' ? 'bg-etat-danger' : 'bg-foreground/15')} />
            ))}
          </span>
          <ChevronRight className={cn('size-3.5 shrink-0 text-muted-foreground transition-transform', open ? '-rotate-90' : 'rotate-90')} />
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" sideOffset={6} onOpenAutoFocus={(e) => e.preventDefault()} className="w-auto rounded-none border-0 bg-transparent p-0 shadow-none">
    <div className="flex max-h-[min(560px,70vh)] w-[360px] flex-col border border-foreground/12 bg-[var(--surface-panneau)] shadow-[0_10px_40px_rgba(0,0,0,0.35)]">
      <button type="button" onClick={() => setOpen(false)} className="flex h-10 shrink-0 items-center gap-2 border-b px-3 text-ui outline-none hover:bg-accent/50">
        <span className="font-medium">{t('ticketStory.v4.progress')}</span>
        <span className="font-mono text-note text-muted-foreground tabular-nums">
          {reached}/{steps.length}
        </span>
        <span className="flex-1" />
        {at && <RelativeTime date={at} className="text-note text-muted-foreground" />}
        <ChevronRight className="size-3.5 rotate-90 text-muted-foreground" />
      </button>
      <ol className="min-h-0 flex-1 overflow-y-auto py-1.5">
        {steps.map((x) => (
          <li key={x.id}>
            <button
              type="button"
              disabled={!DOC_OF[x.id]}
              onClick={() => DOC_OF[x.id] && onDoc(DOC_OF[x.id] as string)}
              className="flex w-full items-center gap-2.5 px-3 py-1.5 text-left text-ui enabled:hover:bg-accent/50"
            >
              <StateIcon state={x.state} size={10} />
              <span className={cn(x.state === 'pending' ? 'text-muted-foreground' : 'text-foreground', x.id === stage && 'font-medium')}>{t(`ticketStory.v4.stage.${x.id}`)}</span>
              {x.id === 'implement' && tasks.length > 0 && (
                <span className="font-mono text-note text-muted-foreground tabular-nums">
                  {done}/{tasks.length}
                </span>
              )}
              {x.id === stage && detail && <span className="min-w-0 truncate text-note text-muted-foreground">{detail}</span>}
            </button>
            {/* The plan's tasks, under the code, while it's being written. */}
            {x.id === 'implement' && coding && tasks.length > 0 && (
              <ol className="pb-1">
                {tasks.map((task, k) => (
                  <li key={task.n}>
                    <button type="button" onClick={() => onTask(task.n)} className="flex w-full items-baseline gap-2 py-1 pr-3 pl-8 text-left text-note hover:bg-accent/50">
                      <StateIcon state={task.state === 'done' ? 'done' : k === firstOpen ? 'active' : 'pending'} size={8} className="translate-y-[1px]" />
                      <span className="shrink-0 font-mono text-muted-foreground tabular-nums">{task.n}.</span>
                      <span className={cn('min-w-0 truncate', task.state === 'done' ? 'text-muted-foreground' : k === firstOpen ? 'text-foreground' : 'text-foreground/70')}>
                        <Inline text={task.title} />
                      </span>
                    </button>
                  </li>
                ))}
              </ol>
            )}
          </li>
        ))}
      </ol>
    </div>
      </PopoverContent>
    </Popover>
  )
}

/** The document each step opens from the progress. */
const DOC_OF: Partial<Record<Stage, string>> = { ticket: 'ticket', plan: 'plan', implement: 'changes', review: 'changes', demo: 'demo' }
/** The blocks each step opens by itself. */
const BLOCKS_OF: Record<Stage, string[]> = {
  ticket: ['ticket'],
  plan: ['plan'],
  implement: ['plan', 'changes'],
  review: ['plan', 'changes'],
  demo: ['demo'],
  pr: ['changes'],
}
