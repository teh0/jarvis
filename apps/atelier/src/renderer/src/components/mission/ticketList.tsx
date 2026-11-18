import { useRef } from 'react'
import { cn } from 'cn'
import { TICKET_STEPS, type MissionView, type TicketRow } from '../../../../shared/entities'
import { asksUser } from '../../../../shared/asks'
import { capitalize, plainText } from '../../../../shared/format'
import { missionTicketNumber, missionTicketTag } from '../../../../shared/missionNumber'
import { t } from '../../../../shared/i18n'
import '@/components/ui/shimmer.css'
import { RelativeTime } from '@/components/ui/misc'
import { Pressable } from '@/components/ui/pressable'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { CheckBold, CheckCircleFill, CircleDashedFill, PackageFill, PlayCircleFill, XCircleFill, type LucideIcon } from '@/components/ui/icons'
import { CardLight, useCardLight } from '@/components/ui/scene'
import { useFlip, useLanded } from './motion'
import './mission.css'
import { TONE_TEXT, stepWord, ticketWord, type Tone } from './parts'
import { STEP_PHASE, ticketSteps, type TicketTab } from './ticketTab'
import { Steps } from '@/components/ui/progress'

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
export const GROUP_ICON: Record<Group, [LucideIcon, Tone]> = {
  upcoming: [CircleDashedFill, 'neutral'],
  running: [PlayCircleFill, 'active'],
  ready: [PackageFill, 'success'],
  shipped: [CheckCircleFill, 'success'],
  dropped: [XCircleFill, 'neutral'],
}

export const groupOf = (x: TicketRow, gates: number | undefined): Group =>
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
 * The groups, each under its word as the side column's categories — its state's glyph, its word grey, how many beside
 * it —, over its cards. A ticket that changes group slides from where it stood to where it lands (useFlip), and its card
 * is lit once there (Theo, 2026-11-18: « la vie vient du mouvement »).
 */
export function TicketList({ mission: m, onOpen }: { mission: MissionView; onOpen: (id: string, tab?: TicketTab) => void }): React.JSX.Element {
  const box = useRef<HTMLDivElement>(null)
  const groups = new Map(m.tickets.map((x) => [x.id, groupOf(x, m.gates)] as const))
  const landed = useLanded(groups)
  useFlip(box, [...groups].map(([id, g]) => `${id}:${g}`).join(','))
  if (m.tickets.length === 0) return <EmptyState art="tickets">{t('mission.noTickets')}</EmptyState>
  return (
    <div ref={box} className="flex h-full flex-col gap-1 overflow-y-auto px-3 pb-space-md">
      {GROUPS.map((g) => {
        const list = inGroup(m, g)
        if (list.length === 0) return null
        const [Icon, tone] = GROUP_ICON[g]
        return (
          <section key={g} aria-label={t(`mission.home.group.${g}`)} className="flex flex-col">
            <h3 className="flex h-9 items-center gap-2 px-1 pt-1 text-xs font-medium text-muted">
              <Icon className={cn('size-3.5 shrink-0', TONE_TEXT[tone])} aria-hidden />
              {t(`mission.home.group.${g}`)}
              <span className="font-normal text-faint tabular-nums">{list.length}</span>
            </h3>
            <div className="flex flex-col gap-1.5">
              {list.map((x) => (
                <TicketCard key={x.id} ticket={x} mission={m} landed={landed.has(x.id)} onOpen={(tab) => onOpen(x.id, tab)} />
              ))}
            </div>
          </section>
        )
      })}
    </div>
  )
}

/**
 * A ticket as a living card, flat in its stack (Theo, 2026-11-04: « trop de couleurs », then 2026-11-18: the scenes'
 * cards): its id in grey mono and its title; at its right its age. At work or waiting on you, a second line: its six
 * steps, the one at work breathing in its phase's colour, and the step at work in words shimmering — or what it waits on
 * you for in amber, 'Test' alone when it is your test. Ready, the line that says it ships with the others; shipped, its
 * check, popping when it has just landed. Under the pointer its light and its rim; `landed`, its rim lit once where it
 * lands. The whole card opens it on the tab its state calls for, 'Test' on the demo. A dropped one is struck.
 */
export function TicketCard({ ticket: x, mission: m, landed = false, onOpen }: { ticket: TicketRow; mission: MissionView; landed?: boolean; onOpen: (tab?: TicketTab) => void }): React.JSX.Element {
  const light = useCardLight<HTMLDivElement>()
  // Amber only when it really asks you something (shared/asks.ts): a release held for later asks nothing.
  const waiting = asksUser(x, m.gates)
  const group = groupOf(x, m.gates)
  const dropped = x.status === 'dropped'
  // The step at work, or the word of what waits on you: the group's head says the rest (ready, shipped).
  const word = x.status === 'running' && x.step ? stepWord(x.step) : waiting ? ticketWord(x, m.gates) : ''
  // What it waits for or what is said of it: the card's tooltip, the ready line under it.
  const said = x.wait_text ? plainText(x.wait_text) : group === 'ready' ? t('missionChannel.ticket.readyLine') : dropped && x.drop_reason ? plainText(x.drop_reason) : ''
  return (
    <div
      ref={light.face}
      data-flip={x.id}
      data-flat=""
      title={said || undefined}
      onPointerMove={light.onPointerMove}
      onPointerLeave={light.onPointerLeave}
      className={cn('scene-card flex min-w-0 flex-col gap-2 px-3 py-2.5', waiting && 'border-warning/40', landed && 'mission-landed')}
    >
      <CardLight />
      {/* The whole card opens it; its own button stands above this cover (no button inside a button). */}
      <Pressable aria-label={x.title} onClick={() => onOpen()} className="absolute inset-0 rounded-[inherit] outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-inset" />
      <span className="pointer-events-none relative flex min-w-0 items-baseline gap-2.5">
        <span className="w-6 shrink-0 font-mono text-xs text-faint">{missionTicketTag(m, x.id)}</span>
        <span className={cn('min-w-0 flex-1 truncate text-sm font-medium', group === 'shipped' ? 'text-muted' : 'text-strong', dropped && 'text-faint line-through')}>{x.title}</span>
        {group === 'shipped' && <CheckBold className={cn('size-3.5 shrink-0 self-center text-success-text', landed && 'anim-check')} aria-label={t('mission.home.group.shipped')} />}
        <RelativeTime date={x.updated_at} className="w-14 shrink-0 text-right text-xs whitespace-nowrap text-faint" />
      </span>
      {group === 'running' && (
        <span className="relative flex min-w-0 items-center gap-3 pl-8.5">
          {/* Its six steps in small, the one at work in its phase's colour, breathing (Theo, 2026-11-04: « on ne voit rien qui montre que ça travaille »). */}
          <Steps steps={ticketSteps(x, waiting)} phases={TICKET_STEPS.map((s) => STEP_PHASE[s])} className="pointer-events-none w-24 shrink-0 [&_i[data-state=active]]:animate-pulse" />
          {/* Its step, or what it waits on you for — but never beside « Tester », which says it already. */}
          {word && !(waiting && x.wait_kind === 'test') && <span className={cn('pointer-events-none min-w-0 truncate text-xs', waiting ? 'text-warning-text' : 'shimmer-text')}>{capitalize(word)}</span>}
          <span className="min-w-0 flex-1" />
          {waiting && x.wait_kind === 'test' && (
            <Button size="xs" className="relative" onClick={() => onOpen('demo')}>
              {t('missionChannel.ticket.test')}
            </Button>
          )}
        </span>
      )}
      {group === 'ready' && said && <span className="pointer-events-none relative truncate pl-8.5 text-xs text-muted">{said}</span>}
    </div>
  )
}
