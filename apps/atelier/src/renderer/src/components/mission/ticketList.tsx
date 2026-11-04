import { cn } from 'cn'
import type { MissionView, TicketRow } from '../../../../shared/entities'
import { asksUser } from '../../../../shared/asks'
import { capitalize, plainText } from '../../../../shared/format'
import { missionTicketNumber, missionTicketTag } from '../../../../shared/missionNumber'
import { t } from '../../../../shared/i18n'
import { AuthorAvatar, roleName, roleOf } from '@/components/conversation/members'
import '@/components/ui/shimmer.css'
import { RelativeTime } from '@/components/ui/misc'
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

/** The tickets in the list's order: by group, what waits on you first, then by number — the order the modal's previous and next follow. */
export const ticketOrder = (m: MissionView): TicketRow[] => GROUPS.flatMap((g) => inGroup(m, g))

/**
 * The groups, each a category as the side column's — its state's glyph, its word grey as typed, how many beside it —,
 * over its rows, as Linear's issue list.
 */
export function TicketList({ mission: m, onOpen }: { mission: MissionView; onOpen: (id: string, tab?: TicketTab) => void }): React.JSX.Element {
  if (m.tickets.length === 0) return <EmptyState>{t('mission.noTickets')}</EmptyState>
  return (
    <div className="flex h-full flex-col overflow-y-auto pb-space-md">
      {GROUPS.map((g) => {
        const list = inGroup(m, g)
        if (list.length === 0) return null
        const [Icon, tone] = GROUP_ICON[g]
        return (
          <section key={g} aria-label={t(`mission.home.group.${g}`)} className="flex flex-col">
            {/* As Linear's groups: a full-width band, its state's icon, its word, how many. */}
            <h3 className="flex h-9 items-center gap-2 bg-surface-high px-4 text-sm font-medium text-default">
              <Icon className={cn('size-3.5 shrink-0', TONE_TEXT[tone])} aria-hidden />
              {t(`mission.home.group.${g}`)}
              <span className="font-normal text-muted tabular-nums">{list.length}</span>
            </h3>
            <div className="flex flex-col">
              {list.map((x) => (
                <TicketCard key={x.id} ticket={x} mission={m} onOpen={(tab) => onOpen(x.id, tab)} />
              ))}
            </div>
          </section>
        )
      })}
    </div>
  )
}

/**
 * A ticket as a row of Linear's issue list (Theo, 2026-11-04: « trop de couleurs », « la notion de ticket est moins
 * claire »): its state as one small icon in its colour — the only colour of the row, amber when it waits on you —, its
 * id in grey mono, its title; at its right the step at work or what it waits for in grey, 'Test' when it waits on your
 * test, the tile of the agent at work, its age. One line of 40 px on a hairline; what is said of it is its tooltip.
 * The whole row opens it on the tab its state calls for, 'Test' on the demo. A dropped one is struck.
 */
export function TicketCard({ ticket: x, mission: m, onOpen }: { ticket: TicketRow; mission: MissionView; onOpen: (tab?: TicketTab) => void }): React.JSX.Element {
  const runs = m.runs.filter((r) => r.ticket === x.id && !r.ended_at && !r.parent)
  const run = runs[runs.length - 1]
  // Amber only when it really asks you something (shared/asks.ts): a release held for later asks nothing.
  const waiting = asksUser(x, m.gates)
  const group = groupOf(x, m.gates)
  const dropped = x.status === 'dropped'
  // The step at work, or the word of what waits on you: the group's head says the rest (ready, shipped).
  const word = x.status === 'running' && x.step ? stepWord(x.step) : waiting ? ticketWord(x, m.gates) : ''
  const [Icon, tone] = GROUP_ICON[group]
  // What it waits for or what is said of it: the row's tooltip, never a second line (one line a ticket, as Linear).
  const said = x.wait_text ? plainText(x.wait_text) : group === 'ready' ? t('missionChannel.ticket.readyLine') : dropped && x.drop_reason ? plainText(x.drop_reason) : ''
  return (
    <div title={said || undefined} className="group relative flex h-10 min-w-0 items-center gap-2.5 border-b border-subtle px-4 transition-colors duration-120 hover:bg-hover">
      {/* The whole row opens it; its own button stands above this cover (no button inside a button). */}
      <Pressable aria-label={x.title} onClick={() => onOpen()} className="absolute inset-0 outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-inset" />
      <Icon aria-hidden className={cn('pointer-events-none relative size-3.5 shrink-0', waiting ? 'text-warning-text' : TONE_TEXT[tone])} />
      <span className="pointer-events-none relative w-6 shrink-0 font-mono text-xs text-faint">{missionTicketTag(m, x.id)}</span>
      <span className={cn('pointer-events-none relative min-w-0 flex-1 truncate text-sm text-strong', dropped && 'text-faint line-through')}>{x.title}</span>
      {word && <span className={cn('pointer-events-none relative shrink-0 text-xs', waiting ? 'text-warning-text' : 'text-muted')}>{capitalize(word)}</span>}
      {waiting && x.wait_kind === 'test' && (
        <Button size="xs" className="relative" onClick={() => onOpen('demo')}>
          {t('missionChannel.ticket.test')}
        </Button>
      )}
      {run && (
        <span className="pointer-events-none relative" title={roleName(roleOf(run.agent))}>
          <AuthorAvatar author={{ kind: 'agent', role: roleOf(run.agent) }} size={20} working />
        </span>
      )}
      <RelativeTime date={x.updated_at} className="pointer-events-none relative w-14 shrink-0 text-right text-xs whitespace-nowrap text-faint" />
    </div>
  )
}
