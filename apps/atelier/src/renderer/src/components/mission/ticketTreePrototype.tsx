// PROTOTYPE (dev only): a ticket's work by its agents as a git tree, in the team view — Jarvis the trunk, each agent a
// lane, each time one was sent a row; scrolled to its end, scrolled up for the history.
import { useLayoutEffect, useRef } from 'react'
import { cn } from 'cn'
import { formatDuration } from '../../../../shared/format'
import { t } from '../../../../shared/i18n'
import { Pressable } from '@/components/ui/pressable'
import { HOUR } from '@/components/conversation/blocks'
import { authorColor, roleColor, roleName, type Role } from '@/components/conversation/members'
import { agentState } from '@/components/conversation/agents'
import { stepWord } from './parts'
import { personLine, type TeamMessage } from './teamPrototype'

/** A row's height, a lane's width, the trunk's place: the graph's grid, in px (SVG units). */
const ROW = 32
const LANE = 18
const TRUNK = 10

export type Brief = Extract<TeamMessage, { kind: 'brief' }>

/**
 * A ticket's tree, its runs so far (`briefs`, every section of it up to here): at the left, Jarvis's trunk and one lane per agent, in the order they joined the ticket — each agent a
 * pillar from its first run to its last; for each run, a branch from the trunk to its lane and a dot on it (its
 * colour; red when it failed; hollow while it works). At the right of each row: the agent, the step, its line for you
 * (or what it does), how long, when. A row goes to the agent's answer in the conversation. As tall as six rows at
 * most, opened at its end: scrolling up reads the history.
 */
export function TicketTree({ briefs, answered, now, onJump }: { briefs: Brief[]; answered: (callId: string) => boolean; now: number; onJump: (id: string) => void }): React.JSX.Element | null {
  const lanes: Role[] = [...new Set(briefs.map((b) => b.role))]
  const scroller = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (scroller.current) scroller.current.scrollTop = scroller.current.scrollHeight
  }, [briefs.length])
  if (briefs.length === 0) return null
  const x = (role: Role): number => TRUNK + (lanes.indexOf(role) + 1) * LANE
  const y = (k: number): number => k * ROW + ROW / 2
  const width = TRUNK + (lanes.length + 1) * LANE
  const height = briefs.length * ROW
  const trunk = authorColor({ kind: 'jarvis' })
  return (
    <div ref={scroller} className="max-h-48 overflow-y-auto">
      <div className="relative flex">
        <svg aria-hidden width={width} height={height} className="shrink-0">
          <line x1={TRUNK} x2={TRUNK} y1={0} y2={height} stroke={trunk} strokeWidth={2} strokeOpacity={0.6} />
          {lanes.map((role) => {
            const rows = briefs.flatMap((b, k) => (b.role === role ? [k] : []))
            return <line key={role} x1={x(role)} x2={x(role)} y1={y(rows[0])} y2={y(rows[rows.length - 1])} stroke={roleColor(role)} strokeWidth={2} strokeOpacity={0.45} />
          })}
          {briefs.map((b, k) => {
            const { running, failed } = agentState(b.agent, now)
            const cx = x(b.role)
            const cy = y(k)
            return (
              <g key={b.id}>
                <path d={`M ${TRUNK} ${cy - ROW / 2 + 4} C ${TRUNK} ${cy}, ${cx} ${cy - ROW / 2 + 4}, ${cx} ${cy}`} fill="none" stroke={roleColor(b.role)} strokeWidth={2} />
                <circle cx={TRUNK} cy={cy - ROW / 2 + 4} r={2.5} fill={trunk} />
                <circle cx={cx} cy={cy} r={5} fill={running ? 'none' : roleColor(b.role)} stroke={roleColor(b.role)} strokeWidth={2} className={cn(failed && 'fill-danger stroke-danger', running && 'animate-pulse')} />
              </g>
            )
          })}
        </svg>
        <div className="flex min-w-0 flex-1 flex-col">
          {briefs.map((b, k) => (
            <TreeRow key={b.id} brief={b} now={now} onJump={() => onJump(answered(b.agent.id) ? `answer-${b.agent.id}` : b.id)} last={k === briefs.length - 1} />
          ))}
        </div>
      </div>
    </div>
  )
}

/** One run, at the right of its dot: who, which step, what came of it, how long, when. */
function TreeRow({ brief: b, now, onJump, last }: { brief: Brief; now: number; onJump: () => void; last: boolean }): React.JSX.Element {
  const { running, failed, elapsed } = agentState(b.agent, now)
  const said = running ? (b.agent.progress?.summary ?? '') : personLine(b.agent.call.result)
  const at = b.agent.endedAt ? HOUR.format(new Date(b.agent.endedAt)) : b.at ? HOUR.format(new Date(b.at)) : ''
  return (
    <Pressable onClick={onJump} className={cn('flex h-8 min-w-0 items-center gap-2 rounded-control pr-2 pl-1 text-left text-sm transition-colors duration-120 hover:bg-hover', last && 'font-medium')}>
      <span className="shrink-0 font-medium" style={{ color: authorColor({ kind: 'agent', role: b.role }) }}>
        {roleName(b.role)}
      </span>
      {b.run?.step && <span className="shrink-0 text-muted">{stepWord(b.run.step)}</span>}
      {failed && <span className="shrink-0 text-danger-text">{t('missionChannel.team.failed')}</span>}
      <span className={cn('min-w-0 flex-1 truncate font-normal', running ? 'text-default' : 'text-muted')}>{said}</span>
      {elapsed >= 1000 && <span className="shrink-0 text-xs font-normal text-muted tabular-nums">{formatDuration(Math.round(elapsed / 60_000) * 60_000 || elapsed)}</span>}
      {at && <span className="w-10 shrink-0 text-right text-xs font-normal text-faint tabular-nums">{at}</span>}
    </Pressable>
  )
}
