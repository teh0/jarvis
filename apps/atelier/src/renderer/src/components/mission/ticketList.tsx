import { cn } from 'cn'
import type { MissionView, TicketRow } from '../../../../shared/entities'
import { plainText, shortId } from '../../../../shared/format'
import { t } from '../../../../shared/i18n'
import type { Ctx } from '@/components/mission/types'
import { useAgentNow } from '@/components/conversation/agents'
import { AuthorAvatar, roleOf } from '@/components/conversation/members'
import { RelativeTime } from '@/components/ui/misc'
import { Count, Pill } from '@/components/ui/pill'
import { Row } from '@/components/ui/row'
import { StateDot, type DotState } from '@/components/ui/state-dot'
import { EmptyState } from '@/components/ui/empty-state'
import { Pressable } from '@/components/ui/pressable'
import { ticketWord, type Tone } from './parts'

/**
 * A mission's tickets as a list in the right panel (Theo, 2026-10-27: the tickets as one of the blocks at the right,
 * no board, but their state at a glance): grouped in the order they ask something of you — waiting on you, at work, to
 * come, shipped —, the dropped ones last.
 */
const GROUPS = ['waiting', 'running', 'upcoming', 'shipped', 'dropped'] as const
type Group = (typeof GROUPS)[number]
const GROUP_TONE: Record<Exclude<Group, 'dropped'>, Tone> = { waiting: 'attention', running: 'active', upcoming: 'neutral', shipped: 'success' }
const DOT: Record<Group, DotState> = { waiting: 'attention', running: 'active', upcoming: 'idle', shipped: 'success', dropped: 'neutral' }

const groupOf = (x: TicketRow): Group => (x.status === 'waiting' || x.status === 'running' || x.status === 'shipped' || x.status === 'dropped' ? x.status : 'upcoming')
const inGroup = (m: MissionView, g: Group): TicketRow[] => m.tickets.filter((x) => groupOf(x) === g).sort((a, b) => (a.number ?? 0) - (b.number ?? 0))

/** The tickets in the list's order: by group, then by number — the order the modal's previous and next follow. */
export const ticketOrder = (m: MissionView): TicketRow[] => GROUPS.flatMap((g) => inGroup(m, g))

/** The groups, each a category as the side column's — its word small and grey as typed, how many beside it —, over its rows. */
export function TicketList({ mission: m, ctx, onOpen }: { mission: MissionView; ctx: Ctx; onOpen: (id: string) => void }): React.JSX.Element {
  if (m.tickets.length === 0) return <EmptyState>{t('mission.noTickets')}</EmptyState>
  return (
    <div className="flex h-full flex-col overflow-y-auto px-2 pb-4">
      {GROUPS.map((g) => {
        const list = inGroup(m, g)
        if (list.length === 0) return null
        return (
          <section key={g} aria-label={t(`mission.home.group.${g}`)} className="flex flex-col pt-4 first:pt-1">
            <h3 className="flex h-6 items-center gap-1.5 px-2 text-body font-medium text-muted">
              {t(`mission.home.group.${g}`)}
              <span className="tabular-nums">{list.length}</span>
            </h3>
            <div className="mt-1 flex flex-col gap-0.5">
              {list.map((x) => (
                <TicketLine key={x.id} ticket={x} mission={m} ctx={ctx} onOpen={() => onOpen(x.id)} />
              ))}
            </div>
          </section>
        )
      })}
    </div>
  )
}

/**
 * A ticket's row: its state's dot at its left — the face of its agent while one works on it —, its title, under it in
 * grey its id and what it waits on you for, what its agent does now, or its age; at its right, when it waits on you,
 * 'Test' for a test, else the red count. The row opens it on the tab its state calls for.
 */
function TicketLine({ ticket: x, mission: m, ctx, onOpen }: { ticket: TicketRow; mission: MissionView; ctx: Ctx; onOpen: () => void }): React.JSX.Element {
  const g = groupOf(x)
  const runs = m.runs.filter((r) => r.ticket === x.id && !r.ended_at && !r.parent)
  const run = runs[runs.length - 1]
  const waiting = g === 'waiting'
  const line =
    waiting ? (x.wait_text ? plainText(x.wait_text) : ticketWord(x))
    : run ? <AgentDoing run={run} ctx={ctx} />
    : x.status === 'dropped' && x.drop_reason ? plainText(x.drop_reason)
    : <RelativeTime date={x.updated_at} />
  return (
    <Row
      onClick={onOpen}
      title={x.title}
      mark={run ? <AuthorAvatar author={{ kind: 'agent', role: roleOf(run.agent) }} size={24} /> : <StateDot state={DOT[g]} size="lg" />}
      sub={
        <>
          <span className="shrink-0 font-mono">{shortId(ctx.projectName, x.number)}</span>
          <span aria-hidden>·</span>
          <span className="min-w-0 truncate">{line}</span>
        </>
      }
      trailing={
        waiting ?
          x.wait_kind === 'test' ?
            <span className="shrink-0 px-1 text-small font-medium text-warning-text">{t('missionChannel.ticket.test')}</span>
          : <Count n={1} tone="alert" />
        : null
      }
      className={cn('text-channel', waiting && 'font-semibold text-strong', g === 'dropped' && 'text-faint line-through')}
    >
      {x.title}
    </Row>
  )
}

/** What the agent at work on a ticket does now, live; its task until it says. */
function AgentDoing({ run, ctx }: { run: MissionView['runs'][number]; ctx: Ctx }): React.JSX.Element {
  const doing = useAgentNow(ctx.chatKey, ctx.project, ctx.cwd, run.id, true)
  return <>{doing.text || run.description}</>
}

/**
 * The tickets at a glance in the mission's head: a pill per state that has any, in the order they ask something of
 * you, its count in it, then '1/5 shipped'. Narrow, the pills go and the count stays. A click opens the list.
 */
export function TicketSummary({ mission: m, onOpen }: { mission: MissionView; onOpen: () => void }): React.JSX.Element | null {
  const kept = m.tickets.filter((x) => x.status !== 'dropped')
  if (kept.length === 0) return null
  const shipped = kept.filter((x) => x.status === 'shipped').length
  const counts = (['waiting', 'running', 'upcoming', 'shipped'] as const).map((g) => ({ g, n: inGroup(m, g).length })).filter((c) => c.n > 0)
  return (
    <Pressable onClick={onOpen} title={t('missionChannel.tabs.tickets')} className="flex min-w-0 shrink-0 items-center gap-1.5 rounded-control px-1.5 py-1 transition-colors duration-120 hover:bg-hover">
      <span className="hidden items-center gap-1.5 @5xl:flex">
        {counts.map(({ g, n }) => (
          <Pill key={g} tone={GROUP_TONE[g]} dot size="sm">
            {t(`mission.home.group.${g}`)}
            <span className="tabular-nums">{n}</span>
          </Pill>
        ))}
      </span>
      <span className="shrink-0 pl-1 text-small text-subtle tabular-nums">{t('mission.shipped', { shipped, total: kept.length })}</span>
    </Pressable>
  )
}
