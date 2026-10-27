import { cn } from 'cn'
import type { MissionView, TicketRow } from '../../../../shared/entities'
import { plainText, shortId } from '../../../../shared/format'
import { t } from '../../../../shared/i18n'
import type { Ctx } from '@/components/mission/types'
import { useAgentNow } from '@/components/conversation/agents'
import { RelativeTime } from '@/components/ui/misc'
import { Count } from '@/components/ui/pill'
import { Row, type Phase } from '@/components/ui/row'
import { EmptyState } from '@/components/ui/empty-state'
import { CheckCircleFill, CircleDashedFill, PlayCircleFill, XCircleFill, type LucideIcon } from '@/components/ui/icons'
import { TONE_TEXT, stepWord, ticketWord, type Tone } from './parts'

/**
 * A mission's tickets as a list in the right panel (Theo, 2026-10-27: the tickets as one of the blocks at the right,
 * no board, but their state at a glance): grouped as they move — to do, in progress, shipped —, the dropped ones last.
 * What waits on you is no group of its own (Theo: 'the state "waiting on you" changes the ticket's skin'): it stays in
 * progress, first there, its row lit amber.
 */
const GROUPS = ['upcoming', 'running', 'shipped', 'dropped'] as const
type Group = (typeof GROUPS)[number]
/** Each group's glyph before its word, in its state's ink: to do the dashed circle, in progress the play, shipped the check, dropped the cross (filled, as the head's). */
const GROUP_ICON: Record<Group, [LucideIcon, Tone]> = {
  upcoming: [CircleDashedFill, 'neutral'],
  running: [PlayCircleFill, 'active'],
  shipped: [CheckCircleFill, 'success'],
  dropped: [XCircleFill, 'neutral'],
}

const groupOf = (x: TicketRow): Group =>
  x.status === 'waiting' || x.status === 'running' ? 'running' : x.status === 'shipped' || x.status === 'dropped' ? x.status : 'upcoming'
const inGroup = (m: MissionView, g: Group): TicketRow[] =>
  m.tickets.filter((x) => groupOf(x) === g).sort((a, b) => Number(b.status === 'waiting') - Number(a.status === 'waiting') || (a.number ?? 0) - (b.number ?? 0))

/** A ticket's step as the phase its row is lit with while it is at work; none for your test, nor before a step. */
const PHASE: Partial<Record<string, Phase>> = { plan: 'plan', code: 'implement', review: 'review', demo: 'demo', release: 'release' }

/** The tickets in the list's order: by group, what waits on you first, then by number — the order the modal's previous and next follow. */
export const ticketOrder = (m: MissionView): TicketRow[] => GROUPS.flatMap((g) => inGroup(m, g))

/**
 * The groups, each a category as the side column's — its state's glyph, its word grey as typed, how many beside it —,
 * over its rows, their text where the word starts.
 */
export function TicketList({ mission: m, ctx, onOpen }: { mission: MissionView; ctx: Ctx; onOpen: (id: string) => void }): React.JSX.Element {
  if (m.tickets.length === 0) return <EmptyState>{t('mission.noTickets')}</EmptyState>
  return (
    <div className="flex h-full flex-col overflow-y-auto px-2 pb-4">
      {GROUPS.map((g) => {
        const list = inGroup(m, g)
        if (list.length === 0) return null
        const [Icon, tone] = GROUP_ICON[g]
        return (
          <section key={g} aria-label={t(`mission.home.group.${g}`)} className="flex flex-col pt-4 first:pt-1">
            <h3 className="flex h-6 items-center gap-1.5 px-2 text-body font-medium text-muted">
              <Icon className={cn('size-4 shrink-0', TONE_TEXT[tone])} aria-hidden />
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
 * A ticket's row, no mark before it (its group says its state): its title where its group's word starts, under it in
 * grey its id and what its agent does now, or its age. Its state changes its skin (the kit Row's `skin`): at work, the
 * tint of its phase and a band of light crossing it, the phase named before what its agent does; waiting on you, a
 * still amber, its title white and bold, what it waits for under it, 'Test' at its right for a test, else the red count. The row opens it on the tab its state calls for.
 */
function TicketLine({ ticket: x, mission: m, ctx, onOpen }: { ticket: TicketRow; mission: MissionView; ctx: Ctx; onOpen: () => void }): React.JSX.Element {
  const runs = m.runs.filter((r) => r.ticket === x.id && !r.ended_at && !r.parent)
  const run = runs[runs.length - 1]
  const waiting = x.status === 'waiting'
  const phase = x.status === 'running' ? PHASE[x.step ?? ''] : undefined
  const word = x.step ? stepWord(x.step) : ''
  const line =
    waiting ? (x.wait_text ? plainText(x.wait_text) : ticketWord(x))
    : run ? <AgentDoing run={run} ctx={ctx} />
    : x.status === 'dropped' && x.drop_reason ? plainText(x.drop_reason)
    : <RelativeTime date={x.updated_at} />
  return (
    <Row
      onClick={onOpen}
      title={x.title}
      sub={
        <>
          <span className="shrink-0 font-mono">{shortId(ctx.projectName, x.number)}</span>
          <span aria-hidden>·</span>
          {phase && word && (
            <>
              <span className="shrink-0">{word.charAt(0).toUpperCase() + word.slice(1)}</span>
              <span aria-hidden>·</span>
            </>
          )}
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
      skin={waiting ? 'attention' : phase}
      className={cn('pl-7.5 text-channel', x.status === 'dropped' && 'text-faint line-through')}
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
