import { useLayoutEffect, useRef, useState } from 'react'
import { cn } from 'cn'
import type { MissionView, RunRow } from '../../../../shared/entities'
import { formatDuration, shortId } from '../../../../shared/format'
import { t, type MessageKey } from '../../../../shared/i18n'
import type { Ctx } from '@/components/mission/types'
import { navigation } from '@/lib/navigation'
import { AuthorAvatar, authorColor, roleName, roleOf } from '@/components/conversation/members'
import { HOUR, dayOf } from '@/components/conversation/blocks'
import { BackToPresent, DayLine } from '@/components/conversation/stream'
import { Row, type Phase } from '@/components/ui/row'
import { StateDot } from '@/components/ui/state-dot'
import { EmptyState } from '@/components/ui/empty-state'
import { missionMarks, type MissionMark } from './marks'
import { MarkLine } from './markLine'

/** A run's step as the phase its line is lit with while it works (the ticket list's skins). */
const PHASE: Partial<Record<string, Phase>> = { plan: 'plan', code: 'implement', review: 'review', demo: 'demo', release: 'release' }

type Entry = { kind: 'run'; at: string; run: RunRow } | { kind: 'mark'; at: string; mark: MissionMark }

/**
 * A mission's journal (Theo, 2026-10-27: 'a history like the old Jarvis, with a live list of the agents' invocations'):
 * read from what the mission already holds — its agents' runs, its tickets' moments (marks.ts) —, oldest first and the
 * newest at the bottom as a chat log, a line between two days. One line per agent sent: its hour, its face and its role
 * in its colour, its ticket's id and its task, how it ended or how long it took; the one at work counts its time live,
 * tinted in its step's phase with the light crossing it. Between them, quieter, what the tickets did: waiting on you,
 * shipped, dropped, the green light and the end. It follows the bottom while you're there; scrolled up, 'Back to the
 * present' brings you down. A click on an agent opens its thread.
 */
export function MissionJournal({ mission: m, ctx, now, onTicket }: { mission: MissionView; ctx: Ctx; now: number; onTicket: (id: string) => void }): React.JSX.Element {
  const entries: Entry[] = [
    ...m.runs.filter((r) => !r.parent).map((run): Entry => ({ kind: 'run', at: run.started_at, run })),
    // A step's start is its agent's line already; the ticket's writing is the conversation's.
    ...missionMarks(m)
      .filter((x) => x.kind !== 'step' && x.kind !== 'created')
      .map((mark): Entry => ({ kind: 'mark', at: mark.at, mark })),
  ].sort((a, b) => a.at.localeCompare(b.at))
  const scroller = useRef<HTMLDivElement>(null)
  const [atBottom, setAtBottom] = useState(true)
  const last = entries.at(-1)
  const tail = `${entries.length}:${last?.at ?? ''}:${last?.kind === 'run' ? last.run.ended_at ?? '' : ''}`
  const toBottom = (): void => {
    const el = scroller.current
    if (el) el.scrollTop = el.scrollHeight
  }
  // At the bottom it stays there as lines come; read higher, it leaves you where you are.
  useLayoutEffect(() => {
    if (atBottom) toBottom()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tail])
  if (entries.length === 0) return <EmptyState inline className="px-4">{t('mission.agents.none')}</EmptyState>
  const idOf = (ticket: string): string => {
    const x = m.tickets.find((y) => y.id === ticket)
    return x ? shortId(ctx.projectName, x.number) : ''
  }
  const out: React.ReactNode[] = []
  let day = ''
  for (const e of entries) {
    if (dayOf(e.at) !== day) {
      day = dayOf(e.at)
      out.push(<DayLine key={`day-${day}`} iso={e.at} />)
    }
    out.push(
      e.kind === 'run' ?
        <RunLine key={e.run.id} run={e.run} ctx={ctx} now={now} ticketId={idOf(e.run.ticket)} />
      : <MarkLine key={e.mark.id} mark={e.mark} projectName={ctx.projectName} onOpen={onTicket} compact />,
    )
  }
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div
        ref={scroller}
        onScroll={(e) => {
          const el = e.currentTarget
          setAtBottom(el.scrollHeight - el.scrollTop - el.clientHeight < 24)
        }}
        className="flex min-h-0 flex-1 flex-col overflow-y-auto px-2 pb-4"
      >
        {/* Short, it sits at the bottom, as a chat log does. */}
        <div className="mt-auto flex flex-col gap-0.5">{out}</div>
      </div>
      {!atBottom && (
        <BackToPresent
          fresh={false}
          onClick={() => {
            toBottom()
            setAtBottom(true)
          }}
        />
      )}
    </div>
  )
}

/** An agent's state in words once it ended: done, failed, gave a question back, stopped. */
const outcomeWord = (r: RunRow): string => t(`mission.agents.outcome.${r.outcome || 'done'}` as MessageKey)

/**
 * An agent sent, in one line: its hour, its face and role in its colour, its ticket's id and its task; at the right
 * how long it took, in red when it failed, its outcome when it gave a question back or was stopped; at work its time
 * counting, its line in its phase's skin (a breathing dot when it has no step). A click opens its thread.
 */
function RunLine({ run: r, ctx, now, ticketId }: { run: RunRow; ctx: Ctx; now: number; ticketId: string }): React.JSX.Element {
  const author = { kind: 'agent' as const, role: roleOf(r.agent) }
  const running = !r.ended_at
  const ms = Math.max(0, (r.ended_at ? Date.parse(r.ended_at) : now) - Date.parse(r.started_at))
  const phase = running ? PHASE[r.step] : undefined
  const open = (): void => void navigation.current?.openAgent?.({ chatKey: ctx.chatKey, project: ctx.project, cwd: ctx.cwd, callId: r.id, type: r.agent, task: r.description, at: r.started_at })
  return (
    <Row
      onClick={open}
      title={t('missionChannel.members.open')}
      skin={phase}
      className="text-body"
      trailing={
        <span className={cn('flex shrink-0 items-center gap-1.5 text-small tabular-nums', running ? 'text-default' : r.outcome === 'failed' ? 'text-danger-text' : 'text-subtle')}>
          {running && !phase && <StateDot state="active" pulse />}
          {running || !r.outcome || r.outcome === 'done' ? formatDuration(ms) : outcomeWord(r)}
        </span>
      }
    >
      <span className="flex min-w-0 items-center gap-2">
        <span className="w-10 shrink-0 text-small text-faint tabular-nums">{HOUR.format(new Date(r.started_at))}</span>
        <AuthorAvatar author={author} size={20} />
        <span className="shrink-0 font-medium" style={{ color: authorColor(author) }}>{roleName(author.role)}</span>
        <span className="min-w-0 truncate text-muted">
          {ticketId && <span className="font-mono text-small text-subtle">{ticketId} · </span>}
          {r.description}
        </span>
      </span>
    </Row>
  )
}
