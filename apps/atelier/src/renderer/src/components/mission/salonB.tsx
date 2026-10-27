import { useContext, useEffect, useRef, useState } from 'react'
import { cn } from 'cn'
import type { MissionView, TicketRow } from '../../../../shared/entities'
import type { TrailEvent } from '../../../../shared/trail'
import { plainText, shortId } from '../../../../shared/format'
import { t } from '../../../../shared/i18n'
import { model } from '../../../../shared/templates'
import { AgentsLive, focusMissionComposer, PaneEmpty, StepBar, TicketDemo, TicketDetail, TicketRelease, type Ctx, type PeekTab } from '../../MissionDashboard'
import { AgentNow } from '../../MissionExplorer'
import type { FeedMark } from '../../ChatThread'
import PlanView from '../../PlanView'
import { claimTickets } from '../../ticketClaims'
import { useNow } from '../../useSessionThread'
import { ShellPanel } from '@/components/shell/panelSlot'
import { Prose } from '@/components/design/prose'
import { RelativeTime } from '@/components/design/misc'
import { AuthorAvatar, roleOf } from '@/components/conversation/members'
import { ArrowLeft, CheckFilled, Code, FileText, ListChecked, Notification, Play, Rocket, Search, Task, Ticket, UserAvatar, X, type LucideIcon } from '@/components/design/icons'
import { missionMarks, type MissionMark } from './marks'
import { BoardBody, boardTabs, CloseButton, HeadButton, LiveStrip, MissionHead, SegmentedTabs, SidePane, StateChip, stepWord, Tile, TicketLanes, ticketTone, ticketWord, TONE, type BoardView, type MissionSalonProps } from './parts'

/** What the salon's right panel holds, one at a time: a ticket's thread, or the board. */
type Pane = { kind: 'ticket'; id: string; tab: ThreadTab; fromBoard: boolean } | { kind: 'board'; view: BoardView }
type ThreadTab = 'work' | PeekTab

/**
 * Version B, « le salon de mission »: the mission is a conversation as a discussion is, the whole width. Its head says
 * the title, the state and the progress; under it a chip per ticket with its state's dot. A chip opens the ticket as a
 * thread in the right panel — its state, its step, what it waits on you for and the buttons to answer, its agents —;
 * « Tableau » opens the board there instead (its lanes, the journal, the files, the releases, the note). What the
 * tickets did is told in the conversation at its time: written, sent to a step, waiting on you, shipped. One panel at a
 * time, the shell's included.
 */
export function MissionSalonB({ mission: m, projectName, asking, diff, ctx, events, onStopAll, conversation }: MissionSalonProps): React.JSX.Element {
  const shell = useContext(ShellPanel)
  const [pane, setPane] = useState<Pane | null>(null)
  useEffect(() => setPane(null), [m.id])
  // The shell's panel opening (an agent's thread, a page) takes the place.
  const wasOpen = useRef(shell.open)
  useEffect(() => {
    if (shell.open && !wasOpen.current) setPane(null)
    wasOpen.current = shell.open
  }, [shell.open])
  const open = (p: Pane | null): void => {
    setPane(p)
    if (p) shell.close()
  }
  const openTicket = (id: string, tab: ThreadTab = 'work', fromBoard = false): void => open({ kind: 'ticket', id, tab, fromBoard })
  const now = useNow(m.runs.some((r) => !r.ended_at))
  const [agentFocus, setAgentFocus] = useState<{ id: string; n: number } | null>(null)
  const here: Ctx = { ...ctx, showAgent: (id) => (open({ kind: 'board', view: 'feed' }), setAgentFocus((f) => ({ id, n: (f?.n ?? 0) + 1 }))) }

  // A ticket of this mission named anywhere opens as its thread (ticketClaims.ts).
  const mine = useRef<Set<string>>(new Set())
  mine.current = new Set(m.tickets.map((x) => x.id))
  const openRef = useRef(openTicket)
  openRef.current = openTicket
  useEffect(
    () =>
      claimTickets((id) => {
        if (!mine.current.has(id)) return false
        openRef.current(id, 'ticket')
        return true
      }),
    [],
  )

  // A ticket written is already carded by the conversation (its mission_ticket call): only what came after is told.
  const marks: FeedMark[] = missionMarks(m).filter((x) => x.kind !== 'created').map((mark) => ({ id: mark.id, at: mark.at, node: <MarkLine mark={mark} projectName={projectName} onOpen={(id, tab) => openTicket(id, tab)} /> }))
  const sorted = [...m.tickets].sort((a, b) => (a.position ?? a.number ?? 0) - (b.position ?? b.number ?? 0))
  const ticket = pane?.kind === 'ticket' ? m.tickets.find((x) => x.id === pane.id) : undefined

  return (
    <div className="flex h-full min-h-0 bg-shell-main">
      <div className="flex min-w-0 flex-1 flex-col">
        <MissionHead
          mission={m}
          projectName={projectName}
          asking={asking}
          diff={diff}
          onStopAll={onStopAll}
          onReleases={() => open({ kind: 'board', view: 'releases' })}
          right={<HeadButton icon={Task} label={t('missionSalon.board')} hint={t('missionSalon.boardHint')} on={pane?.kind === 'board'} onClick={() => open(pane?.kind === 'board' ? null : { kind: 'board', view: 'tickets' })} />}
        />
        {sorted.length > 0 && (
          <nav aria-label={t('missionSalon.tickets')} className="flex h-11 shrink-0 items-center gap-1.5 overflow-x-auto border-b border-shell-hairline px-4 [scrollbar-width:none]">
            {sorted.map((x) => (
              <TicketChip key={x.id} ticket={x} projectName={projectName} on={pane?.kind === 'ticket' && pane.id === x.id} onClick={() => (pane?.kind === 'ticket' && pane.id === x.id ? open(null) : openTicket(x.id))} />
            ))}
          </nav>
        )}
        <div className="min-h-0 flex-1">{conversation(marks)}</div>
      </div>
      {pane?.kind === 'board' && (
        <SidePane wide label={t('missionSalon.board')}>
          <header className="flex h-12 shrink-0 items-center gap-2.5 border-b border-shell-hairline pr-2 pl-4">
            <Task className="size-5 shrink-0 text-muted-foreground" />
            <span className="min-w-0 flex-1 truncate text-row font-semibold text-[var(--strong-foreground)]">{t('missionSalon.board')}</span>
            <CloseButton onClick={() => open(null)} label={t('shell.panel.close')} />
          </header>
          <div className="flex shrink-0 px-4 pt-3 pb-1">
            <SegmentedTabs tabs={boardTabs(m)} current={pane.view} onPick={(v) => setPane({ kind: 'board', view: v })} label={t('missionSalon.board')} />
          </div>
          <div className="min-h-0 flex-1 overflow-hidden">
            {pane.view === 'tickets' ? <TicketLanes stacked mission={m} ctx={here} now={now} onOpen={(id, tab) => openTicket(id, tab ?? 'work', true)} /> : <BoardBody view={pane.view} mission={m} asking={asking} ctx={here} events={events} agentFocus={agentFocus} />}
          </div>
          {pane.view !== 'feed' && <LiveStrip mission={m} events={events} onOpen={() => setPane({ kind: 'board', view: 'feed' })} />}
        </SidePane>
      )}
      {pane?.kind === 'ticket' && (
        <SidePane label={ticket?.title ?? t('shell.panel.ticket')}>
          {ticket ? (
            <TicketThread
              key={ticket.id}
              mission={m}
              ticket={ticket}
              ctx={here}
              now={now}
              events={events}
              tab={pane.tab}
              onTab={(tab) => setPane({ ...pane, tab })}
              onClose={() => open(null)}
              onBack={pane.fromBoard ? () => setPane({ kind: 'board', view: 'tickets' }) : undefined}
            />
          ) : (
            <p className="px-4 py-3 text-body text-muted-foreground">{t('mission.ticketGone')}</p>
          )}
        </SidePane>
      )}
    </div>
  )
}

/** A ticket in the head's row: its state's dot, its id in mono, its title; lit while its thread is open. */
function TicketChip({ ticket: x, projectName, on, onClick }: { ticket: TicketRow; projectName: string; on: boolean; onClick: () => void }): React.JSX.Element {
  const tone = ticketTone(x)
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      title={`${shortId(projectName, x.number)} · ${x.title} · ${ticketWord(x)}`}
      className={cn(
        'flex h-7 max-w-[280px] shrink-0 items-center gap-1.5 rounded-full border px-2.5 text-small transition-colors duration-120',
        on ? 'border-[var(--shell-card-line-strong)] bg-shell-selected text-[var(--strong-foreground)]' : 'bg-[var(--shell-card)] text-[var(--reading-foreground)] hover:bg-[color-mix(in_oklab,var(--shell-card),white_5%)]',
        !on && (tone === 'attention' ? 'border-[color-mix(in_oklab,var(--state-attention)_50%,var(--shell-card-line))]' : 'border-[var(--shell-card-line)]'),
        x.status === 'dropped' && 'line-through opacity-70',
      )}
    >
      <i aria-hidden className={cn('block size-2 shrink-0 rounded-full', tone === 'active' && 'animate-pulse motion-reduce:animate-none')} style={{ background: tone === 'neutral' ? 'var(--shell-card-line-strong)' : TONE[tone] }} />
      <span className="shrink-0 font-mono text-[var(--shell-card-meta)]">{shortId(projectName, x.number)}</span>
      <span className="min-w-0 truncate">{x.title}</span>
    </button>
  )
}

const HOUR = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' })
const STEP_ICON: Record<string, LucideIcon> = { plan: ListChecked, code: Code, review: Search, demo: Play, test: UserAvatar, release: Rocket }

/**
 * A moment of the mission in its conversation, as Discord's system messages: an icon in the avatar's gutter, one line
 * of meta ink — the ticket's id a link to its thread —, the hour. What waits on you is a card instead, amber, with its
 * one action.
 */
function MarkLine({ mark, projectName, onOpen }: { mark: MissionMark; projectName: string; onOpen: (id: string, tab?: ThreadTab) => void }): React.JSX.Element {
  const hour = HOUR.format(new Date(mark.at))
  if (mark.kind === 'waiting') {
    const x = mark.ticket
    const id = shortId(projectName, x.number)
    const kind = x.wait_kind || 'question'
    return (
      <div className="pr-4 pl-[72px]">
        <div className="flex w-fit max-w-[min(560px,100%)] min-w-[320px] flex-col gap-3 rounded-card border border-[color-mix(in_oklab,var(--state-attention)_45%,var(--shell-card-line))] bg-[var(--shell-card)] p-3">
          <span className="flex min-w-0 items-center gap-3">
            <Tile color="var(--state-attention)" icon={Notification} size={36} />
            <span className="flex min-w-0 flex-col">
              <span className="truncate text-row font-semibold text-[var(--strong-foreground)]">{t('missionSalon.mark.waiting', { id, what: ticketWord(x) })}</span>
              <span className="truncate text-small text-[var(--shell-card-meta)]">{x.title}</span>
            </span>
          </span>
          {x.wait_text && <p className="line-clamp-3 text-body text-[var(--reading-foreground)]">{plainText(x.wait_text)}</p>}
          <span className="flex items-center gap-2">
            <Action tone="attention" onClick={(e) => (kind === 'question' ? focusMissionComposer(e.currentTarget) : onOpen(x.id, kind === 'test' ? 'demo' : 'release'))}>
              {t(kind === 'test' ? 'missionSalon.ticket.test' : kind === 'release' ? 'missionSalon.ticket.release' : 'missionSalon.ticket.answer')}
            </Action>
            <Action onClick={() => onOpen(x.id)}>{t('missionSalon.mark.open')}</Action>
            <span className="flex-1" />
            <span className="text-small text-[var(--shell-card-meta)]">{hour}</span>
          </span>
        </div>
      </div>
    )
  }
  const icon: LucideIcon = mark.kind === 'go' ? Rocket : mark.kind === 'done' || mark.kind === 'shipped' ? CheckFilled : mark.kind === 'dropped' ? X : mark.kind === 'step' ? (STEP_ICON[mark.step] ?? Task) : Ticket
  const color = mark.kind === 'done' || mark.kind === 'shipped' ? 'var(--state-success)' : mark.kind === 'step' || mark.kind === 'go' ? 'var(--state-active)' : mark.kind === 'created' ? 'var(--viz-1)' : 'var(--state-neutral)'
  const ticket = 'ticket' in mark ? mark.ticket : null
  const id = ticket ? shortId(projectName, ticket.number) : ''
  const words =
    mark.kind === 'go' ? t('missionSalon.mark.go')
    : mark.kind === 'done' ? t('missionSalon.mark.done')
    : mark.kind === 'step' ? t('missionSalon.mark.step', { id, step: stepWord(mark.step) })
    : t(`missionSalon.mark.${mark.kind}`, { id })
  // The id inside the words, a link to its thread.
  const [before, after] = id ? words.split(id) : [words, undefined]
  return (
    <div className="relative flex min-h-6 items-center pr-4 pl-[72px] text-body">
      <span className="absolute top-0 left-4 flex h-6 w-10 items-center justify-center" style={{ color }} aria-hidden>
        {(() => {
          const Icon = icon
          return <Icon className="size-4" />
        })()}
      </span>
      <span className="min-w-0 truncate text-[var(--shell-card-meta)]">
        {before}
        {ticket && after !== undefined && (
          <>
            <button type="button" onClick={() => onOpen(ticket.id)} className="font-medium text-[var(--strong-foreground)] hover:underline">
              {id}
            </button>
            {after}
          </>
        )}
        {ticket && (mark.kind === 'created' || mark.kind === 'shipped' || mark.kind === 'dropped') && <span className="text-[var(--reading-foreground)]"> · {ticket.title}</span>}
        {ticket && mark.kind === 'dropped' && ticket.drop_reason && <span> · {plainText(ticket.drop_reason)}</span>}
        <span className="ml-2 text-small">{hour}</span>
      </span>
    </div>
  )
}

/** A rounded button of a card or a thread: quiet, amber for the one that answers what waits, filled for the decision. */
function Action({ tone = 'quiet', onClick, title, children }: { tone?: 'quiet' | 'attention' | 'primary'; onClick: (e: React.MouseEvent<HTMLButtonElement>) => void; title?: string; children: React.ReactNode }): React.JSX.Element {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className={cn(
        'h-8 shrink-0 rounded-control px-3 text-body font-medium transition-colors duration-120',
        tone === 'attention' && 'bg-[color-mix(in_oklab,var(--state-attention)_20%,transparent)] text-state-attention-text hover:bg-[color-mix(in_oklab,var(--state-attention)_30%,transparent)]',
        tone === 'primary' && 'bg-[var(--state-active)] text-[var(--strong-foreground)] hover:bg-[color-mix(in_oklab,var(--state-active),black_12%)]',
        tone === 'quiet' && 'border border-[var(--shell-card-line)] bg-shell-raised text-[var(--reading-foreground)] hover:border-[var(--shell-card-line-strong)] hover:text-[var(--strong-foreground)]',
      )}
    >
      {children}
    </button>
  )
}

const THREAD_ICON: Record<ThreadTab, LucideIcon> = { work: UserAvatar, ticket: FileText, plan: ListChecked, demo: Play, release: Rocket }

/**
 * A ticket's thread (GLOSSARY.md, « Fil »): its id and title, its state and step; what it waits on you for, with the
 * buttons that answer it — « Tester » opens its demo, « C'est bon » tells me to merge, « Ça ne va pas… » goes to the
 * box —; its steps; who works on it now; then its agents, the ticket itself, its plan, its demo and its release.
 */
function TicketThread({ mission: m, ticket: x, ctx, now, events, tab, onTab, onClose, onBack }: { mission: MissionView; ticket: TicketRow; ctx: Ctx; now: number; events: TrailEvent[]; tab: ThreadTab; onTab: (t: ThreadTab) => void; onClose: () => void; onBack?: () => void }): React.JSX.Element {
  const id = shortId(ctx.projectName, x.number)
  const tone = ticketTone(x)
  const kind = x.wait_kind || 'question'
  const run = m.runs.filter((r) => r.ticket === x.id && !r.ended_at && !r.parent).at(-1)
  const step = x.step || run?.step || ''
  const tabs = (['work', 'ticket', 'plan', 'demo', 'release'] as const).map((k) => ({ id: k, name: t(`missionSalon.ticket.tabs.${k}`), icon: THREAD_ICON[k] }))
  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex shrink-0 flex-col gap-3 border-b border-shell-hairline pt-3 pr-2 pb-4 pl-4">
        <div className="flex min-w-0 items-start gap-3">
          <Tile color={TONE[tone]} icon={Ticket} size={36} />
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="flex min-w-0 items-center gap-2 text-small text-[var(--shell-card-meta)]">
              {onBack && (
                <button type="button" onClick={onBack} className="-ml-1 flex h-5 items-center gap-1 rounded-[6px] px-1 text-[var(--reading-foreground)] transition-colors duration-120 hover:bg-shell-hover hover:text-[var(--strong-foreground)]">
                  <ArrowLeft className="size-3.5" />
                  {t('missionSalon.ticket.back')}
                </button>
              )}
              <span className="font-mono">{id}</span>
              <span>·</span>
              <span className="truncate">{model(x.type).name}</span>
            </span>
            <h2 className="line-clamp-2 text-salon font-semibold text-[var(--strong-foreground)]" title={x.title}>
              {x.title}
            </h2>
          </div>
          <CloseButton onClick={onClose} label={t('missionSalon.ticket.close')} />
        </div>
        <div className="flex min-w-0 items-center gap-2 pr-2">
          <StateChip tone={tone}>{ticketWord(x)}</StateChip>
          {step && x.status !== 'shipped' && <span className="text-small text-[var(--shell-card-meta)]">{t('missionSalon.ticket.step', { step: stepWord(step) })}</span>}
          <span className="flex-1" />
          <RelativeTime date={x.updated_at} className="text-small text-[var(--shell-card-meta)]" />
        </div>
        {x.status === 'waiting' && (
          <div className="mr-2 flex flex-col gap-3 rounded-card border border-[color-mix(in_oklab,var(--state-attention)_45%,var(--shell-card-line))] bg-[var(--shell-card)] p-3">
            <span className="flex min-w-0 items-center gap-2.5">
              <Tile color="var(--state-attention)" icon={Notification} size={28} />
              <span className="text-row font-semibold text-state-attention-text">{t('missionSalon.ticket.waits', { what: ticketWord(x) })}</span>
            </span>
            {x.wait_text && (
              <div className="max-h-[132px] overflow-y-auto text-body text-[var(--reading-foreground)]">
                <Prose text={x.wait_text} />
              </div>
            )}
            <span className="flex flex-wrap items-center gap-2">
              {kind === 'test' && (
                <>
                  <Action tone="attention" onClick={() => onTab('demo')}>{t('missionSalon.ticket.test')}</Action>
                  <span className="flex-1" />
                  <Action onClick={(e) => focusMissionComposer(e.currentTarget)} title={t('missionSalon.ticket.notOkHint')}>{t('missionSalon.ticket.notOk')}</Action>
                  {ctx.say && <Action tone="primary" onClick={() => ctx.say?.(t('mission.action.ok', { id }))} title={t('missionSalon.ticket.okHint')}>{t('missionSalon.ticket.ok')}</Action>}
                </>
              )}
              {kind === 'release' && <Action tone="attention" onClick={() => onTab('release')}>{t('missionSalon.ticket.release')}</Action>}
              {kind === 'question' && <Action tone="attention" onClick={(e) => focusMissionComposer(e.currentTarget)}>{t('missionSalon.ticket.answer')}</Action>}
            </span>
          </div>
        )}
        <div className="pr-2">
          <StepBar ticket={x} runs={m.runs} now={now} />
        </div>
        {run && (
          <span className="flex min-w-0 items-center gap-2 pr-2 text-small text-[var(--reading-foreground)]">
            <AuthorAvatar author={{ kind: 'agent', role: roleOf(run.agent) }} size={20} />
            <span className="shrink-0 font-medium">{t('missionSalon.ticket.now')}</span>
            <span className="flex min-w-0 items-center gap-1.5 text-[var(--shell-card-meta)]">
              <AgentNow run={run} ctx={ctx} now={now} step={step} />
            </span>
          </span>
        )}
      </header>
      <div className="flex shrink-0 px-4 pt-3 pb-1">
        <SegmentedTabs tabs={tabs} current={tab} onPick={onTab} label={x.title} />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {tab === 'work' && <AgentsLive mission={m} ctx={ctx} events={events} ticket={x.id} />}
        {tab === 'ticket' && <TicketDetail ticket={x} />}
        {tab === 'plan' && (x.plan?.trim() ? <PlanView text={x.plan} document={<div className="px-5 py-4"><Prose text={x.plan} /></div>} /> : <PaneEmpty text={t('mission.peek.noPlan')} />)}
        {tab === 'demo' && <TicketDemo ticket={x} ctx={ctx} decision={false} />}
        {tab === 'release' && <TicketRelease ticket={x} runs={m.runs} ctx={ctx} mission={m} />}
      </div>
    </div>
  )
}

