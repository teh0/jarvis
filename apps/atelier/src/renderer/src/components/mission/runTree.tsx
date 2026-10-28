import { useLayoutEffect, useRef } from 'react'
import { cn } from 'cn'
import type { RunRow } from '../../../../shared/entities'
import { formatDuration } from '../../../../shared/format'
import { t, type MessageKey } from '../../../../shared/i18n'
import { Pressable } from '@/components/ui/pressable'
import { HOUR } from '@/components/conversation/blocks'
import { authorColor, roleColor, roleName, roleOf, type Role } from '@/components/conversation/members'

/** A row's height, a lane's width, the trunk's place: the graph's grid, in px (SVG units). */
const ROW = 52
const LANE = 14
const TRUNK = 7

/**
 * A ticket's agents as a git tree (Theo, 2026-10-28: 'a git tree where each line is an agent, pillar of the steps'):
 * at the left, my trunk and one lane per agent, in the order they joined the ticket — each a pillar from its first run
 * to its last; each run a branch from the trunk to its lane and a dot on it, in its colour (red when it failed, hollow
 * and beating while it works). Beside each dot, the agent, how long, and a line: what it does now, else what
 * it did (`line`). Oldest at the top, opened at its end: scrolling up reads the history. A row opens its agent.
 */
export function RunTree({ runs, now, selected = '', line, onOpen, className }: { runs: RunRow[]; now: number; selected?: string; line: (run: RunRow) => React.ReactNode; onOpen: (run: RunRow) => void; className?: string }): React.JSX.Element {
  const sorted = [...runs].sort((a, b) => a.started_at.localeCompare(b.started_at))
  const roleOfRun = (r: RunRow): Role => roleOf(r.agent)
  const lanes: Role[] = [...new Set(sorted.map(roleOfRun))]
  const scroller = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (scroller.current) scroller.current.scrollTop = scroller.current.scrollHeight
  }, [sorted.length])
  const x = (role: Role): number => TRUNK + (lanes.indexOf(role) + 1) * LANE
  const y = (k: number): number => k * ROW + 18
  const width = TRUNK + (lanes.length + 1) * LANE - 4
  const height = sorted.length * ROW
  const trunk = authorColor({ kind: 'jarvis' })
  return (
    <div ref={scroller} className={cn('min-h-0 overflow-y-auto', className)}>
      <div className="relative flex">
        <svg aria-hidden width={width} height={height} className="shrink-0">
          <line x1={TRUNK} x2={TRUNK} y1={0} y2={height} stroke={trunk} strokeWidth={2} strokeOpacity={0.55} />
          {lanes.map((role) => {
            const rows = sorted.flatMap((r, k) => (roleOfRun(r) === role ? [k] : []))
            return <line key={role} x1={x(role)} x2={x(role)} y1={y(rows[0])} y2={y(rows[rows.length - 1])} stroke={roleColor(role)} strokeWidth={2} strokeOpacity={0.4} />
          })}
          {sorted.map((r, k) => {
            const role = roleOfRun(r)
            const cx = x(role)
            const cy = y(k)
            const from = cy - 12
            const running = !r.ended_at
            return (
              <g key={r.id}>
                <path d={`M ${TRUNK} ${from} C ${TRUNK} ${cy}, ${cx} ${from}, ${cx} ${cy}`} fill="none" stroke={roleColor(role)} strokeWidth={2} />
                <circle cx={TRUNK} cy={from} r={2.5} fill={trunk} />
                <circle cx={cx} cy={cy} r={4.5} fill={running ? 'none' : roleColor(role)} stroke={roleColor(role)} strokeWidth={2} className={cn(r.outcome === 'failed' && 'fill-danger stroke-danger', running && 'animate-pulse')} />
              </g>
            )
          })}
        </svg>
        <div className="flex min-w-0 flex-1 flex-col">
          {sorted.map((r) => (
            <RunTreeRow key={r.id} run={r} now={now} selected={r.id === selected} line={line(r)} onOpen={() => onOpen(r)} />
          ))}
        </div>
      </div>
    </div>
  )
}

/** One run beside its dot: the agent in its colour, how long or since when; its line under them. */
function RunTreeRow({ run: r, now, selected, line, onOpen }: { run: RunRow; now: number; selected: boolean; line: React.ReactNode; onOpen: () => void }): React.JSX.Element {
  const role = roleOf(r.agent)
  const ms = Math.max(0, (r.ended_at ? Date.parse(r.ended_at) : now) - Date.parse(r.started_at))
  const failed = r.outcome === 'failed' || r.outcome === 'stopped'
  return (
    <Pressable
      onClick={onOpen}
      title={t('missionChannel.members.open')}
      aria-current={selected || undefined}
      className={cn('flex h-13 w-full min-w-0 flex-col justify-center gap-0.5 rounded-control px-2 text-left transition-colors duration-120 hover:bg-hover', selected && 'bg-selected hover:bg-selected')}
    >
      <span className="flex min-w-0 items-baseline gap-1.5 text-sm">
        <span className="shrink-0 font-medium" style={{ color: authorColor({ kind: 'agent', role }) }}>
          {roleName(role)}
        </span>
        <span className="min-w-0 flex-1" />
        <span className="shrink-0 text-xs text-subtle tabular-nums" title={HOUR.format(new Date(r.started_at))}>
          {formatDuration(ms >= 60_000 ? Math.round(ms / 60_000) * 60_000 : ms)}
        </span>
      </span>
      <span className={cn('min-w-0 truncate text-xs', !r.ended_at ? 'text-default' : failed ? 'text-danger-text' : 'text-subtle')}>
        {failed || r.outcome === 'asks' ? `${t(`mission.agents.outcome.${r.outcome}` as MessageKey)} · ` : ''}
        {line}
      </span>
    </Pressable>
  )
}
