import { useEffect, useState } from 'react'
import { cn } from 'cn'
import type { MissionView, RunRow, TicketRow } from '../../../../shared/entities'
import { asksUser } from '../../../../shared/asks'
import { capitalize, plainText } from '../../../../shared/format'
import { missionTicketNumber, missionTicketTag } from '../../../../shared/missionNumber'
import { t } from '../../../../shared/i18n'
import type { Ctx } from '@/components/mission/types'
import { TypingDots, useAgentModel, useAgentNow } from '@/components/conversation/agents'
import { AuthorAvatar, authorColor, roleName, roleOf, type Role } from '@/components/conversation/members'
import '@/components/conversation/burst.css'
import { RelativeTime } from '@/components/ui/misc'
import { AgentFigure, FIGURE_END, type FigureState } from '@/components/ui/agent-figure'
import { Pill, type PillTone } from '@/components/ui/pill'
import type { Phase } from '@/components/ui/row'
import { Card } from '@/components/ui/card'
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
 * over its cards, stacked.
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
            <div className="mt-space-xs flex flex-col gap-space-xs">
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
 * A ticket's card, raised (Theo: 'the block of a task doesn't look like much'): its title first, strong, on two lines
 * at most; under it what it waits for or what its agent does now, grey, two lines at most; at its foot its id and its
 * age, and at its right its state in a pill — what waits on you in amber, a phase at work in its colour, shipped green —
 * with 'Test' when it waits on your test. Its state changes its skin (the kit Card's `skin`): waiting on you, a faint
 * still amber; at work, a faint wash of its phase and a band of light crossing it. The whole card opens it on the tab
 * its state calls for, 'Test' on the demo. A dropped one sinks, its title struck.
 */
export function TicketCard({ ticket: x, mission: m, ctx, onOpen }: { ticket: TicketRow; mission: MissionView; ctx: Ctx; onOpen: (tab?: TicketTab) => void }): React.JSX.Element {
  const runs = m.runs.filter((r) => r.ticket === x.id && !r.ended_at && !r.parent)
  const run = runs[runs.length - 1]
  const figure = useFigure(m, x.id, run)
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
    <Card tone={dropped ? 'sunken' : 'raised'} skin={waiting ? 'attention' : phase} onClick={() => onOpen()} label={x.title} className="p-space-md">
      <div className="flex flex-col gap-1.5">
        <div className="flex items-start gap-2">
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <h4 className={cn('line-clamp-2 text-md font-medium text-strong', dropped && 'font-normal text-faint line-through')}>{x.title}</h4>
            {line && <div className="line-clamp-2 text-sm text-subtle">{line}</div>}
          </div>
          {figure && <AgentFigure role={figure.role} state={figure.state} size={FIGURE_WIDTH} ground={false} className="mt-1" />}
        </div>
        <div className="mt-1 flex min-h-7 items-center gap-2 text-xs text-faint">
          <span className="font-mono">{missionTicketTag(m, x.id)}</span>
          <span aria-hidden>·</span>
          <RelativeTime date={x.updated_at} />
          <span className="ml-auto flex items-center gap-2">
            <Pill tone={tone} size="sm">{capitalize(word)}</Pill>
            {waiting && x.wait_kind === 'test' && (
              <Button size="xs" onClick={(e) => (e.stopPropagation(), onOpen('demo'))}>
                {t('missionChannel.ticket.test')}
              </Button>
            )}
          </span>
        </div>
      </div>
    </Card>
  )
}

/** The figure's width on a card, as the prototype's card (.scratch/agents-animes): beside the title, under its height. */
const FIGURE_WIDTH = 76

/**
 * The figure of the agent on a ticket (ui/agent-figure.tsx), at the card's right: at work while its run goes on; once
 * it has ended, as long as its end plays (FIGURE_END), jumping for joy when it handed back, falling when it failed;
 * nothing otherwise — a run stopped under it, or one that ended longer ago, plays nothing.
 */
function useFigure(m: MissionView, ticket: string, running: RunRow | undefined): { role: Role; state: FigureState } | null {
  const last = running ? undefined : m.runs.filter((r) => r.ticket === ticket && r.ended_at && !r.parent).sort((a, b) => (a.ended_at ?? '').localeCompare(b.ended_at ?? '')).at(-1)
  const end = last?.outcome === 'done' ? 'done' : last?.outcome === 'failed' ? 'fail' : null
  const until = last?.ended_at && end ? Date.parse(last.ended_at) + FIGURE_END[end] : 0
  const fresh = useUntil(until)
  if (running) return { role: roleOf(running.agent), state: 'work' }
  return last && end && fresh ? { role: roleOf(last.agent), state: end } : null
}

/** Whether `until` (a time in ms) is still to come: the card draws again when it passes. */
function useUntil(until: number): boolean {
  const [, passed] = useState(0)
  useEffect(() => {
    const left = until - Date.now()
    if (left <= 0) return
    const timer = setTimeout(() => passed(until), left)
    return () => clearTimeout(timer)
  }, [until])
  return until > Date.now()
}

/**
 * Who is at work on a ticket and what it does now, live (Theo, 2026-10-29: the raw task in English « pas très belle »,
 * « se faire plaisir au niveau des anims »): its face, framed by its model, its name in its colour and the dots of
 * someone typing; under them what it does in words, a light crossing it, each new action fading in. Never its raw
 * task: 'starting' until its first call is read.
 */
function AgentDoing({ run, ctx }: { run: MissionView['runs'][number]; ctx: Ctx }): React.JSX.Element {
  const doing = useAgentNow(ctx.chatKey, ctx.project, ctx.cwd, run.id, true)
  const model = useAgentModel(ctx, run.id, true)
  const author = { kind: 'agent', role: roleOf(run.agent), model } as const
  return (
    <span className="flex min-w-0 flex-col gap-1">
      <span className="flex min-w-0 items-center gap-2 text-xs">
        <AuthorAvatar author={author} size={20} working />
        <span className="truncate font-medium" style={{ color: authorColor(author) }}>
          {roleName(author.role)}
        </span>
        <TypingDots />
      </span>
      <span key={doing.id} className="anim-appear line-clamp-2 shimmer-text">
        {doing.text || t('conversation.agent.starting')}
      </span>
    </span>
  )
}
