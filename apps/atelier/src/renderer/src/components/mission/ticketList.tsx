import { cn } from 'cn'
import type { MissionView, TicketRow } from '../../../../shared/entities'
import { asksUser } from '../../../../shared/asks'
import { capitalize, plainText } from '../../../../shared/format'
import { missionTicketNumber, missionTicketTag } from '../../../../shared/missionNumber'
import { t } from '../../../../shared/i18n'
import type { Ctx } from '@/components/mission/types'
import { TypingDots, useAgentNow } from '@/components/conversation/agents'
import { AuthorAvatar, authorColor, roleName, roleOf } from '@/components/conversation/members'
import '@/components/ui/shimmer.css'
import { RelativeTime } from '@/components/ui/misc'
import { Pill, type PillTone } from '@/components/ui/pill'
import type { Phase } from '@/components/ui/row'
import { Pressable } from '@/components/ui/pressable'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { CheckCircleFill, CircleDashedFill, PackageFill, PlayCircleFill, XCircleFill, type LucideIcon } from '@/components/ui/icons'
import { TONE_TEXT, stepWord, ticketWord, type Tone } from './parts'
import type { TicketTab } from './ticketTab'

/**
 * A mission's tickets as a list in the right panel (Theo, 2026-10-27: the tickets as one of the blocks at the right,
 * no board, but their state at a glance): grouped as they move — to do, in progress, ready (built, held for a release
 * grouped with others), shipped —, the dropped ones last. What asks you something is no group of its own (Theo: 'the state "waiting on you" changes the ticket's skin'): it stays in
 * progress, first there, its card washed amber. A ticket that waits but asks nothing (a release held for later) is
 * ready, and sits with them (Theo, 2026-10-29: « Prêt » cards were still in progress).
 */
const GROUPS = ['upcoming', 'running', 'ready', 'shipped', 'dropped'] as const
type Group = (typeof GROUPS)[number]
/** Each group's glyph before its word, in its state's ink: to do the dashed circle, in progress the play, ready the parcel, shipped the check, dropped the cross (filled, as the head's). */
const GROUP_ICON: Record<Group, [LucideIcon, Tone]> = {
  upcoming: [CircleDashedFill, 'neutral'],
  running: [PlayCircleFill, 'active'],
  ready: [PackageFill, 'success'],
  shipped: [CheckCircleFill, 'success'],
  dropped: [XCircleFill, 'neutral'],
}

const groupOf = (x: TicketRow, gates: number | undefined): Group =>
  x.status === 'waiting' ? (asksUser(x, gates) ? 'running' : 'ready')
  : x.status === 'running' ? 'running'
  : x.status === 'ready' || x.status === 'shipped' || x.status === 'dropped' ? x.status
  : 'upcoming'
const inGroup = (m: MissionView, g: Group): TicketRow[] => {
  const n = missionTicketNumber(m)
  return m.tickets.filter((x) => groupOf(x, m.gates) === g).sort((a, b) => Number(asksUser(b, m.gates)) - Number(asksUser(a, m.gates)) || (n.get(a.id) ?? 0) - (n.get(b.id) ?? 0))
}

/** A ticket's step as the phase its card is lit with while it is at work; none for your test, nor before a step. */
const PHASE: Partial<Record<string, Phase>> = { plan: 'plan', code: 'implement', review: 'review', demo: 'demo', release: 'release' }

/** The tickets in the list's order: by group, what waits on you first, then by number — the order the modal's previous and next follow. */
export const ticketOrder = (m: MissionView): TicketRow[] => GROUPS.flatMap((g) => inGroup(m, g))

/**
 * The groups, each a category as the side column's — its state's glyph, its word grey as typed, how many beside it —,
 * over its rows, as Linear's issue list.
 */
export function TicketList({ mission: m, ctx, onOpen }: { mission: MissionView; ctx: Ctx; onOpen: (id: string, tab?: TicketTab) => void }): React.JSX.Element {
  if (m.tickets.length === 0) return <EmptyState>{t('mission.noTickets')}</EmptyState>
  return (
    <div className="flex h-full flex-col overflow-y-auto px-space-md pb-space-md">
      {GROUPS.map((g) => {
        const list = inGroup(m, g)
        if (list.length === 0) return null
        const [Icon, tone] = GROUP_ICON[g]
        return (
          <section key={g} aria-label={t(`mission.home.group.${g}`)} className="flex flex-col pt-4 first:pt-1">
            <h3 className="flex h-6 items-center gap-1.5 px-1 text-sm font-medium text-muted">
              <Icon className={cn('size-4 shrink-0', TONE_TEXT[tone])} aria-hidden />
              {t(`mission.home.group.${g}`)}
              <span className="tabular-nums">{list.length}</span>
            </h3>
            <div className="mt-1 flex flex-col">
              {list.map((x) => (
                <TicketCard key={x.id} ticket={x} mission={m} ctx={ctx} onOpen={(tab) => onOpen(x.id, tab)} />
              ))}
            </div>
          </section>
        )
      })}
    </div>
  )
}

/**
 * A ticket as a row of Linear's issue list (Theo, 2026-11-04: the side tabs, as Linear): its id in grey mono, its title,
 * its state in a pill — what waits on you in amber, a phase at work in its colour, shipped green —, 'Test' when it waits
 * on your test, the face of the agent at work, its age; under it, on one grey line, what it waits for or what its agent
 * does now. Flat, lit under the pointer; the whole row opens it on the tab its state calls for, 'Test' on the demo. A
 * dropped one is struck.
 */
export function TicketCard({ ticket: x, mission: m, ctx, onOpen }: { ticket: TicketRow; mission: MissionView; ctx: Ctx; onOpen: (tab?: TicketTab) => void }): React.JSX.Element {
  const runs = m.runs.filter((r) => r.ticket === x.id && !r.ended_at && !r.parent)
  const run = runs[runs.length - 1]
  // Amber only when it really asks you something (shared/asks.ts): a release held for later asks nothing.
  const waiting = asksUser(x, m.gates)
  const ready = groupOf(x, m.gates) === 'ready'
  const dropped = x.status === 'dropped'
  const phase = x.status === 'running' ? PHASE[x.step ?? ''] : undefined
  const word = phase && x.step ? stepWord(x.step) : groupOf(x, m.gates) === 'upcoming' ? t('mission.home.group.upcoming') : ticketWord(x, m.gates)
  const tone: PillTone = waiting ? 'attention' : phase ? phase : x.status === 'shipped' || ready ? 'success' : x.status === 'running' ? 'active' : 'neutral'
  const line =
    waiting ? (x.wait_text ? plainText(x.wait_text) : null)
    : ready ? (x.wait_text ? plainText(x.wait_text) : t('missionChannel.ticket.readyLine'))
    : run ? <AgentDoing run={run} ctx={ctx} />
    : dropped && x.drop_reason ? plainText(x.drop_reason)
    : null
  return (
    <div className="group relative flex min-w-0 flex-col gap-0.5 rounded-control px-2 py-2 transition-colors duration-120 hover:bg-hover">
      {/* The whole row opens it; its own button stands above this cover (no button inside a button). */}
      <Pressable aria-label={x.title} onClick={() => onOpen()} className="absolute inset-0 rounded-control outline-none focus-visible:ring-2 focus-visible:ring-focus" />
      <div className="pointer-events-none relative flex min-w-0 items-center gap-2.5 [&_button]:pointer-events-auto">
        <span className="w-8 shrink-0 font-mono text-xs text-faint">{missionTicketTag(m, x.id)}</span>
        <span className={cn('min-w-0 flex-1 truncate text-sm text-strong', dropped && 'text-faint line-through')} title={x.title}>{x.title}</span>
        <Pill tone={tone} size="sm">{capitalize(word)}</Pill>
        {waiting && x.wait_kind === 'test' && (
          <Button size="xs" onClick={() => onOpen('demo')}>
            {t('missionChannel.ticket.test')}
          </Button>
        )}
        {run && <AuthorAvatar author={{ kind: 'agent', role: roleOf(run.agent) }} size={20} working />}
        <RelativeTime date={x.updated_at} className="shrink-0 text-xs whitespace-nowrap text-faint" />
      </div>
      {line && <div className="pointer-events-none relative min-w-0 truncate pl-10.5 text-xs text-muted">{line}</div>}
    </div>
  )
}

/**
 * Who is at work on a ticket and what it does now, live, on one line (Theo, 2026-10-29: the raw task in English « pas
 * très belle »): its name in its colour, the dots of someone typing, then what it does in words, a light crossing it,
 * each new action fading in — its face stands at the row's right. Never its raw task: 'starting' until its first call is read.
 */
function AgentDoing({ run, ctx }: { run: MissionView['runs'][number]; ctx: Ctx }): React.JSX.Element {
  const doing = useAgentNow(ctx.chatKey, ctx.project, ctx.cwd, run.id, true)
  const author = { kind: 'agent', role: roleOf(run.agent) } as const
  return (
    <span className="flex min-w-0 items-center gap-2">
      <span className="shrink-0 font-medium" style={{ color: authorColor(author) }}>
        {roleName(author.role)}
      </span>
      <TypingDots />
      <span key={doing.id} className="anim-appear min-w-0 truncate shimmer-text">
        {doing.text || t('conversation.agent.starting')}
      </span>
    </span>
  )
}
