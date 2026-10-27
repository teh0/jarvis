import { useEffect, useState } from 'react'
import { cn } from 'cn'
import { TICKET_STEPS, type MissionView, type TicketRow } from '../../../../shared/entities'
import type { TrailEvent } from '../../../../shared/trail'
import { formatDuration, plainText, shortId } from '../../../../shared/format'
import { t, type MessageKey } from '../../../../shared/i18n'
import { focusMissionComposer, MissionDashboard, type Ctx, type PeekTab } from '../../MissionDashboard'
import { missionId, missionState, StopAll } from '@/components/bureau/missionHeader'
import { Dot, useAgentNow, type FeedMark } from '../../ChatThread'
import { RelativeTime } from '@/components/design/misc'
import { Copy, FolderOpen, GitBranch, InfoIcon, Rocket, Task, Ticket, X, type LucideIcon } from '@/components/design/icons'
import { MemberList } from './ticketPanel'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { roleName, roleOf } from '@/components/conversation/members'
import { PlainTabs } from '@/components/design/plainTabs'

export { PlainTabs }

/**
 * The pieces both proposals of a mission's salon are built from (GLOSSARY.md, « L'écran »): its 48 px head, its state
 * in a chip, its progress, its details behind a button, the segmented tabs of its board, the board's lanes and their
 * ticket cards, the live strip, a panel's frame. Rounded, a card one step lighter than its ground with its whole
 * hairline, its kind in a tinted tile — never a rail at its side.
 */

export type Tone = 'attention' | 'active' | 'success' | 'neutral'
export const TONE: Record<Tone, string> = { attention: 'var(--state-attention)', active: 'var(--state-active)', success: 'var(--state-success)', neutral: 'var(--state-neutral)' }
const TONE_TEXT: Record<Tone, string> = { attention: 'text-state-attention-text', active: 'text-state-active-text', success: 'text-state-success-text', neutral: 'text-[var(--shell-card-meta)]' }

/** A ticket's tone: amber when it waits on you, blue at work, green shipped, grey otherwise. */
export function ticketTone(x: TicketRow): Tone {
  return x.status === 'waiting' ? 'attention' : x.status === 'running' ? 'active' : x.status === 'shipped' ? 'success' : 'neutral'
}
/** A ticket's state in one word: what it waits for when it waits on you. */
export function ticketWord(x: TicketRow): string {
  return x.status === 'waiting' ? t(`mission.wait.${x.wait_kind || 'question'}` as MessageKey) : t(`mission.ticketState.${x.status || 'upcoming'}` as MessageKey)
}
export const stepWord = (step: string): string => t(`mission.step.${step}` as MessageKey)

/** A word in a rounded chip of its tone: a dot, the word. */
export function StateChip({ tone, children, className }: { tone: Tone; children: React.ReactNode; className?: string }): React.JSX.Element {
  return (
    <span className={cn('inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-small font-medium whitespace-nowrap', TONE_TEXT[tone], className)} style={{ background: `color-mix(in oklab, ${TONE[tone]} 15%, transparent)` }}>
      <i aria-hidden className="block size-1.5 rounded-full" style={{ background: TONE[tone] }} />
      {children}
    </span>
  )
}

/** A tile tinted with its colour, the icon in that colour: what kind a card is. */
export function Tile({ color, icon: Icon, size = 32 }: { color: string; icon: LucideIcon; size?: number }): React.JSX.Element {
  return (
    <span className="grid shrink-0 place-items-center rounded-[10px]" style={{ width: size, height: size, background: `color-mix(in oklab, ${color} 16%, transparent)`, color }}>
      <Icon className={size >= 32 ? 'size-[18px]' : 'size-4'} />
    </span>
  )
}

/** The mission's progress: a dot per ticket kept in its state's colour, then « 2/5 livrés ». */
export function MissionProgress({ tickets }: { tickets: TicketRow[] }): React.JSX.Element | null {
  const kept = [...tickets].filter((x) => x.status !== 'dropped').sort((a, b) => (a.position ?? a.number ?? 0) - (b.position ?? b.number ?? 0))
  if (kept.length === 0) return null
  const shipped = kept.filter((x) => x.status === 'shipped').length
  return (
    <span className="flex min-w-0 shrink-0 items-center gap-2" title={t('bureau.shipped', { shipped, total: kept.length })}>
      <span className="flex items-center gap-1" aria-hidden>
        {kept.slice(0, 16).map((x) => (
          <i key={x.id} className="block size-2 rounded-full" style={{ background: ticketTone(x) === 'neutral' ? 'var(--shell-card-line-strong)' : TONE[ticketTone(x)] }} />
        ))}
      </span>
      <span className="font-mono text-small text-[var(--shell-card-meta)] tabular-nums">{t('mission.shipped', { shipped, total: kept.length })}</span>
    </span>
  )
}

/** A round button of the head: its icon, its word when there is room; lit while what it opens is open. */
export function HeadButton({ icon: Icon, label, on = false, onClick, hint }: { icon: LucideIcon; label?: string; on?: boolean; onClick?: () => void; hint?: string }): React.JSX.Element {
  return (
    <button
      type="button"
      onClick={onClick}
      title={hint ?? label}
      aria-label={hint ?? label}
      aria-pressed={on}
      className={cn(
        'flex h-8 shrink-0 items-center gap-1.5 rounded-control text-body font-medium transition-colors duration-120',
        label ? 'px-2.5' : 'w-8 justify-center',
        on ? 'bg-shell-selected text-[var(--strong-foreground)]' : 'text-muted-foreground hover:bg-shell-hover hover:text-[var(--strong-foreground)]',
      )}
    >
      <Icon className="size-[18px] shrink-0" />
      {label && <span>{label}</span>}
    </button>
  )
}

/**
 * The head of a mission's salon, 48 px as the shell's other heads: the rocket, its title, its state in a chip, its
 * progress; at the right what the version adds, « Tout arrêter » while something runs, and its details behind a button.
 */
export function MissionHead({
  mission: m,
  projectName,
  asking,
  diff,
  onStopAll,
  onReleases,
  right,
}: {
  mission: MissionView
  projectName: string
  asking: boolean
  diff: { plus: number; minus: number } | null
  onStopAll?: () => void
  onReleases: () => void
  right?: React.ReactNode
}): React.JSX.Element {
  const state = missionState(m, asking)
  const running = m.runs.some((r) => !r.ended_at) || m.tickets.some((x) => x.status === 'running')
  const tone: Tone = state.attention ? 'attention' : running ? 'active' : m.status === 'done' ? 'success' : 'neutral'
  const title = m.title || t('mission.untitled')
  return (
    <header className="flex h-12 shrink-0 items-center gap-3 border-b border-shell-hairline pr-2 pl-4 select-none">
      <Rocket className="size-5 shrink-0 text-muted-foreground" />
      <h1 className="min-w-0 shrink truncate text-row font-semibold text-[var(--strong-foreground)]" title={title}>
        {title}
      </h1>
      <StateChip tone={tone}>{state.word}</StateChip>
      <MissionProgress tickets={m.tickets} />
      <span className="min-w-0 flex-1" />
      {right}
      {onStopAll && running && <StopAll onStop={onStopAll} />}
      <MissionDetails mission={m} projectName={projectName} diff={diff} onReleases={onReleases} />
    </header>
  )
}

/** What the old head said in a line, behind a button: the mission's id, its branch (copied), its folder (opened), its diff. */
function MissionDetails({ mission: m, projectName, diff, onReleases }: { mission: MissionView; projectName: string; diff: { plus: number; minus: number } | null; onReleases: () => void }): React.JSX.Element {
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), 1500)
    return () => clearTimeout(timer)
  }, [copied])
  const tree = (m.folder ?? '').split('/').filter(Boolean).pop() ?? ''
  const row = 'flex min-h-9 min-w-0 items-center gap-3 rounded-control px-2'
  const label = 'w-24 shrink-0 text-small text-[var(--shell-card-meta)]'
  const act = 'grid size-7 shrink-0 place-items-center rounded-control text-muted-foreground transition-colors duration-120 hover:bg-shell-hover hover:text-[var(--strong-foreground)]'
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" title={t('missionSalon.details.button')} aria-label={t('missionSalon.details.button')} className="grid size-8 shrink-0 place-items-center rounded-control text-muted-foreground transition-colors duration-120 outline-none hover:bg-shell-hover hover:text-[var(--strong-foreground)] data-[state=open]:bg-shell-selected data-[state=open]:text-[var(--strong-foreground)]">
          <InfoIcon className="size-[18px]" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" sideOffset={6} className="w-[360px] rounded-card p-2">
        <div className={row}>
          <span className={label}>{t('missionSalon.details.id')}</span>
          <span className="min-w-0 flex-1 truncate font-mono text-small text-[var(--strong-foreground)]">{missionId(projectName, m.number)}</span>
        </div>
        {m.branch ? (
          <div className={row}>
            <span className={label}>{t('missionSalon.details.branch')}</span>
            <GitBranch className="size-3.5 shrink-0 text-muted-foreground" />
            <span className="min-w-0 flex-1 truncate font-mono text-small text-[var(--strong-foreground)]" title={m.branch}>{copied ? t('missionSalon.details.copied') : m.branch}</span>
            <button type="button" className={act} title={t('missionSalon.details.copy')} aria-label={t('missionSalon.details.copy')} onClick={() => (window.atelier.copyToClipboard(m.branch ?? ''), setCopied(true))}>
              <Copy className="size-3.5" />
            </button>
          </div>
        ) : (
          <p className="px-2 py-2 text-small text-[var(--shell-card-meta)]">{t('missionSalon.details.noBranch')}</p>
        )}
        {tree && (
          <div className={row}>
            <span className={label}>{t('missionSalon.details.folder')}</span>
            <span className="min-w-0 flex-1 truncate font-mono text-small text-[var(--strong-foreground)]" title={m.folder}>{tree}</span>
            <button type="button" className={act} title={t('missionSalon.details.reveal')} aria-label={t('missionSalon.details.reveal')} onClick={() => window.atelier.revealInFinder(m.folder ?? '')}>
              <FolderOpen className="size-3.5" />
            </button>
          </div>
        )}
        {diff && (diff.plus > 0 || diff.minus > 0) && (
          <div className={row}>
            <span className={label}>{t('missionSalon.details.diff')}</span>
            <span className="font-mono text-small tabular-nums">
              <span className="text-diff-add-text">+{diff.plus}</span> <span className="text-diff-remove-text">−{diff.minus}</span>
            </span>
          </div>
        )}
        <div className="mt-1 border-t border-shell-hairline pt-1">
          <button type="button" onClick={onReleases} className={cn(row, 'w-full text-left text-body text-[var(--reading-foreground)] transition-colors duration-120 hover:bg-shell-hover hover:text-[var(--strong-foreground)]')}>
            <Rocket className="size-4 shrink-0 text-muted-foreground" />
            {t('missionSalon.details.releases')}
          </button>
        </div>
      </PopoverContent>
    </Popover>
  )
}

/** The board's head, as Discord's Friends header: its icon and name, a hairline, the tabs; what closes it at the right. */
export function BoardHead({ mission: m, view, onPick, right }: { mission: MissionView; view: BoardView | null; onPick: (v: BoardView) => void; right?: React.ReactNode }): React.JSX.Element {
  return (
    <header className="flex h-12 shrink-0 items-center gap-3 border-b border-shell-hairline pr-2 pl-4">
      <span className="flex shrink-0 items-center gap-2 text-row font-semibold text-[var(--strong-foreground)]">
        <Task className="size-5 text-muted-foreground" />
        {t('missionSalon.board')}
      </span>
      <i aria-hidden className="h-6 w-px shrink-0 bg-shell-hairline" />
      <PlainTabs tabs={boardTabs(m)} current={view} onPick={onPick} label={t('missionSalon.board')} className="flex-1" />
      {right}
    </header>
  )
}

/** The board's views: its tickets, the journal, the files, the releases, the note. */
export type BoardView = 'tickets' | 'feed' | 'files' | 'releases' | 'note'
export function boardTabs(m: MissionView): { id: BoardView; name: string; count?: number }[] {
  return (['tickets', 'feed', 'files', 'releases', 'note'] as const).map((id) => ({ id, name: t(`missionSalon.tabs.${id}`), count: id === 'tickets' ? m.tickets.length : undefined }))
}

/** One of the board's views other than the tickets: the agents as a member list, else the dashboard's own. */
export function BoardBody({ view, mission, asking, ctx, events, now }: { view: Exclude<BoardView, 'tickets'>; mission: MissionView; asking: boolean; ctx: Ctx; events: TrailEvent[]; now: number }): React.JSX.Element {
  if (view === 'feed')
    return (
      <div className="h-full overflow-y-auto">
        <MemberList mission={mission} ctx={ctx} now={now} />
      </div>
    )
  return <MissionDashboard view={view} mission={mission} asking={asking} ctx={ctx} events={events} />
}

/** The lanes, in the order a ticket goes through them. */
const LANES = ['upcoming', 'running', 'waiting', 'shipped'] as const
const LANE_TONE: Record<(typeof LANES)[number], Tone> = { upcoming: 'neutral', running: 'active', waiting: 'attention', shipped: 'success' }
export const laneOf = (x: TicketRow): (typeof LANES)[number] => (x.status === 'running' || x.status === 'waiting' || x.status === 'shipped' ? x.status : 'upcoming')
/** The tickets in the board's order: by lane, then by number. */
export const boardOrder = (m: MissionView): TicketRow[] => LANES.flatMap((l) => m.tickets.filter((x) => laneOf(x) === l).sort((a, b) => (a.number ?? 0) - (b.number ?? 0)))

/**
 * The mission's tickets in four rounded lanes — to come, at work, waiting on you, shipped —, each a well one step
 * darker than the salon with its name and count, the tickets as cards standing out of it. Side by side; `stacked`, one
 * under the other (a panel's width).
 */
export function TicketLanes({ mission: m, ctx, now, onOpen, selected = '', stacked = false }: { mission: MissionView; ctx: Ctx; now: number; onOpen: (id: string, tab?: PeekTab) => void; selected?: string; stacked?: boolean }): React.JSX.Element {
  if (m.tickets.length === 0) return <p className="px-4 py-4 text-body text-muted-foreground">{t('mission.noTickets')}</p>
  return (
    <div className={cn('h-full min-h-0', stacked ? 'flex flex-col gap-3 overflow-y-auto p-4' : 'grid auto-cols-[minmax(260px,1fr)] grid-flow-col items-start gap-3 overflow-x-auto p-4')}>
      {LANES.map((lane) => {
        const list = m.tickets.filter((x) => laneOf(x) === lane).sort((a, b) => (a.number ?? 0) - (b.number ?? 0))
        if (stacked && list.length === 0) return null
        return (
          <section key={lane} aria-label={t(`mission.home.group.${lane}`)} className={cn('flex min-w-0 flex-col rounded-card border border-shell-hairline bg-shell-side p-2', !stacked && 'max-h-full min-h-0')}>
            <h3 className="flex h-8 shrink-0 items-center gap-2 px-1.5 text-body font-semibold text-[var(--strong-foreground)]">
              <i aria-hidden className="block size-2 rounded-full" style={{ background: LANE_TONE[lane] === 'neutral' ? 'var(--shell-card-line-strong)' : TONE[LANE_TONE[lane]] }} />
              {t(`mission.home.group.${lane}`)}
              <span className="font-mono text-small font-normal text-[var(--shell-card-meta)] tabular-nums">{list.length}</span>
            </h3>
            <div className={cn('flex flex-col gap-2', !stacked && 'min-h-0 flex-1 overflow-y-auto')}>
              {list.map((x) => (
                <TicketTile key={x.id} ticket={x} mission={m} ctx={ctx} now={now} selected={x.id === selected} onOpen={(tab) => onOpen(x.id, tab)} />
              ))}
              {list.length === 0 && <p className="px-1.5 pb-1 text-small text-[var(--shell-card-meta)]">{t('missionSalon.laneEmpty')}</p>}
            </div>
          </section>
        )
      })}
    </div>
  )
}

/**
 * A ticket as a card: its tile tinted with its state, its id and age in mono, its title; in grey what its agent does
 * now, what it waits for or its demo's count; at the foot its six steps and its state, and the one action when it
 * waits on you.
 */
function TicketTile({ ticket: x, mission: m, ctx, now, selected, onOpen }: { ticket: TicketRow; mission: MissionView; ctx: Ctx; now: number; selected: boolean; onOpen: (tab?: PeekTab) => void }): React.JSX.Element {
  const tone = ticketTone(x)
  const waiting = x.status === 'waiting'
  const kind = x.wait_kind || 'question'
  const run = m.runs.filter((r) => r.ticket === x.id && !r.ended_at && !r.parent).at(-1)
  const facts = waiting ? (
    <span className="min-w-0 truncate">{x.wait_text ? plainText(x.wait_text) : ticketWord(x)}</span>
  ) : run ? (
    <RunFacts run={run} ctx={ctx} now={now} step={x.step || run.step} />
  ) : x.demo ? (
    <span className="min-w-0 truncate">{t('mission.demoBadge', { ok: x.demo.ok, total: x.demo.total })}</span>
  ) : x.status === 'dropped' && x.drop_reason ? (
    <span className="min-w-0 truncate">{plainText(x.drop_reason)}</span>
  ) : null
  return (
    <article
      className={cn(
        'flex min-w-0 shrink-0 flex-col rounded-card border bg-[var(--shell-card)] transition-colors duration-120 hover:bg-[color-mix(in_oklab,var(--shell-card),white_4%)]',
        selected ? 'border-[var(--shell-card-line-strong)]' : 'border-[var(--shell-card-line)]',
      )}
    >
      <button type="button" onClick={() => onOpen()} className="flex min-w-0 flex-col gap-2 px-3 pt-3 pb-2.5 text-left outline-none">
        <span className="flex min-w-0 items-center gap-2.5">
          <Tile color={TONE[tone]} icon={Ticket} size={28} />
          <span className="min-w-0 flex-1 truncate font-mono text-small text-[var(--shell-card-meta)]">{shortId(ctx.projectName, x.number)}</span>
          <RelativeTime date={x.updated_at} className="text-small text-[var(--shell-card-meta)]" />
        </span>
        <span className={cn('line-clamp-2 text-row font-medium', x.status === 'dropped' ? 'text-[var(--shell-card-meta)] line-through' : 'text-[var(--strong-foreground)]')}>{x.title}</span>
        {facts && <span className="flex min-w-0 items-center gap-1.5 text-small text-[var(--shell-card-meta)]">{facts}</span>}
      </button>
      <span className="flex min-h-10 min-w-0 items-center gap-2 border-t border-[var(--shell-card-line)] px-3 py-1.5">
        <Steps ticket={x} />
        <span className={cn('min-w-0 truncate text-small font-medium', TONE_TEXT[tone])}>{ticketWord(x)}</span>
        <span className="flex-1" />
        {waiting && (
          <button
            type="button"
            onClick={(e) => (kind === 'test' ? onOpen('demo') : kind === 'release' ? onOpen('release') : focusMissionComposer(e.currentTarget))}
            className="h-7 shrink-0 rounded-control bg-[color-mix(in_oklab,var(--state-attention)_18%,transparent)] px-2.5 text-small font-medium text-state-attention-text transition-colors duration-120 hover:bg-[color-mix(in_oklab,var(--state-attention)_28%,transparent)]"
          >
            {t(kind === 'test' ? 'missionSalon.ticket.test' : kind === 'release' ? 'missionSalon.ticket.release' : 'missionSalon.ticket.answer')}
          </button>
        )}
      </span>
    </article>
  )
}

/** The agent at work on a card, in Geist: its step, what it does now, for how long. */
function RunFacts({ run, ctx, now, step }: { run: MissionView['runs'][number]; ctx: Ctx; now: number; step: string }): React.JSX.Element {
  const doing = useAgentNow(ctx.chatKey, ctx.project, ctx.cwd, run.id, true)
  return (
    <>
      {step && <span className="shrink-0">{stepWord(step)}</span>}
      {step && <span aria-hidden>·</span>}
      <span className="min-w-0 truncate">{doing.text || run.description}</span>
      <span className="shrink-0 tabular-nums">{formatDuration(Math.max(0, now - Date.parse(run.started_at)))}</span>
    </>
  )
}

/** A ticket's six steps in dots: passed in the meta ink, the current one in its tone, the rest unlit. */
export function Steps({ ticket: x }: { ticket: TicketRow }): React.JSX.Element {
  const at = x.step ? TICKET_STEPS.indexOf(x.step) : -1
  const tone = ticketTone(x)
  return (
    <span className="flex shrink-0 items-center gap-1" aria-hidden>
      {TICKET_STEPS.map((step, i) => {
        const done = x.status === 'shipped' || (i < at && x.status !== 'upcoming')
        const current = x.status !== 'shipped' && i === at && (x.status === 'running' || x.status === 'waiting')
        return <i key={step} className="block size-1.5 rounded-full" style={{ background: done ? 'var(--shell-card-meta)' : current ? TONE[tone] : 'var(--shell-card-line-strong)' }} />
      })}
    </span>
  )
}

/**
 * « En direct », a quiet strip at the foot: the agent at work and what it does beside a dot that breathes, or when the
 * mission last moved; a click opens the journal.
 */
export function LiveStrip({ mission: m, events, onOpen }: { mission: MissionView; events: TrailEvent[]; onOpen: () => void }): React.JSX.Element {
  const running = m.runs.filter((r) => !r.ended_at).sort((a, b) => b.started_at.localeCompare(a.started_at))
  const mine = events.filter((e) => !e.session || e.session === m.session)
  const last = mine.at(-1)
  const hour = (n: number): string => new Date(n).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
  return (
    <button type="button" onClick={onOpen} title={t('missionSalon.live.open')} className="flex h-9 w-full shrink-0 items-center gap-2 border-t border-shell-hairline px-4 text-left text-small transition-colors duration-120 hover:bg-shell-hover">
      {running.length > 0 ? <Dot state="active" className="animate-pulse motion-reduce:animate-none" /> : <i aria-hidden className="block size-1.5 rounded-full bg-[var(--shell-card-line-strong)]" />}
      <span className="shrink-0 font-medium text-[var(--reading-foreground)]">{t('mission.live.title')}</span>
      <span className="min-w-0 truncate text-[var(--shell-card-meta)]">
        {running.length > 0 ? `${roleName(roleOf(running[0].agent))} · ${running[0].description}${running.length > 1 ? ` · ${t('mission.live.more', { count: running.length - 1 })}` : ''}` : last ? t('mission.details.quiet', { at: hour(last.at) }) : t('mission.live.idle')}
      </span>
    </button>
  )
}

/** A panel at the salon's right, as the shell's: its own width, a hairline at its left. */
export function SidePane({ wide = false, children, label }: { wide?: boolean; children: React.ReactNode; label: string }): React.JSX.Element {
  return (
    <aside aria-label={label} className={cn('flex shrink-0 flex-col border-l border-shell-hairline bg-shell-main', wide ? 'w-[min(680px,52%)]' : 'w-[min(520px,44%)]')}>
      {children}
    </aside>
  )
}

/** A panel's × . */
export function CloseButton({ onClick, label }: { onClick: () => void; label: string }): React.JSX.Element {
  return (
    <button type="button" onClick={onClick} title={label} aria-label={label} className="grid size-8 shrink-0 place-items-center rounded-control text-muted-foreground transition-colors duration-120 hover:bg-shell-hover hover:text-[var(--strong-foreground)]">
      <X className="size-4" />
    </button>
  )
}

/** What both versions of a mission's salon are given by the conversation's host (Chat.tsx). */
export type MissionSalonProps = {
  mission: MissionView
  projectName: string
  /** a question of the brain waits on you */
  asking: boolean
  diff: { plus: number; minus: number } | null
  ctx: Ctx
  events: TrailEvent[]
  onStopAll?: () => void
  /** the conversation, with what happened beside the words set in it */
  conversation: (marks?: FeedMark[]) => React.ReactNode
}
