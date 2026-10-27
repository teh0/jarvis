import { useContext, useEffect, useRef, useState } from 'react'
import { cn } from 'cn'
import type { TicketRow } from '../../../../shared/entities'
import { plainText, shortId } from '../../../../shared/format'
import { t } from '../../../../shared/i18n'
import { focusMissionComposer } from '../../MissionDashboard'
import type { FeedMark } from '../../ChatThread'
import { claimTickets } from '../../ticketClaims'
import { useNow } from '../../useSessionThread'
import { ShellPanel } from '@/components/shell/panelSlot'
import { CheckFilled, Code, ListChecked, Notification, Play, Rocket, Search, Task, Ticket, UserAvatar, X, type LucideIcon } from '@/components/design/icons'
import { missionMarks, type MissionMark } from './marks'
import { BoardBody, BoardHead, CloseButton, HeadButton, LiveStrip, MissionHead, SidePane, stepWord, Tile, TicketLanes, ticketTone, ticketWord, TONE, type BoardView, type MissionSalonProps } from './parts'
import { TicketPanel, type TicketTab } from './ticketPanel'

/** What the salon's right panel holds, one at a time: a ticket's thread, or the board. */
type Pane = { kind: 'ticket'; id: string; tab: ThreadTab; fromBoard: boolean } | { kind: 'board'; view: BoardView }
type ThreadTab = TicketTab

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
  const here = ctx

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
          <BoardHead mission={m} view={pane.view} onPick={(v) => setPane({ kind: 'board', view: v })} right={<CloseButton onClick={() => open(null)} label={t('shell.panel.close')} />} />
          <div className="min-h-0 flex-1 overflow-hidden">
            {pane.view === 'tickets' ? <TicketLanes stacked mission={m} ctx={here} now={now} onOpen={(id, tab) => openTicket(id, tab ?? 'work', true)} /> : <BoardBody view={pane.view} mission={m} asking={asking} ctx={here} events={events} now={now} />}
          </div>
          {pane.view !== 'feed' && <LiveStrip mission={m} events={events} onOpen={() => setPane({ kind: 'board', view: 'feed' })} />}
        </SidePane>
      )}
      {pane?.kind === 'ticket' && (
        <SidePane label={ticket?.title ?? t('shell.panel.ticket')}>
          {ticket ? (
            <TicketPanel
              key={ticket.id}
              mission={m}
              ticket={ticket}
              ctx={here}
              now={now}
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
        !on && 'border-[var(--shell-card-line)]',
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
        <div className="flex w-fit max-w-[min(560px,100%)] min-w-[320px] flex-col gap-3 rounded-card border border-[var(--shell-card-line)] bg-[var(--shell-card)] p-3">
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
