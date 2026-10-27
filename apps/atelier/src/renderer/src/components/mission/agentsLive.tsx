// The feed of a mission's agents at work, each run with its journal.
import { useEffect, useRef, useState } from 'react'
import { cn } from 'cn'
import { agentEmoji } from '@/components/mission/agentEmoji'
import type { TrailEvent } from '../../../../shared/trail'
import type { MissionView, RunRow } from '../../../../shared/entities'
import { formatDuration, shortId } from '../../../../shared/format'
import { t } from '../../../../shared/i18n'
import { outcomeOf } from '@/components/mission/liveTrail'
import { readableCommand } from '@/components/conversation/tools'
import { SubagentWork } from '@/components/conversation/stream'
import { useAgentNow } from '@/components/conversation/agents'
import { StateDot } from '@/components/ui/state-dot'
import { Pressable } from '@/components/ui/pressable'
import { EmptyState } from '@/components/ui/empty-state'
import type { Ctx } from '@/components/mission/types'
import { noteDate } from '@/components/mission/notes'

/**
 * The mission's journal of agents (Theo, 2026-10-24: « qu'on comprenne qu'on a affaire à un journal qui recense le
 * travail des agents », « pas de cadre pour chaque agent »): a log — one mono row each, the newest on top: when it
 * started, its dot, its role, its ticket, its task, how it ended and how long; the one at work says what it does right
 * now in the reading ink beside a dot that breathes, one that failed has a red dot. A click opens its work just under
 * it, in the conversation's rows. The brain's own last gestures, rows too. No icon, no card, no avatar.
 */
export function AgentsLive({ mission: m, ctx, events, ticket, focus = null }: { mission: MissionView; ctx: Ctx; events: TrailEvent[]; ticket?: string; focus?: { id: string; n: number } | null }): React.JSX.Element {
  const now = useNow(m.runs.some((r) => !r.ended_at))
  // Each agent, and under it the agents it sent — a builder per task, a reviewer, a researcher (Theo, 2026-10-24: « les
  // agents ne s'affichent pas tous dans le direct ») —; one whose sender isn't known stands on its own.
  const mine = m.runs.filter((r) => !ticket || r.ticket === ticket)
  const ids = new Set(mine.map((r) => r.id))
  const runs = mine.filter((r) => !r.parent || !ids.has(r.parent)).sort((a, b) => b.started_at.localeCompare(a.started_at))
  const childrenOf = (id: string): RunRow[] => mine.filter((r) => r.parent === id).sort((a, b) => a.started_at.localeCompare(b.started_at))
  // A command arrives at its start and at its end: its line is its last word.
  const brainAll: TrailEvent[] = []
  const seen = new Map<string, number>()
  for (const e of events) {
    if (ticket || e.call || (e.session && e.session !== m.session) || e.kind === 'read') continue
    const k = e.kind === 'command' && e.id ? seen.get(e.id) : undefined
    if (k !== undefined) brainAll[k] = { ...brainAll[k], ...e, at: brainAll[k].at }
    else {
      if (e.kind === 'command' && e.id) seen.set(e.id, brainAll.length)
      brainAll.push(e)
    }
  }
  // One feed (Theo, 2026-10-26: « un seul feed plutôt qu'agent et cerveau séparés »): the agents and the brain's own
  // gestures together, the newest on top, each with the emoji of its kind.
  const time = (at: string | number): number => (typeof at === 'number' ? at : Date.parse(at))
  const feed = [
    ...runs.map((r) => ({ at: time(r.started_at), run: r, event: undefined })),
    ...brainAll.slice(-40).map((e) => ({ at: time(e.at), run: undefined, event: e })),
  ].sort((a, b) => b.at - a.at)
  if (feed.length === 0) return <EmptyState inline className="px-4">{t(ticket ? 'mission.agents.noneTicket' : 'mission.agents.none')}</EmptyState>
  // The day too when it isn't today: a feed spans days, an hour alone would mislead its order.
  const hour = (at: string | number): string => noteDate(new Date(at).toISOString())
  return (
    <div className="flex h-full min-h-0 flex-col overflow-y-auto bg-surface-high py-1">
      {feed.map(({ run: r, event: e }, k) =>
        r ? (
          <AgentTree key={r.id} run={r} depth={0} childrenOf={childrenOf} mission={m} ctx={ctx} now={now} focus={focus} hour={hour} />
        ) : e ? (
          <span key={`${e.id ?? e.file}:${k}`} className={JOURNAL_ROW}>
            <span className={JOURNAL_FACT}>{hour(e.at)}</span>
            <StateDot state={e.kind === 'command' && e.state === 'failed' ? 'danger' : e.kind === 'command' && e.state === 'running' ? 'active' : 'neutral'} />
            <span className="flex min-w-0 items-baseline gap-2">
              <span aria-hidden className="shrink-0">{agentEmoji('brain')}</span>
              <span className="shrink-0 font-medium text-strong">{t('mission.agents.brain')}</span>
              <span className={cn('min-w-0 truncate', e.kind === 'command' && !e.description && 'font-mono text-small')}>{e.kind === 'edit' ? `${t('mission.feedEdit')} ${e.file.split('/').pop()}` : e.description || readableCommand(e.command ?? '', ctx.cwd)}</span>
            </span>
            {e.kind === 'command' ? <span className={cn('text-small text-muted', e.state === 'failed' && 'text-danger-text')}>{outcomeOf(e).text}</span> : <span />}
          </span>
        ) : null,
      )}
    </div>
  )
}

/**
 * A row of the journal, 36 px: the hour in mono grey (its day too when not today), the dot, the words in sans — who at 500, what in the ink —, what
 * ended it and how long. Mono only for the facts: an hour, an id, a duration, a command.
 */
const JOURNAL_ROW = 'grid min-w-0 min-h-9 grid-cols-[96px_6px_minmax(0,1fr)_auto] items-center gap-x-3 px-4 py-1.5 text-left text-body text-default'
const JOURNAL_FACT = 'font-mono text-small text-muted tabular-nums'

/** An agent and, set in under it along a thin rule, the agents it sent, theirs under them. */
function AgentTree({ run: r, depth, childrenOf, mission, ctx, now, focus, hour }: { run: RunRow; depth: number; childrenOf: (id: string) => RunRow[]; mission: MissionView; ctx: Ctx; now: number; focus: { id: string; n: number } | null; hour: (iso: string) => string }): React.JSX.Element {
  const kids = childrenOf(r.id)
  return (
    <>
      <AgentRun run={r} mission={mission} ctx={ctx} now={now} focus={focus} hour={hour(r.started_at)} />
      {kids.length > 0 && (
        <div className={cn('border-l border-subtle', depth === 0 ? 'ml-[118px]' : 'ml-[16px]')}>
          {kids.map((k) => (
            <AgentTree key={k.id} run={k} depth={depth + 1} childrenOf={childrenOf} mission={mission} ctx={ctx} now={now} focus={focus} hour={hour} />
          ))}
        </div>
      )}
    </>
  )
}

/** One agent's row in the journal; its work under it once opened. */
function AgentRun({ run: r, mission: m, ctx, now, focus, hour }: { run: RunRow; mission: MissionView; ctx: Ctx; now: number; focus: { id: string; n: number } | null; hour: string }): React.JSX.Element {
  const running = !r.ended_at
  // Folded by default, at work or not (Theo, 2026-10-24); a click, or « Voir en direct » from the conversation, opens it.
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (focus?.id !== r.id) return
    setOpen(true)
    box.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [focus?.n])
  const x = m.tickets.find((y) => y.id === r.ticket)
  // An agent that ended waits on nobody: its question went to the brain, which asks you itself (the mission says so).
  const failed = !running && r.outcome === 'failed'
  const ms = (r.ended_at ? Date.parse(r.ended_at) : now) - Date.parse(r.started_at)
  // At work but writing nothing for a quarter of an hour or more: said in amber, the sentinel having told the brain.
  const silent = running && r.silent_for ? Math.round(r.silent_for / 60_000) : 0
  const ended = silent ? t('mission.agents.silent', { min: silent }) : running ? '' : t(`mission.agents.outcome.${r.outcome || 'done'}` as Parameters<typeof t>[0])
  // What it does right now, the same words as on its ticket's row (Theo : « on ne peut pas voir une phrase qui dit
  // ce que fait l'agent ? »).
  const doing = useAgentNow(ctx.chatKey, ctx.project, ctx.cwd, r.id, running)
  return (
    <div ref={box} className="flex min-w-0 flex-col">
      <Pressable onClick={() => setOpen((o) => !o)} className={cn(JOURNAL_ROW, 'bureau-rang w-full')} data-on={open ? '' : undefined}>
        <span className={JOURNAL_FACT}>{hour}</span>
        <StateDot state={running ? 'active' : failed ? 'danger' : r.outcome === 'stopped' ? 'neutral' : 'success'} pulse={running} />
        <span className="flex min-w-0 items-baseline gap-2">
          <span aria-hidden className="shrink-0">{agentEmoji(r.agent)}</span>
          <span className="shrink-0 font-medium text-strong">{r.agent}</span>
          {x && <span className="shrink-0 font-mono text-small text-muted">{shortId(ctx.projectName, x.number)}</span>}
          <span className="min-w-0 truncate">{r.description}</span>
        </span>
        <span className="flex shrink-0 items-baseline gap-2">
          {ended && <span className={cn('text-small text-muted', failed && 'text-danger-text', silent && 'text-warning-text')}>{ended}</span>}
          <span className={JOURNAL_FACT}>{formatDuration(Math.max(0, ms))}</span>
        </span>
        {running && doing.text && <span className="col-span-2 col-start-3 min-w-0 truncate text-small text-muted">{doing.text}</span>}
      </Pressable>
      {open && (
        <div className="mb-1.5 ml-[118px] border-l border-subtle pr-4 pl-3">
          <SubagentWork chatKey={ctx.chatKey} project={ctx.project} cwd={ctx.cwd} callId={r.id} running={running} onOpenInside={ctx.openInside} compact />
        </div>
      )}
    </div>
  )
}

/** A clock that moves while an agent runs: its time counts up. */
function useNow(running: boolean): number {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    if (!running) return
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [running])
  return now
}
