import { cn } from 'cn'
import { TICKET_STEPS, type MissionView, type RunRow, type TicketRow } from '../../../../shared/entities'
import { formatDuration, plainText, relativeTime, shortId } from '../../../../shared/format'
import { t, type MessageKey } from '../../../../shared/i18n'
import { model } from '../../../../shared/templates'
import { focusMissionComposer, PaneEmpty, TicketDemo, TicketDetail, TicketRelease, type Ctx, type PeekTab } from '../../MissionDashboard'
import { useAgentNow } from '../../ChatThread'
import PlanView from '../../PlanView'
import { desktopSurface } from '@/components/bureau/windows'
import { Prose } from '@/components/design/prose'
import { ArrowLeft, ChevronDown, ChevronUpIcon } from '@/components/design/icons'
import { AuthorAvatar, authorColor, roleName, roleOf } from '@/components/conversation/members'
import { CloseButton, PlainTabs, StateChip, stepWord, ticketTone, ticketWord, TONE } from './parts'

/** « il y a 2 j », « à l'instant »: a time in words, in Geist. */
export function ago(date: string | number, now = Date.now()): string {
  const r = relativeTime(date, now)
  return r === t('format.justNow') ? r : t('missionSalon.ago', { time: r })
}

/** What a ticket's panel shows under its tabs: its agents, the ticket, its plan, its demo, its release. */
export type TicketTab = 'work' | PeekTab

/**
 * A ticket opened beside the conversation, read like a Discord profile panel: its title, then its id and kind in small
 * grey; one block on a card — its state, its steps as dots on a thread with the current one named once, what it waits
 * on you for or what its agent does, the buttons that answer —; then plain tabs: its agents as a member list, the
 * ticket, its plan, its demo, its release. The same in both versions of the salon.
 */
export function TicketPanel({
  mission: m,
  ticket: x,
  ctx,
  now,
  tab,
  onTab,
  onClose,
  onBack,
  backLabel,
  prev,
  next,
}: {
  mission: MissionView
  ticket: TicketRow
  ctx: Ctx
  now: number
  tab: TicketTab
  onTab: (tab: TicketTab) => void
  onClose?: () => void
  /** back to the board it was opened from */
  onBack?: () => void
  backLabel?: string
  prev?: () => void
  next?: () => void
}): React.JSX.Element {
  const id = shortId(ctx.projectName, x.number)
  const tabs = (['work', 'ticket', 'plan', 'demo', 'release'] as const).map((k) => ({ id: k, name: t(`missionSalon.ticket.tabs.${k}`) }))
  const step = 'grid size-7 place-items-center rounded-control text-muted-foreground transition-colors duration-120 hover:bg-shell-hover hover:text-[var(--strong-foreground)] disabled:opacity-40 disabled:hover:bg-transparent'
  return (
    <div className="flex h-full min-h-0 flex-col bg-shell-main">
      <header className="flex shrink-0 flex-col gap-1 px-4 pt-3 pb-4">
        <div className="flex h-8 min-w-0 items-center gap-1">
          {onBack && (
            <button type="button" onClick={onBack} className="-ml-1.5 flex h-7 items-center gap-1.5 rounded-control px-1.5 text-body text-muted-foreground transition-colors duration-120 hover:bg-shell-hover hover:text-[var(--strong-foreground)]">
              <ArrowLeft className="size-4" />
              {backLabel ?? t('missionSalon.ticket.back')}
            </button>
          )}
          <span className="flex-1" />
          {(prev || next) && (
            <>
              <button type="button" disabled={!prev} onClick={prev} title={t('missionSalon.ticket.prev')} aria-label={t('missionSalon.ticket.prev')} className={step}>
                <ChevronUpIcon className="size-4" />
              </button>
              <button type="button" disabled={!next} onClick={next} title={t('missionSalon.ticket.next')} aria-label={t('missionSalon.ticket.next')} className={step}>
                <ChevronDown className="size-4" />
              </button>
            </>
          )}
          {onClose && <CloseButton onClick={onClose} label={t('missionSalon.ticket.close')} />}
        </div>
        <h2 className="line-clamp-2 text-[18px] leading-6 font-semibold text-[var(--strong-foreground)]" title={x.title}>
          {x.title}
        </h2>
        <p className="flex min-w-0 items-center gap-1.5 text-small text-[var(--shell-card-meta)]">
          <span className="font-mono">{id}</span>
          <span aria-hidden>·</span>
          <span className="truncate">{model(x.type).name}</span>
          <span aria-hidden>·</span>
          <span className="shrink-0" title={x.updated_at}>{ago(x.updated_at, now)}</span>
        </p>
        <StateBlock mission={m} ticket={x} ctx={ctx} now={now} onTab={onTab} />
      </header>
      <div className="flex shrink-0 border-b border-shell-hairline px-3 pb-2">
        <PlainTabs tabs={tabs} current={tab} onPick={onTab} label={x.title} />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {tab === 'work' && <MemberList mission={m} ctx={ctx} now={now} ticket={x.id} />}
        {tab === 'ticket' && <TicketDetail ticket={x} />}
        {tab === 'plan' && (x.plan?.trim() ? <PlanView text={x.plan} document={<div className="px-5 py-4"><Prose text={x.plan} /></div>} /> : <PaneEmpty text={t('mission.peek.noPlan')} />)}
        {tab === 'demo' && <TicketDemo ticket={x} ctx={ctx} decision={false} />}
        {tab === 'release' && <TicketRelease ticket={x} runs={m.runs} ctx={ctx} mission={m} />}
      </div>
    </div>
  )
}

/**
 * The ticket's one block, on a card without a coloured rule: its state in a chip and where it is (« Étape 5 sur 6 · ton
 * test »), its steps as dots on a thread, then in a sentence what it waits on you for — and the buttons — or what its
 * agent does, or that it is shipped.
 */
function StateBlock({ mission: m, ticket: x, ctx, now, onTab }: { mission: MissionView; ticket: TicketRow; ctx: Ctx; now: number; onTab: (tab: TicketTab) => void }): React.JSX.Element {
  const tone = ticketTone(x)
  const run = m.runs.filter((r) => r.ticket === x.id && !r.ended_at && !r.parent).at(-1)
  const step = x.step || run?.step || ''
  const at = step ? TICKET_STEPS.indexOf(step as (typeof TICKET_STEPS)[number]) : -1
  const kind = x.wait_kind || 'question'
  const id = shortId(ctx.projectName, x.number)
  const action = 'h-8 shrink-0 rounded-control px-3 text-body font-medium transition-colors duration-120'
  const quiet = cn(action, 'bg-shell-raised text-[var(--reading-foreground)] hover:bg-[color-mix(in_oklab,var(--shell-raised),white_6%)] hover:text-[var(--strong-foreground)]')
  const primary = cn(action, 'bg-[var(--state-active)] text-[var(--strong-foreground)] hover:bg-[color-mix(in_oklab,var(--state-active),black_12%)]')
  return (
    <div className="mt-3 flex flex-col gap-3 rounded-card border border-[var(--shell-card-line)] bg-[var(--shell-card)] p-3">
      <div className="flex min-w-0 items-center gap-2">
        <StateChip tone={tone}>{ticketWord(x)}</StateChip>
        <span className="flex-1" />
        {at >= 0 && x.status !== 'shipped' && <span className="truncate text-small text-[var(--shell-card-meta)]">{t('missionSalon.ticket.stepOf', { n: at + 1, total: TICKET_STEPS.length, step: stepWord(step) })}</span>}
      </div>
      <Stepper ticket={x} at={at} />
      {x.status === 'waiting' ? (
        x.wait_text ? (
          <div className="max-h-[120px] overflow-y-auto text-body text-[var(--reading-foreground)]">
            <Prose text={x.wait_text} />
          </div>
        ) : null
      ) : run ? (
        <AgentSentence run={run} ctx={ctx} now={now} />
      ) : (
        <p className="text-body text-[var(--reading-foreground)]">
          {x.status === 'shipped' ? t('missionSalon.ticket.shipped', { ago: ago(x.updated_at, now) }) : x.status === 'dropped' ? (x.drop_reason ? plainText(x.drop_reason) : t('missionSalon.ticket.dropped')) : x.demo ? t('mission.demoBadge', { ok: x.demo.ok, total: x.demo.total }) : t('missionSalon.ticket.notStarted')}
        </p>
      )}
      {x.status === 'waiting' && (
        <div className="flex flex-wrap items-center gap-2">
          {kind === 'test' && (
            <>
              <button type="button" className={primary} onClick={() => onTab('demo')}>{t('missionSalon.ticket.test')}</button>
              <span className="flex-1" />
              <button type="button" className={quiet} title={t('missionSalon.ticket.notOkHint')} onClick={(e) => focusMissionComposer(e.currentTarget)}>{t('missionSalon.ticket.notOk')}</button>
              {ctx.say && <button type="button" className={quiet} title={t('missionSalon.ticket.okHint')} onClick={() => ctx.say?.(t('mission.action.ok', { id }))}>{t('missionSalon.ticket.ok')}</button>}
            </>
          )}
          {kind === 'release' && <button type="button" className={primary} onClick={() => onTab('release')}>{t('missionSalon.ticket.release')}</button>}
          {kind === 'question' && <button type="button" className={primary} onClick={(e) => focusMissionComposer(e.currentTarget)}>{t('missionSalon.ticket.answer')}</button>}
        </div>
      )}
    </div>
  )
}

/** The agent at work on it, in a sentence: its face, its role in its colour, what it does now, for how long. */
function AgentSentence({ run, ctx, now }: { run: RunRow; ctx: Ctx; now: number }): React.JSX.Element {
  const doing = useAgentNow(ctx.chatKey, ctx.project, ctx.cwd, run.id, true)
  const author = { kind: 'agent' as const, role: roleOf(run.agent) }
  return (
    <p className="flex min-w-0 items-center gap-2 text-body text-[var(--reading-foreground)]">
      <AuthorAvatar author={author} size={20} />
      <span className="shrink-0 font-medium" style={{ color: authorColor(author) }}>{roleName(author.role)}</span>
      <span className="min-w-0 truncate">{doing.text || run.description}</span>
      <span className="shrink-0 text-small text-[var(--shell-card-meta)]">{formatDuration(Math.max(0, now - Date.parse(run.started_at)))}</span>
    </p>
  )
}

/** The six steps as dots on a thin thread: passed filled, the current one larger in its state's colour, the rest hollow. */
function Stepper({ ticket: x, at }: { ticket: TicketRow; at: number }): React.JSX.Element {
  const tone = ticketTone(x)
  return (
    <div className="relative flex h-3 items-center justify-between" aria-hidden>
      <i className="absolute inset-x-1 top-1/2 block h-px -translate-y-1/2 bg-[var(--shell-card-line)]" />
      {TICKET_STEPS.map((s, i) => {
        const done = x.status === 'shipped' || (i < at && x.status !== 'upcoming')
        const current = x.status !== 'shipped' && i === at && (x.status === 'running' || x.status === 'waiting')
        return (
          <i
            key={s}
            title={stepWord(s)}
            className={cn('relative block rounded-full', current ? 'size-3 ring-4' : 'size-2', !done && !current && 'border border-[var(--shell-card-line-strong)] bg-[var(--shell-card)]')}
            style={done ? { background: 'var(--shell-card-meta)' } : current ? { background: TONE[tone], ['--tw-ring-color' as string]: `color-mix(in oklab, ${TONE[tone]} 22%, transparent)` } : undefined}
          />
        )
      })}
    </div>
  )
}

/** An agent's state in words: at work, done, failed, gave a question back, stopped. */
function runWord(r: RunRow): string {
  return r.ended_at ? t(`mission.agents.outcome.${r.outcome || 'done'}` as MessageKey) : t('mission.agents.working')
}

/**
 * The agents as Discord's member list: « Au travail — 1 » then « Ont travaillé — 4 », each its face with its role's
 * colour, its role, under it one line — what it did, how it ended, how long —, when in words at the right; a click
 * opens its thread. Of one ticket, or of the whole mission (its ticket's id beside its name).
 */
export function MemberList({ mission: m, ctx, now, ticket }: { mission: MissionView; ctx: Ctx; now: number; ticket?: string }): React.JSX.Element {
  const runs = m.runs.filter((r) => (!ticket || r.ticket === ticket) && !r.parent).sort((a, b) => b.started_at.localeCompare(a.started_at))
  if (runs.length === 0) return <PaneEmpty text={t(ticket ? 'mission.agents.noneTicket' : 'mission.agents.none')} />
  const working = runs.filter((r) => !r.ended_at)
  const done = runs.filter((r) => r.ended_at)
  const idOf = (r: RunRow): string => shortId(ctx.projectName, m.tickets.find((x) => x.id === r.ticket)?.number)
  const group = (title: string, list: RunRow[]): React.JSX.Element | null =>
    list.length === 0 ? null : (
      <section className="flex flex-col">
        <h3 className="px-2 pt-4 pb-1.5 text-caption font-semibold tracking-[0.02em] text-[var(--shell-card-meta)] uppercase">{title}</h3>
        {list.map((r) => (
          <Member key={r.id} run={r} ctx={ctx} now={now} ticketId={ticket ? '' : idOf(r)} />
        ))}
      </section>
    )
  return (
    <div className="flex flex-col px-2 pb-4">
      {group(t('missionSalon.members.working', { count: working.length }), working)}
      {group(t('missionSalon.members.done', { count: done.length }), done)}
    </div>
  )
}

function Member({ run: r, ctx, now, ticketId }: { run: RunRow; ctx: Ctx; now: number; ticketId: string }): React.JSX.Element {
  const author = { kind: 'agent' as const, role: roleOf(r.agent) }
  const running = !r.ended_at
  const ms = Math.max(0, (r.ended_at ? Date.parse(r.ended_at) : now) - Date.parse(r.started_at))
  const open = (): void => desktopSurface.current?.openAgent?.({ chatKey: ctx.chatKey, project: ctx.project, cwd: ctx.cwd, callId: r.id, type: r.agent, task: r.description, at: r.started_at })
  return (
    <button type="button" onClick={open} title={t('missionSalon.members.open')} className={cn('flex min-h-[52px] w-full min-w-0 items-center gap-3 rounded-control px-2 py-1.5 text-left transition-colors duration-120 hover:bg-shell-hover', !running && 'opacity-90')}>
      <AuthorAvatar author={author} size={32} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="flex min-w-0 items-baseline gap-2">
          <span className="truncate text-row font-semibold" style={{ color: authorColor(author) }}>{roleName(author.role)}</span>
          {ticketId && <span className="shrink-0 font-mono text-small text-[var(--shell-card-meta)]">{ticketId}</span>}
        </span>
        <span className="flex min-w-0 items-center gap-1.5 text-small text-[var(--shell-card-meta)]">
          {running && <i aria-hidden className="block size-1.5 shrink-0 animate-pulse rounded-full bg-[var(--state-active)] motion-reduce:animate-none" />}
          <span className="min-w-0 truncate">{r.description}</span>
          <span aria-hidden>·</span>
          <span className={cn('shrink-0', r.outcome === 'failed' && 'text-state-danger-text')}>{runWord(r)}</span>
          <span aria-hidden>·</span>
          <span className="shrink-0">{formatDuration(ms)}</span>
        </span>
      </span>
      <span className="shrink-0 self-start pt-0.5 text-small text-[var(--shell-card-meta)]" title={r.started_at}>{ago(r.started_at, now)}</span>
    </button>
  )
}
