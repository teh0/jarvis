import { useContext, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { cn } from 'cn'
import { agentEmoji } from '@/components/design/agentEmoji'
import { CountCap } from '@/components/bureau/pane'
import type { TrailEvent } from '../../shared/trail'
import { TICKET_STEPS, type MissionView, type NoteEntry, type RunRow, type TicketRow } from '../../shared/entities'
import { Inline } from './AskView'
import type { Activity } from '@/components/bureau/missionHeader'
import { formatDuration, plainText, relativeTime, shortId } from '../../shared/format'
import { t } from '../../shared/i18n'
import { Prose } from '@/components/design/prose'
import { outcomeOf } from './LiveTrail'
import PlanView from './PlanView'
import Demo from './Demo'
import MissionReleases from './MissionReleases'
import { ChangeCard, Dot, readableCommand, SubagentWork, useAgentNow } from './ChatThread'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { ArrowLeft, ChevronDown, ChevronUpIcon, Copy, FileText, FolderOpen, GitPullRequest, ListChecked, MoreHorizontal, Play, Rocket, Tag, type LucideIcon } from '@/components/design/icons'
import { IdentityRow } from '@/components/bureau/identityRow'
import { TitleSlot } from '@/components/bureau/window'
import { BranchChip, Chip, shortFolder } from '@/components/bureau/missionHeader'
import { TextTabs } from '@/components/bureau/textTabs'
import { model } from '../../shared/templates'

/** Where the mission's conversation is: what a ticket's live work is read from. */
export type Ctx = { chatKey: string; project: string; projectName: string; cwd: string; openInside: (url: string) => void; /** an agent's work, live in the Flux */ showAgent?: (run: string) => void; /** words sent to the brain, as if typed */ say?: (text: string) => void }

/**
 * One of a mission's views, beside its conversation in its window (MissionExplorer): its releases, its internal note
 * (the decisions and what the tickets taught), the feed of its agents at work, the files they write.
 */
export function MissionDashboard({
  mission: m,
  view,
  asking = false,
  ctx,
  agentFocus = null,
  events = [],
}: {
  mission: MissionView
  view: Exclude<Activity, 'tickets'>
  asking?: boolean
  ctx: Ctx
  /** an agent asked for from the conversation: « En direct » comes forward on it */
  agentFocus?: { id: string; n: number } | null
  /** the hooks' trail of the mission's conversation: its live feed */
  events?: TrailEvent[]
}): React.JSX.Element {
  return (
    <div className="h-full min-h-0">
      {view === 'note' ? (
        <div className="h-full overflow-y-auto">
          <NoteTimeline mission={m} />
        </div>
      ) : view === 'releases' ? (
        <div className="h-full overflow-y-auto">
          <MissionReleases mission={m} ctx={ctx} asking={asking} />
        </div>
      ) : view === 'feed' ? (
        <AgentsLive mission={m} ctx={ctx} events={events} focus={agentFocus} />
      ) : (
        <LiveFiles mission={m} events={events} cwd={ctx.cwd} />
      )}
    </div>
  )
}

export type PeekTab = 'ticket' | 'plan' | 'demo' | 'release'
/** Each tab's icon, 14 px before its word. */
const PEEK_ICON: Record<PeekTab, LucideIcon> = { ticket: FileText, plan: ListChecked, demo: Play, release: Rocket }

/** The word of a ticket's state (langage.md, « États »): what it asks of you, said once in its head. */
function ticketState(x: TicketRow): { word: string; attention: boolean } {
  const status = x.status || 'upcoming'
  return { word: t(`mission.ticketState.${status}`), attention: status === 'waiting' }
}

/**
 * A ticket's head, read like its mission's (Theo, 2026-10-26: « très peu de jeu sur les tailles », « on stack un peu
 * trop »): in its own window its identity is in the title bar — the project's square, its name, « › », its id —; in
 * its mission's window a quiet « ← Tickets › LAR-5 » leads back to the board. Then its title, the largest thing (24 px
 * alone, 20 inside the mission), its state in one word and its gestures at the right; what it waits on you for in the
 * amber box, else what its agent does now; its six steps (`StepBar`); its properties in chips — its kind, its branch
 * (copied on a click), its worktree, its PR.
 */
export function TicketHead({ ticket: x, mission: m, ctx, now = Date.now(), tools, onBack }: { ticket: TicketRow; mission: MissionView; ctx: Ctx; now?: number; /** buttons of its own, at the right */ tools?: React.ReactNode; /** in its mission's window: « ← Tickets », back to the board */ onBack?: () => void }): React.JSX.Element {
  const state = ticketState(x)
  const slot = useContext(TitleSlot)
  const run = m.runs.filter((r) => r.ticket === x.id && !r.ended_at && !r.parent).at(-1)
  const step = x.step || run?.step || ''
  const pr = x.prs.find((p) => p.own) ?? x.prs[0]
  const id = shortId(ctx.projectName, x.number) || t('bureau.ticket')
  const waiting = x.status === 'waiting'
  // What it does, in words, when it waits on nobody: the step and the agent's phrase; or its demo's count.
  const phrase = run ? (
    <>
      <span aria-hidden className="shrink-0">{agentEmoji(run.agent)}</span>
      {step && <span className="shrink-0 font-medium text-[var(--bureau-ink-strong)]">{t(`mission.step.${step}` as Parameters<typeof t>[0])}</span>}
      <span className="min-w-0 truncate">{run.description}</span>
    </>
  ) : x.demo ? (
    <span className="min-w-0 truncate">{t('mission.demoBadge', { ok: x.demo.ok, total: x.demo.total })}</span>
  ) : x.status === 'dropped' && x.drop_reason ? (
    <span className="min-w-0 truncate">{plainText(x.drop_reason)}</span>
  ) : null
  const identity = <IdentityRow project={x.project} name={ctx.projectName} crumb={id} />
  return (
    <header className="@container flex shrink-0 flex-col border-b border-[var(--bureau-filet)] bg-[var(--bureau-entete)] px-6 pt-4 pb-5">
      {onBack ? null : slot ? (
        createPortal(identity, slot)
      ) : (
        <div className="mb-4">{identity}</div>
      )}
      <div className="flex min-w-0 items-start gap-4">
        <h1 className={cn('min-w-0 flex-1 truncate font-medium text-[var(--bureau-ink-strong)]', onBack ? 'text-title' : 'text-display')} title={x.title}>
          {x.title}
        </h1>
        <div className="flex h-8 shrink-0 items-center gap-2">
          <span className={cn('shrink-0 text-small font-medium', state.attention ? 'text-state-attention-text' : 'text-[var(--bureau-ink-muted)]')}>{state.word}</span>
          {tools}
          {(x.worktree || x.branch || pr) && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon-xs" className="text-[var(--bureau-ink-muted)]" aria-label={t('mission.ticketMenu.actions')}>
                  <MoreHorizontal />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56 text-body">
                {x.worktree && (
                  <DropdownMenuItem onSelect={() => window.atelier.revealInFinder(x.worktree)}>
                    <FolderOpen />
                    {t('mission.menu.reveal')}
                  </DropdownMenuItem>
                )}
                {x.branch && (
                  <DropdownMenuItem onSelect={() => window.atelier.copyToClipboard(x.branch)}>
                    <Copy />
                    {t('mission.menu.copyBranch')}
                  </DropdownMenuItem>
                )}
                {pr && (
                  <DropdownMenuItem onSelect={() => ctx.openInside(pr.url)}>
                    <GitPullRequest />
                    {t('mission.menu.openPr')}
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>
      {/* The amber box once a window: inside its mission's, the mission's head already says it waits on you. */}
      {waiting && onBack ? (
        <p className="mt-3 flex min-w-0 items-center gap-2 text-body text-[var(--bureau-ink)]">
          <span className="shrink-0 font-medium text-[var(--bureau-ink-strong)]">{t(`mission.wait.${x.wait_kind || 'question'}`)}</span>
          {x.wait_text && <span className="min-w-0 truncate" title={plainText(x.wait_text)}>{plainText(x.wait_text)}</span>}
        </p>
      ) : waiting ? (
        <p className="mt-4 flex min-w-0 items-center gap-2.5 rounded-[var(--bureau-r-menu)] border border-[var(--bureau-ambre-bord)] bg-[image:var(--bureau-ambre-bandeau)] px-3 py-2 text-body">
          <span aria-hidden className="size-1.5 shrink-0 bg-[var(--state-attention)]" />
          <span className="shrink-0 font-medium text-state-attention-text">{t(`mission.wait.${x.wait_kind || 'question'}`)}</span>
          {x.wait_text && <span className="min-w-0 truncate text-[var(--bureau-ink)]" title={plainText(x.wait_text)}>{plainText(x.wait_text)}</span>}
        </p>
      ) : (
        phrase && <p className="mt-3 flex min-w-0 items-center gap-2 text-body text-[var(--bureau-ink)]">{phrase}</p>
      )}
      <StepBar ticket={x} runs={m.runs} now={now} className="mt-5" />
      <div className="mt-5 flex min-w-0 flex-wrap items-center gap-2">
        <Chip icon={Tag}>{model(x.type).name}</Chip>
        {x.branch && <BranchChip branch={x.branch} />}
        {x.worktree && (
          <Chip icon={FolderOpen} title={x.worktree} mono>
            {shortFolder(x.worktree)}
          </Chip>
        )}
        {pr && (
          <button type="button" onClick={() => ctx.openInside(pr.url)} className="rounded-none outline-none hover:[&>span]:border-[var(--bureau-filet-fort)]">
            <Chip icon={GitPullRequest} mono>
              #{pr.url.split('/').pop()}
            </Chip>
          </button>
        )}
      </div>
    </header>
  )
}

/**
 * A ticket's sheet (langage.md, « Jarvis OS »): its head — the same band as the mission's —, then quiet text tabs —
 * the ticket, its plan, its test, its release —, each a page. In its own desktop window (TicketWindow), or in its
 * mission's explorer (MissionExplorer).
 */
export function TicketSheet({
  mission: m,
  ticket: x,
  ctx,
  now,
  tab,
  onTab,
  tools,
  onBack,
  prev,
  next,
  events: _events,
}: {
  /** the trail: given, an « En direct » tab shows this ticket's work as it happens */
  events?: TrailEvent[]
  mission: MissionView
  ticket: TicketRow
  ctx: Ctx
  now: number
  tab: PeekTab
  onTab: (t: PeekTab) => void
  /** buttons of its own, top right */
  tools?: React.ReactNode
  /** in its mission's window: « ← Tickets », back to the board */
  onBack?: () => void
  /** in its mission's window: the tickets before and after it on the board */
  prev?: () => void
  next?: () => void
}): React.JSX.Element {
  const tabs = (['ticket', 'plan', 'demo', 'release'] as const).map((id) => ({ id, name: t(`mission.peek.${id}`), icon: PEEK_ICON[id] }))
  // In its mission's window, one bar only (Theo, 2026-10-26: « on a du mal à comprendre la logique de navigation »):
  // the way back, the ticket's id with its neighbours, then its own tabs — the mission's tabs step aside. Esc goes back.
  useEffect(() => {
    if (!onBack) return
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape' && !(e.target instanceof HTMLElement && e.target.closest('input, textarea, [role=dialog], [role=menu]'))) onBack()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onBack])
  const step = 'grid size-7 place-items-center self-center rounded-[var(--bureau-r-controle)] text-[var(--bureau-ink-muted)] transition-colors duration-120 hover:bg-[var(--bureau-survol)] hover:text-[var(--bureau-ink-strong)] disabled:opacity-40 disabled:hover:bg-transparent'
  const lead = onBack && (
    <span className="mr-2 flex items-center gap-1 border-r border-[var(--bureau-filet)] pr-3">
      <button type="button" onClick={onBack} title={`${t('mission.allTickets')} (Esc)`} className="flex h-7 items-center gap-1.5 self-center rounded-[var(--bureau-r-controle)] px-2 text-body text-[var(--bureau-ink)] transition-colors duration-120 hover:bg-[var(--bureau-survol)] hover:text-[var(--bureau-ink-strong)]">
        <ArrowLeft className="size-4" />
        {t('mission.backToBoard')}
      </button>
      <span aria-hidden className="mx-1 text-[var(--bureau-ink-muted)]">›</span>
      <span className="font-mono text-small font-medium text-[var(--bureau-ink-strong)]">{shortId(ctx.projectName, x.number)}</span>
      <button type="button" disabled={!prev} onClick={prev} title={t('mission.previousTicket')} aria-label={t('mission.previousTicket')} className={cn(step, 'ml-1')}>
        <ChevronUpIcon className="size-4" />
      </button>
      <button type="button" disabled={!next} onClick={next} title={t('mission.nextTicket')} aria-label={t('mission.nextTicket')} className={step}>
        <ChevronDown className="size-4" />
      </button>
    </span>
  )
  return (
    <div className="flex h-full min-h-0 flex-col bg-[var(--bureau-fenetre)]">
      {onBack && <TextTabs tabs={tabs} current={tab} onPick={onTab} lead={lead} />}
      <TicketHead ticket={x} mission={m} ctx={ctx} now={now} tools={tools} onBack={onBack} />
      {!onBack && <TextTabs tabs={tabs} current={tab} onPick={onTab} />}
      <div className="bureau-page min-h-0 flex-1 overflow-y-auto">
        {tab === 'ticket' && <TicketDetail key={x.id} ticket={x} runs={m.runs} now={now} ctx={ctx} />}
        {tab === 'plan' &&
          (x.plan?.trim() ? (
            <PlanView text={x.plan} document={<div className="px-6 py-5"><Prose text={x.plan} /></div>} />
          ) : (
            <PaneEmpty text={t('mission.peek.noPlan')} />
          ))}
        {tab === 'demo' && <TicketDemo ticket={x} ctx={ctx} />}
        {tab === 'release' && <TicketRelease ticket={x} runs={m.runs} ctx={ctx} mission={m} />}
      </div>
    </div>
  )
}

/** A ticket's file in the mission's folder, read as it changes: its plan, its test scenario. */
/**
 * The ticket's demo as the ticket page shows it: its steps, what the AI saw, its screenshots, yours to tick. Above
 * it, « Lancer la démo IA »: the brain is asked to send its demo agent to play it (Theo, 2026-10-22: « je n'ai plus
 * le bouton pour lancer les tests avec l'IA ») — the mission's brain decides, the button only says it for you.
 */
function TicketDemo({ ticket: x, ctx }: { ticket: TicketRow; ctx: Ctx }): React.JSX.Element | null {
  const [state, setState] = useState<{ played: boolean; running: boolean } | null>(null)
  const [asked, setAsked] = useState(false)
  useEffect(() => {
    let alive = true
    const read = (): void =>
      void window.atelier.demo(x.id).then((r) => alive && setState({ played: r.attempts.length > 0, running: r.attempts.some((a) => a.state === 'running') }))
    read()
    const timer = setInterval(read, 3000)
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [x.id])
  if (!state) return null
  const id = shortId(ctx.projectName, x.number)
  const waitingTest = x.status === 'waiting' && x.wait_kind === 'test'
  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Read in the order of a test (Theo, 2026-10-24: « tu comprends ce qu'on doit faire ? »): one sentence on what
          to do, the steps the AI played, then the decision at the bottom, where a task ends. */}
      {state.played && (
        <p className={cn('shrink-0 border-b px-4 py-2 text-body', waitingTest ? 'border-state-attention/50 bg-[var(--state-attention-bg)] text-[var(--strong-foreground)]' : 'border-[var(--bureau-filet)] text-[var(--reading-foreground)]')}>
          {x.demo ? t('mission.action.played', { ok: x.demo.ok, total: x.demo.total }) : ''}
          {waitingTest && ` ${t('mission.action.lead')}`}
        </p>
      )}
      <div className="min-h-0 flex-1 overflow-y-auto">
        {state.played ? <Demo ticket={x.id} plain /> : <PaneEmpty text={t('mission.peek.noDemo')} />}
      </div>
      {/* The foot: replay on the left, a quiet link; the decision on the right, when the ticket waits on your test. */}
      {ctx.say && (state.played || waitingTest) && (
        <footer className="flex shrink-0 flex-wrap items-center gap-2 border-t border-[var(--bureau-filet)] px-4 py-2">
          {state.played && (
            <button type="button" disabled={state.running || asked} onClick={() => (ctx.say?.(t('mission.demoAsk', { id })), setAsked(true))} className="text-small text-[var(--bureau-ink-muted)] transition-colors duration-120 hover:text-[var(--strong-foreground)] disabled:text-[var(--bureau-ink-faint)]">
              {state.running ? t('mission.demoRunning') : asked ? t('mission.demoAsked') : t('mission.action.replay')}
            </button>
          )}
          <span className="flex-1" />
          {waitingTest && (
            <>
              <Button
                variant="outline"
                size="xs"
                title={t('mission.action.notOkHint')}
                onClick={(e) => (e.currentTarget as HTMLElement).closest('.bureau-fenetre')?.querySelector<HTMLTextAreaElement>('#mission-conversation textarea')?.focus()}
              >
                {t('mission.action.notOk')}
              </Button>
              <Button variant="default" size="xs" title={t('mission.action.okHint')} onClick={() => ctx.say?.(t('mission.action.ok', { id }))}>
                {t('mission.action.okButton')}
              </Button>
            </>
          )}
        </footer>
      )}
    </div>
  )
}

/**
 * Its release, seen from the ticket: each time it went through the release step, what it handed back.
 * A release belongs to the mission (it may carry several tickets, one in the middle to unblock the next);
 * the ticket shows the ones it went out in.
 */
function TicketRelease({ ticket: x, runs, ctx, mission }: { ticket: TicketRow; runs: RunRow[]; ctx: Ctx; mission: MissionView }): React.JSX.Element {
  const mine = runs.filter((r) => r.ticket === x.id && r.step === 'release' && !r.parent)
  return (
    <div className="flex flex-col">
      {/* Where it went, as declared; then what each release agent handed back. */}
      <MissionReleases mission={mission} ctx={ctx} ticket={x.id} />
      {mine.length > 0 && (
        <div className="flex flex-col gap-1 px-5 pb-5">
          {mine.map((r) => (
            <DoneStep key={r.id} run={r} ctx={ctx} />
          ))}
        </div>
      )}
    </div>
  )
}

/**
 * The mission's journal of agents (Theo, 2026-10-24: « qu'on comprenne qu'on a affaire à un journal qui recense le
 * travail des agents », « pas de cadre pour chaque agent »): a log — one mono row each, the newest on top: when it
 * started, its dot, its role, its ticket, its task, how it ended and how long; the one at work says what it does right
 * now in the reading ink beside a dot that breathes, one that failed has a red dot. A click opens its work just under
 * it, in the conversation's rows. The brain's own last gestures, rows too. No icon, no card, no avatar.
 */
export function AgentsLive({ mission: m, ctx, events, ticket, focus = null }: { mission: MissionView; ctx: Ctx; events: TrailEvent[]; ticket?: string; focus?: { id: string; n: number } | null }): React.JSX.Element {
  const now = useNow(m.runs.some((r) => !r.ended_at))
  // Each agent, and under it the agents it sent — a builder per task, a reviewer, a researcher (Theo, 2026-10-24: « les
  // agents ne s'affichent pas tous dans le direct ») —; one whose sender isn't known stands on its own.
  const mine = m.runs.filter((r) => !ticket || r.ticket === ticket)
  const ids = new Set(mine.map((r) => r.id))
  const runs = mine.filter((r) => !r.parent || !ids.has(r.parent)).sort((a, b) => b.started_at.localeCompare(a.started_at))
  const childrenOf = (id: string): RunRow[] => mine.filter((r) => r.parent === id).sort((a, b) => a.started_at.localeCompare(b.started_at))
  // A command arrives at its start and at its end: its line is its last word.
  const brainAll: TrailEvent[] = []
  const seen = new Map<string, number>()
  for (const e of events) {
    if (ticket || e.call || (e.session && e.session !== m.session) || e.kind === 'read') continue
    const k = e.kind === 'command' && e.id ? seen.get(e.id) : undefined
    if (k !== undefined) brainAll[k] = { ...brainAll[k], ...e, at: brainAll[k].at }
    else {
      if (e.kind === 'command' && e.id) seen.set(e.id, brainAll.length)
      brainAll.push(e)
    }
  }
  // One feed (Theo, 2026-10-26: « un seul feed plutôt qu'agent et cerveau séparés »): the agents and the brain's own
  // gestures together, the newest on top, each with the emoji of its kind.
  const time = (at: string | number): number => (typeof at === 'number' ? at : Date.parse(at))
  const feed = [
    ...runs.map((r) => ({ at: time(r.started_at), run: r, event: undefined })),
    ...brainAll.slice(-40).map((e) => ({ at: time(e.at), run: undefined, event: e })),
  ].sort((a, b) => b.at - a.at)
  if (feed.length === 0) return <PaneEmpty text={t(ticket ? 'mission.agents.noneTicket' : 'mission.agents.none')} />
  // The day too when it isn't today: a feed spans days, an hour alone would mislead its order.
  const hour = (at: string | number): string => noteDate(new Date(at).toISOString())
  return (
    <div className="flex h-full min-h-0 flex-col overflow-y-auto bg-[var(--bureau-fenetre)] py-1">
      {feed.map(({ run: r, event: e }, k) =>
        r ? (
          <AgentTree key={r.id} run={r} depth={0} childrenOf={childrenOf} mission={m} ctx={ctx} now={now} focus={focus} hour={hour} />
        ) : e ? (
          <span key={`${e.id ?? e.file}:${k}`} className={JOURNAL_ROW}>
            <span className={JOURNAL_FACT}>{hour(e.at)}</span>
            <Dot state={e.kind === 'command' && e.state === 'failed' ? 'danger' : e.kind === 'command' && e.state === 'running' ? 'active' : 'neutral'} />
            <span className="flex min-w-0 items-baseline gap-2">
              <span aria-hidden className="shrink-0">{agentEmoji('brain')}</span>
              <span className="shrink-0 font-medium text-[var(--bureau-ink-strong)]">{t('mission.agents.brain')}</span>
              <span className={cn('min-w-0 truncate', e.kind === 'command' && !e.description && 'font-mono text-small')}>{e.kind === 'edit' ? `${t('mission.feedEdit')} ${e.file.split('/').pop()}` : e.description || readableCommand(e.command ?? '', ctx.cwd)}</span>
            </span>
            {e.kind === 'command' ? <span className={cn('text-small text-[var(--bureau-ink-muted)]', e.state === 'failed' && 'text-state-danger-text')}>{outcomeOf(e).text}</span> : <span />}
          </span>
        ) : null,
      )}
    </div>
  )
}

/**
 * A row of the journal, 36 px: the hour in mono grey (its day too when not today), the dot, the words in sans — who at 500, what in the ink —, what
 * ended it and how long. Mono only for the facts: an hour, an id, a duration, a command.
 */
const JOURNAL_ROW = 'grid min-w-0 min-h-9 grid-cols-[96px_6px_minmax(0,1fr)_auto] items-center gap-x-3 px-4 py-1.5 text-left text-body text-[var(--bureau-ink)]'
const JOURNAL_FACT = 'font-mono text-caption text-[var(--bureau-ink-muted)] tabular-nums'

/** An agent and, set in under it along a thin rule, the agents it sent, theirs under them. */
function AgentTree({ run: r, depth, childrenOf, mission, ctx, now, focus, hour }: { run: RunRow; depth: number; childrenOf: (id: string) => RunRow[]; mission: MissionView; ctx: Ctx; now: number; focus: { id: string; n: number } | null; hour: (iso: string) => string }): React.JSX.Element {
  const kids = childrenOf(r.id)
  return (
    <>
      <AgentRun run={r} mission={mission} ctx={ctx} now={now} focus={focus} hour={hour(r.started_at)} />
      {kids.length > 0 && (
        <div className={cn('border-l border-[var(--bureau-filet)]', depth === 0 ? 'ml-[118px]' : 'ml-[16px]')}>
          {kids.map((k) => (
            <AgentTree key={k.id} run={k} depth={depth + 1} childrenOf={childrenOf} mission={mission} ctx={ctx} now={now} focus={focus} hour={hour} />
          ))}
        </div>
      )}
    </>
  )
}

/** One agent's row in the journal; its work under it once opened. */
function AgentRun({ run: r, mission: m, ctx, now, focus, hour }: { run: RunRow; mission: MissionView; ctx: Ctx; now: number; focus: { id: string; n: number } | null; hour: string }): React.JSX.Element {
  const running = !r.ended_at
  // Folded by default, at work or not (Theo, 2026-10-24); a click, or « Voir en direct » from the conversation, opens it.
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (focus?.id !== r.id) return
    setOpen(true)
    box.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [focus?.n])
  const x = m.tickets.find((y) => y.id === r.ticket)
  // An agent that ended waits on nobody: its question went to the brain, which asks you itself (the mission says so).
  const failed = !running && r.outcome === 'failed'
  const ms = (r.ended_at ? Date.parse(r.ended_at) : now) - Date.parse(r.started_at)
  // At work but writing nothing for a quarter of an hour or more: said in amber, the sentinel having told the brain.
  const silent = running && r.silent_for ? Math.round(r.silent_for / 60_000) : 0
  const ended = silent ? t('mission.agents.silent', { min: silent }) : running ? '' : t(`mission.agents.outcome.${r.outcome || 'done'}` as Parameters<typeof t>[0])
  // What it does right now, the same words as on its ticket's row (Theo : « on ne peut pas voir une phrase qui dit
  // ce que fait l'agent ? »).
  const doing = useAgentNow(ctx.chatKey, ctx.project, ctx.cwd, r.id, running)
  return (
    <div ref={box} className="flex min-w-0 flex-col">
      <button type="button" onClick={() => setOpen((o) => !o)} className={cn(JOURNAL_ROW, 'bureau-rang w-full')} data-on={open ? '' : undefined}>
        <span className={JOURNAL_FACT}>{hour}</span>
        <Dot state={running ? 'active' : failed ? 'danger' : r.outcome === 'stopped' ? 'neutral' : 'success'} className={cn(running && 'animate-pulse motion-reduce:animate-none')} />
        <span className="flex min-w-0 items-baseline gap-2">
          <span aria-hidden className="shrink-0">{agentEmoji(r.agent)}</span>
          <span className="shrink-0 font-medium text-[var(--bureau-ink-strong)]">{r.agent}</span>
          {x && <span className="shrink-0 font-mono text-caption text-[var(--bureau-ink-muted)]">{shortId(ctx.projectName, x.number)}</span>}
          <span className="min-w-0 truncate">{r.description}</span>
        </span>
        <span className="flex shrink-0 items-baseline gap-2">
          {ended && <span className={cn('text-small text-[var(--bureau-ink-muted)]', failed && 'text-state-danger-text', silent && 'text-state-attention-text')}>{ended}</span>}
          <span className={JOURNAL_FACT}>{formatDuration(Math.max(0, ms))}</span>
        </span>
        {running && doing.text && <span className="col-span-2 col-start-3 min-w-0 truncate text-small text-[var(--bureau-ink-muted)]">{doing.text}</span>}
      </button>
      {open && (
        <div className="mb-1.5 ml-[118px] border-l border-[var(--bureau-filet)] pr-4 pl-3">
          <SubagentWork chatKey={ctx.chatKey} project={ctx.project} cwd={ctx.cwd} callId={r.id} running={running} onOpenInside={ctx.openInside} compact />
        </div>
      )}
    </div>
  )
}

/**
 * A feed line opened: a small terminal — its command with the paths made short and its result in words, its
 * output in a dark frame of its own —, or a file's change with its lines, green and red as in Modifs.
 */
/**
 * The files the mission's agents are writing, live (Theo, 2026-10-22: « un affichage comme actuellement dans Jarvis,
 * inutile d'afficher tout »): each change as the conversation shows one — the file, its count, its first lines
 * coloured —, the newest on top, with who wrote it and when.
 */
/** A path outside the mission's folder, as one reads it: its repository's folder and on, the home and worktrees folders cut. */
const shortPath = (p: string): string => p.replace(/^\/Users\/[^/]+\//, '~/').replace(/^~\/\.jarvis[^/]*\/worktrees\//, '').replace(/^~\/Sites\/(?:[^/]+\/)*?(?=[^/]+\/(?:src|apps|packages|terraform|k8s|docs|\.jarvis)\b)/, '')

function LiveFiles({ mission: m, events, cwd }: { mission: MissionView; events: TrailEvent[]; cwd: string }): React.JSX.Element {
  const files = useLiveFiles(m.folder || cwd, events, m.session)
  if (files.length === 0) return <PaneEmpty text={t('mission.filesEmpty')} />
  return (
    <div className="flex h-full min-h-0 flex-col gap-3 overflow-y-auto px-4 py-2">
      {files.map((x) => (
        <div key={x.path} className="anim-arrive flex min-w-0 flex-col">
          <span className="font-mono text-caption text-[var(--bureau-ink-faint)] tabular-nums">
            {x.at ? new Date(x.at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : t('mission.filesBefore')}
            {' · '}
            {x.outside ? t('mission.filesElsewhere') : x.committed ? t('mission.filesCommitted') : t('mission.filesUncommitted')}
          </span>
          <ChangeCard file={x.outside ? shortPath(x.path) : x.path} path={x.outside ? x.path : `${m.folder || cwd}/${x.path}`} lines={x.lines} />
        </div>
      ))}
    </div>
  )
}

/** A view with nothing yet: one grey line of what will come (langage.md, « Une liste vide »), never a paragraph. */
export function PaneEmpty({ text }: { text: string }): React.JSX.Element {
  return <p className="px-4 py-3 text-small text-[var(--bureau-ink-muted)]">{text}</p>
}

/**
 * The title over a pane or a group of rows: the word at 500 in the strong ink — a title is never grey —, its count
 * in mono grey when there is one.
 */
export function PaneTitle({ children, count, className }: { children: React.ReactNode; count?: number; className?: string }): React.JSX.Element {
  return (
    <h3 className={cn('flex h-9 shrink-0 items-center gap-2 px-4 text-body font-medium text-[var(--bureau-ink-strong)]', className)}>
      <span>{children}</span>
      {count !== undefined && <CountCap count={count} zero />}
    </h3>
  )
}

/** The title of a section of a page (the note's brief, what came on the way): 16 px at 500, a section away from what came before. */
export function SectionTitle({ children, count }: { children: React.ReactNode; count?: number }): React.JSX.Element {
  return (
    <h2 className="flex items-center gap-2 text-heading font-medium text-[var(--bureau-ink-strong)]">
      <span>{children}</span>
      {count !== undefined && <CountCap count={count} zero />}
    </h2>
  )
}

/**
 * The files the mission changed, one row each — its path in mono, its `+n −m` in the diff's colours, when —, the
 * newest on top: the live pane's right side, every change in sight; a click opens it whole in « Fichiers ».
 */
export function LiveFileList({ mission: m, cwd, events, onOpen }: { mission: MissionView; cwd: string; events?: TrailEvent[]; onOpen: () => void }): React.JSX.Element {
  const files = useLiveFiles(m.folder || cwd, events, m.session)
  if (files.length === 0) return <PaneEmpty text={t('mission.filesEmptyShort')} />
  return <FileRows files={files.map((x) => ({ path: x.outside ? shortPath(x.path) : x.path, title: x.path, plus: x.lines.filter((l) => l.sign === '+').length, minus: x.lines.filter((l) => l.sign === '-').length, at: x.at }))} onOpen={onOpen} />
}

/** The rows of changed files (see LiveFileList): the path, its count, its time; no icon. */
export function FileRows({ files, onOpen }: { files: { path: string; title?: string; plus: number; minus: number; at: number }[]; onOpen?: () => void }): React.JSX.Element {
  return (
    <div className="flex h-full min-h-0 flex-col overflow-y-auto py-1">
      {files.map((x) => (
        <button key={x.path} type="button" onClick={onOpen} title={x.title ?? x.path} className="bureau-rang anim-arrive flex h-7 min-w-0 items-center gap-2 px-4 text-left font-mono text-small text-[var(--reading-foreground)]">
          <span className="min-w-0 flex-1 truncate">{x.path}</span>
          <span className="shrink-0 tabular-nums">
            <span className="text-diff-add-text">+{x.plus}</span> <span className="text-diff-remove-text">−{x.minus}</span>
          </span>
          {x.at > 0 && <span className="shrink-0 text-[var(--bureau-ink-faint)] tabular-nums">{new Date(x.at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</span>}
        </button>
      ))}
    </div>
  )
}

type LiveFile = { path: string; at: number; committed: boolean; lines: { sign: '+' | '-' | ' '; text: string }[]; /** written outside the mission's folder (another repository): `path` is absolute */ outside?: boolean }

/**
 * The files the mission changed, read from its folder and git, not from the agents' tools (Theo, 2026-10-23: « je ne
 * vois aucun fichier modifié en live », « fais quelque chose de robuste »): an agent that writes through a script, a
 * formatter or a generator changes files all the same. Every 2 s, the branch against main and what lies uncommitted;
 * a file whose count of lines changed is seen anew goes on top with the time it was seen. Its lines: what is
 * uncommitted when there is some — the work as it happens —, else what the branch brings.
 */
function useLiveFiles(cwd: string, events: TrailEvent[] = [], session = ''): LiveFile[] {
  const fromGit = useGitFiles(cwd)
  // What the agents wrote outside the mission's folder — another repository of the project, a worktree of it —, which
  // its git can't see (Theo, 2026-10-24: « les fichiers en live »): told by the hooks, each file its last change.
  const outside = useMemo(() => {
    const byFile = new Map<string, LiveFile>()
    for (const e of events) {
      if (e.kind !== 'edit' || !e.file || (cwd && e.file.startsWith(`${cwd}/`)) || (session && e.session && e.session !== session)) continue
      const lines = (e.hunks ?? []).flatMap((h) => h.lines.map((l) => ({ sign: (l[0] === '+' || l[0] === '-' ? l[0] : ' ') as '+' | '-' | ' ', text: l.slice(1) })))
      const was = byFile.get(e.file)
      byFile.set(e.file, { path: e.file, at: e.at, committed: false, outside: true, lines: was ? [...was.lines, ...lines].slice(-400) : lines })
    }
    return [...byFile.values()]
  }, [events, cwd, session])
  return useMemo(() => [...fromGit, ...outside].sort((a, b) => b.at - a.at || a.path.localeCompare(b.path)), [fromGit, outside])
}

/** The mission's folder against its base, every 2 s: see useLiveFiles. */
function useGitFiles(cwd: string): LiveFile[] {
  const [files, setFiles] = useState<LiveFile[]>([])
  useEffect(() => {
    if (!cwd) return
    let alive = true
    const seen = new Map<string, { sig: string; at: number; lines: LiveFile['lines']; committed: boolean }>()
    let first = true
    const read = async (): Promise<void> => {
      const d = await window.atelier.repoBranchDiff(cwd).catch(() => null)
      if (!alive || !d) return
      const now = Date.now()
      const loose = new Map(d.uncommitted.map((f) => [f.path, f]))
      const all = new Set([...d.files.map((f) => f.path), ...loose.keys()])
      const branch = new Map(d.files.map((f) => [f.path, f]))
      for (const path of all.keys()) {
        const u = loose.get(path)
        const c = branch.get(path)
        const sig = `${c ? `${c.additions}/${c.deletions}` : ''}|${u ? `${u.additions}/${u.deletions}` : ''}`
        const was = seen.get(path)
        if (was && was.sig === sig) continue
        const diff = await window.atelier.repoFileDiff(cwd, path, u ? 'travail' : 'branche').catch(() => ({ text: '' }))
        if (!alive) return
        const lines = diff.text
          .split('\n')
          .filter((l) => !l.startsWith('@@') && !l.startsWith('\\'))
          .map((l) => ({ sign: (l[0] === '+' || l[0] === '-' ? l[0] : ' ') as '+' | '-' | ' ', text: l.slice(1) }))
        seen.set(path, { sig, at: first ? 0 : now, lines, committed: !u })
      }
      for (const path of [...seen.keys()]) if (!all.has(path)) seen.delete(path)
      first = false
      setFiles(
        [...seen.entries()]
          .map(([path, x]) => ({ path, at: x.at, committed: x.committed, lines: x.lines }))
          .sort((a, b) => b.at - a.at || a.path.localeCompare(b.path)),
      )
    }
    void read()
    const timer = setInterval(() => void read(), 2000)
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [cwd])
  return files
}

/**
 * A ticket opened over the dashboard (Theo, 2026-10-22: « afficher un autre panel par-dessus », « j'ai
 * toujours besoin de voir en direct ce qui est fait dans le repo »): where it stands, the agent at work
 * with its work as it goes — files changed with their lines, commands with their output —, each step
 * that ran with its hand-back, and the ticket's own text.
 */
function TicketDetail({ ticket: x, runs, now, ctx }: { ticket: TicketRow; runs: RunRow[]; now: number; ctx: Ctx }): React.JSX.Element {
  const mine = runs.filter((r) => r.ticket === x.id)
  const active = mine.filter((r) => !r.ended_at)
  const done = mine.filter((r) => r.ended_at && !r.parent)
  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* A page to read, as the mission's note: its facts are in the head's chips. */}
      <div className="flex min-h-0 max-w-[78ch] flex-1 flex-col gap-section overflow-y-auto px-8 py-6">
        {/* The ticket (Theo, 2026-10-22: « dans l'onglet Ticket, je vois le détail des agents, bizarre »): its text,
            else the request it came from, else one grey line — never a void (Theo, 2026-10-26) —, then its steps
            one row each; an agent's work is watched in the journal, not here. */}
        {x.body?.trim() ? <TicketBody body={x.body} done={x.status === 'shipped'} /> : x.request?.trim() ? <Prose text={x.request} /> : <p className="text-small text-[var(--bureau-ink-muted)]">{t('mission.peek.noBody')}</p>}
        {(active.length > 0 || done.length > 0) && (
          <section className="flex flex-col gap-inline">
            <SectionTitle count={active.length + done.length}>{t('mission.stepsDone')}</SectionTitle>
            <div className="-mx-4 flex flex-col">
            {active.map((r) => (
              <div key={r.id} className="flex h-9 min-w-0 items-center gap-2.5 px-4 text-body text-[var(--bureau-ink)]">
                <Dot state="active" className="animate-pulse motion-reduce:animate-none" />
                <span aria-hidden className="shrink-0">{agentEmoji(r.agent)}</span>
                <span className="shrink-0 font-medium text-[var(--bureau-ink-strong)]">{r.step ? t(`mission.step.${r.step}` as Parameters<typeof t>[0]) : r.agent}</span>
                <span className="min-w-0 flex-1 truncate">{r.description || r.agent}</span>
                <span className="shrink-0 font-mono text-caption text-[var(--bureau-ink-muted)] tabular-nums">{formatDuration(Math.max(0, now - Date.parse(r.started_at)))}</span>
                {ctx.showAgent && (
                  <button type="button" onClick={() => ctx.showAgent?.(r.id)} className="shrink-0 text-small text-[var(--bureau-ink-muted)] transition-colors duration-120 hover:text-[var(--strong-foreground)]">
                    {t('mission.watchLive')}
                  </button>
                )}
              </div>
            ))}
            {done.map((r) => (
              <DoneStep key={r.id} run={r} ctx={ctx} />
            ))}
            </div>
          </section>
        )}
      </div>
    </div>
  )
}

/** A ticket's sections, by their heading: whether they open by themselves, and whether their lines are boxes to tick. */
const SECTIONS: { match: RegExp; open: boolean; checks?: boolean }[] = [
  { match: /besoin|symptôme|problème/i, open: true },
  { match: /fini quand|critère|terminé quand/i, open: true, checks: true },
  { match: /ouvert|question/i, open: true },
  { match: /décidé|décision/i, open: false },
  { match: /trouvé|contexte|technique/i, open: false },
]

/**
 * A ticket's text as a plain document (Theo, 2026-10-24: « les sections en fenêtre dépliante alourdissent ») : each
 * `##` section a heading and its text under it, no frame, no icon; « Fini quand » as lines to tick, ticked whole
 * once shipped; what was decided and found, the technical part, folded at the end behind one quiet link.
 */
function TicketBody({ body, done }: { body: string; done: boolean }): React.JSX.Element {
  const [more, setMore] = useState(false)
  const parts = body.split(/^##\s+/m)
  const intro = parts[0].trim()
  const sections = parts.slice(1).map((p) => {
    const nl = p.indexOf('\n')
    const title = (nl < 0 ? p : p.slice(0, nl)).trim()
    const md = nl < 0 ? '' : p.slice(nl + 1).trim()
    return { title, md, kind: SECTIONS.find((k) => k.match.test(title)) }
  })
  if (sections.length === 0) return <Prose text={body} />
  const shown = sections.filter((x) => x.kind?.open ?? true)
  const folded = sections.filter((x) => !(x.kind?.open ?? true))
  const section = (x: (typeof sections)[number]): React.JSX.Element => {
    const items = x.kind?.checks ? x.md.split('\n').filter((l) => /^\s*[-*+]\s+/.test(l)).map((l) => l.replace(/^\s*[-*+]\s+(\[[ xX]\]\s*)?/, '')) : []
    return (
      <section key={x.title} className="flex flex-col gap-inline">
        <h2 className="flex items-baseline gap-2 text-heading font-medium text-[var(--bureau-ink-strong)]">
          {x.title}
          {items.length > 0 && <span className="font-mono text-caption font-normal text-[var(--bureau-ink-muted)] tabular-nums">{done ? items.length : 0}/{items.length}</span>}
        </h2>
        {items.length > 0 ? (
          <ul className="flex flex-col gap-1.5">
            {items.map((it, k) => (
              <li key={k} className="flex items-start gap-2.5 text-reading text-[var(--bureau-ink)]">
                <span className={cn('w-3 shrink-0 font-mono text-small leading-6', done ? 'text-state-success-text' : 'text-[var(--bureau-ink-muted)]')} aria-hidden>{done ? '✓' : '·'}</span>
                <span className={cn(done && 'text-[var(--bureau-ink-muted)]')}>
                  <Inline text={it} />
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <Prose text={x.md} />
        )}
      </section>
    )
  }
  return (
    <div className="flex flex-col gap-section">
      {intro && <Prose text={intro} />}
      {shown.map(section)}
      {folded.length > 0 && (
        <div className="flex flex-col gap-section">
          <button type="button" onClick={() => setMore((m) => !m)} className="self-start text-small text-[var(--bureau-ink-muted)] transition-colors duration-120 hover:text-[var(--bureau-ink-strong)]">
            {more ? t('mission.body.less') : t('mission.body.more', { parts: folded.map((x) => x.title).join(', ') })}
          </button>
          {more && folded.map(section)}
        </div>
      )}
    </div>
  )
}

/**
 * The six steps of a ticket as a progress bar (Theo, 2026-10-26: « avant on avait une progress bar avec des barres pour
 * chaque step… là c'est un vieux texte », what the XP band did well): one segment per step, 6 px high, 2 px apart,
 * 4 px of radius — the ones done filled green, the one it is at blue (amber when it waits on you), the ones to come
 * hollow with a 1 px rule —, and under them the step names in sans, the current one in the strong ink with the
 * time spent on it. 480 px wide at most, as wide as its row allows.
 */
export function StepBar({ ticket: x, runs = [], now = Date.now(), className }: { ticket: TicketRow; runs?: RunRow[]; now?: number; className?: string }): React.JSX.Element {
  const at = x.step ? TICKET_STEPS.indexOf(x.step) : -1
  const shipped = x.status === 'shipped'
  const waiting = x.status === 'waiting'
  // How long the current step has run: its live agent's start, else since the ticket last moved (it waits on you).
  const live = runs.filter((r) => r.ticket === x.id && !r.ended_at && !r.parent).at(-1)
  const since = live ? live.started_at : waiting ? x.updated_at : ''
  // Short (« 48 min », « 2 h »): it sits under a 80 px segment.
  const elapsed = since && (x.status === 'running' || waiting) ? relativeTime(since, now) : ''
  return (
    <span className={cn('flex w-[480px] max-w-full min-w-0 shrink flex-col gap-1.5', className)} aria-label={x.step ? t(`mission.step.${x.step}` as Parameters<typeof t>[0]) : undefined}>
      <span className="flex gap-0.5" aria-hidden>
        {TICKET_STEPS.map((s, i) => {
          const done = shipped || (i < at && x.status !== 'upcoming')
          const current = !shipped && i === at && (x.status === 'running' || waiting)
          return <i key={s} className={cn('h-1.5 flex-1 rounded-[var(--bureau-r-controle)] transition-colors duration-120', done && 'bg-[var(--state-success)]', current && (waiting ? 'bg-[var(--state-attention)]' : 'bg-[var(--state-active)]'), !done && !current && 'border border-[var(--state-neutral)] opacity-60')} />
        })}
      </span>
      <span className="grid grid-cols-6 gap-0.5 text-small leading-tight">
        {TICKET_STEPS.map((s, i) => {
          const done = shipped || (i < at && x.status !== 'upcoming')
          const current = !shipped && i === at && (x.status === 'running' || waiting)
          return (
            <span key={s} className={cn('flex min-w-0 flex-col', current ? 'font-medium text-[var(--bureau-ink-strong)]' : done ? 'text-[var(--bureau-ink)]' : 'text-[var(--bureau-ink-muted)]')} title={t(`mission.step.${s}`)}>
              <span className="truncate">{t(`mission.step.${s}`)}</span>
              {/* The time on the step, under its name: the cells stay as wide as their segments. */}
              {current && elapsed && <span className="truncate font-mono text-caption font-normal text-[var(--bureau-ink-muted)] tabular-nums">{elapsed}</span>}
            </span>
          )
        })}
      </span>
    </span>
  )
}

/** A step that ran: its agent, its outcome, its time; its hand-back and its work on a click. */
function DoneStep({ run: r, ctx }: { run: RunRow; ctx: Ctx }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const ms = Date.parse(r.ended_at ?? r.started_at) - Date.parse(r.started_at)
  const failed = r.outcome === 'failed'
  return (
    <div className="flex flex-col">
      <button type="button" onClick={() => setOpen((o) => !o)} className="bureau-rang flex h-9 w-full min-w-0 items-center gap-2.5 px-4 text-left text-body text-[var(--bureau-ink)]" data-on={open ? '' : undefined}>
        <Dot state={failed ? 'danger' : r.outcome === 'stopped' ? 'neutral' : 'success'} />
        <span aria-hidden className="shrink-0">{agentEmoji(r.agent)}</span>
        <span className="shrink-0 font-medium text-[var(--bureau-ink-strong)]">{r.step ? t(`mission.step.${r.step}` as Parameters<typeof t>[0]) : r.agent}</span>
        <span className="min-w-0 flex-1 truncate">{r.description || r.agent}</span>
        {failed && <span className="shrink-0 text-small text-state-danger-text">{t('mission.agents.outcome.failed')}</span>}
        <span className="shrink-0 font-mono text-caption text-[var(--bureau-ink-muted)] tabular-nums">{formatDuration(Math.max(0, ms))}</span>
      </button>
      {open && (
        <div className="anim-arrive mx-4 mb-3 ml-[26px] flex max-w-[70ch] flex-col gap-3 border-l border-[var(--bureau-filet)] pl-3">
          {r.summary && <Prose text={r.summary} />}
          <SubagentWork chatKey={ctx.chatKey} project={ctx.project} cwd={ctx.cwd} callId={r.id} running={false} onOpenInside={ctx.openInside} />
        </div>
      )}
    </div>
  )
}

/** The mission in a sentence: its brief's first paragraph, or the goal of a mission from before the brief. */
export function missionLead(m: Pick<MissionView, 'goal' | 'brief'>): string {
  const first = (m.brief ?? '').split(/\n\s*\n/).find((p) => p.trim() && !/^\s*(?:[-*+]|\d+[.)]|#)/.test(p))
  return first ? first.replace(/\s*\n\s*/g, ' ').trim() : m.goal
}

/** Each kind of line on the note: a decision, a lesson, something to come back to, something that waits on the person. */
const NOTE_LABEL = { decision: 'mission.noteDecision', learned: 'mission.noteLearned', followup: 'mission.noteFollowup', pending: 'mission.notePending' } as const

/**
 * The mission's note (langage.md, « Jarvis OS »): the brief as prose on the panel, 70 ch wide, rewritten whole as the
 * scope moves; under it the dated lines — a decision, a lesson, a follow-up, what waits —, newest first, each its
 * kind and its time in mono grey then its words; the newest types on as it arrives. No post-it, no icon.
 */
export function NoteTimeline({ mission: m }: { mission: MissionView }): React.JSX.Element {
  let entries: NoteEntry[] = []
  try {
    entries = JSON.parse(m.notes || '[]') as NoteEntry[]
  } catch {
    entries = []
  }
  // A mission from before the dates: its lines, undated.
  if (entries.length === 0)
    for (const [kind, md] of [['decision', m.decisions], ['learned', m.learned], ['followup', m.followups ?? ''], ['pending', m.pending ?? '']] as const)
      for (const l of md.split('\n').map((x) => x.replace(/^\s*(?:[-*+]|\d+[.)])\s+/, '').trim()).filter(Boolean)) entries.push({ kind, text: l, at: '' })
  const sorted = [...entries].sort((a, b) => b.at.localeCompare(a.at))
  // As on 2026-10-22: the brief under a mono grey label, then what came on the way under its own, after a rule.
  return (
    <section className="flex flex-col gap-5 px-5 py-4">
      {m.brief?.trim() && (
        <div className="flex flex-col gap-2">
          <NoteLabel>{t('mission.brief')}</NoteLabel>
          <Prose text={m.brief} />
        </div>
      )}
      {sorted.length === 0 && !m.brief?.trim() && <PaneEmpty text={t('mission.nothing')} />}
      {sorted.length > 0 && (
        <div className={cn('flex flex-col gap-3', m.brief?.trim() && 'border-t border-[var(--bureau-filet)] pt-4')}>
          <NoteLabel count={sorted.length}>{t('mission.history')}</NoteLabel>
          <ol className="flex flex-col gap-3">
            {sorted.map((e, i) => (
              <li key={`${e.kind}:${e.text}`} className="flex flex-col gap-0.5">
                <span className="flex items-baseline gap-2 font-mono text-small text-[var(--bureau-ink-muted)]">
                  {t(NOTE_LABEL[e.kind] ?? 'mission.noteLearned')}
                  {e.at && <time className="tabular-nums text-[var(--bureau-ink-faint)]" title={new Date(e.at).toLocaleString('fr-FR')}>{noteDate(e.at)}</time>}
                </span>
                <span className="text-reading text-[var(--bureau-ink)]">{i === 0 ? <Typed text={e.text} /> : <Inline text={e.text} />}</span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  )
}

/** A label of the note, as on 2026-10-22: mono, grey, its count beside it. */
function NoteLabel({ children, count }: { children: React.ReactNode; count?: number }): React.JSX.Element {
  return (
    <span className="flex items-baseline gap-2 font-mono text-small text-[var(--bureau-ink-muted)]">
      {children}
      {count !== undefined && <span className="tabular-nums text-[var(--bureau-ink-faint)]">{count}</span>}
    </span>
  )
}

/** « 16:20 » today, « hier 16:20 », else « 21 oct. 16:20 ». */
function noteDate(iso: string): string {
  const d = new Date(iso)
  const hour = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
  const day = (x: Date): string => x.toDateString()
  const now = new Date()
  if (day(d) === day(now)) return hour
  const y = new Date(now)
  y.setDate(now.getDate() - 1)
  if (day(d) === day(y)) return `${t('mission.yesterday')} ${hour}`
  return `${d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })} ${hour}`
}

/** The newest line, typed on when it arrives. */
function Typed({ text }: { text: string }): React.JSX.Element {
  return <Inline text={useTyped(text)} />
}

/**
 * The text as it is being written: on a change, what it shares with the last version shows at once,
 * the rest arrives a few letters at a time. The first time, and without motion, it shows whole.
 */
function useTyped(text: string): string {
  const [length, setLength] = useState(text.length)
  const last = useRef(text)
  useEffect(() => {
    const before = last.current
    last.current = text
    if (before === text) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return void setLength(text.length)
    let same = 0
    while (same < before.length && same < text.length && before[same] === text[same]) same++
    setLength(same)
    const timer = setInterval(() => {
      setLength((n) => {
        if (n >= text.length) {
          clearInterval(timer)
          return n
        }
        return Math.min(text.length, n + 3)
      })
    }, 16)
    return () => clearInterval(timer)
  }, [text])
  return text.slice(0, length)
}

/** A clock that moves while an agent runs: its time counts up. */
function useNow(running: boolean): number {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    if (!running) return
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [running])
  return now
}
