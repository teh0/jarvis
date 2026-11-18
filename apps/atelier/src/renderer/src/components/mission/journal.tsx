import { useRef } from 'react'
import { cn } from 'cn'
import type { MissionView, RunRow } from '../../../../shared/entities'
import { formatDuration } from '../../../../shared/format'
import { missionTicketTag } from '../../../../shared/missionNumber'
import { t, type MessageKey } from '../../../../shared/i18n'
import type { Ctx } from '@/components/mission/types'
import { navigation } from '@/lib/navigation'
import { AuthorAvatar, roleName, roleOf } from '@/components/conversation/members'
import { useAgentModel, useAgentNow } from '@/components/conversation/agents'
import { HOUR } from '@/components/conversation/blocks'
import { Timeline, TimelineItem, withDays } from '@/components/ui/timeline'
import { EmptyState } from '@/components/ui/empty-state'
import { missionMarks, type MissionMark } from './marks'
import { MARK_KIND, MarkSentence, noteDay } from './notes'
import { useJustTurned } from './motion'
import './mission.css'

type Entry = { kind: 'run'; key: string; at: string; run: RunRow } | { kind: 'mark'; key: string; at: string; mark: MissionMark }

/**
 * A mission's journal (Theo, 2026-10-27: 'a history like the old Jarvis, with a live list of the agents' invocations';
 * 2026-10-28: « affiche-le en partant du haut, toujours du plus récent au plus ancien »): read from what the mission
 * already holds — its agents' runs, its tickets' moments (marks.ts) —, on the note's timeline (ui/timeline.tsx), from the
 * top, newest first, a ring at each day, today first. One moment per agent sent: its face on the spine, breathing while
 * it works, its role in its colour and its hour, its ticket's id and its task, what it does right now in words, how long
 * it took or how it ended at the right; between them, quieter, what the tickets did: the green light, waiting on you,
 * shipped, dropped, the end. A new moment slides in at the top. A click on an agent opens its thread, on a ticket's moment
 * its ticket.
 */
export function MissionJournal({ mission: m, ctx, now, onTicket }: { mission: MissionView; ctx: Ctx; now: number; onTicket: (id: string) => void }): React.JSX.Element {
  const entries: Entry[] = [
    ...m.runs.filter((r) => !r.parent).map((run): Entry => ({ kind: 'run', key: run.id, at: run.started_at, run })),
    // A step's start is its agent's moment already; the ticket's writing is the conversation's.
    ...missionMarks(m)
      .filter((x) => MARK_KIND[x.kind])
      .map((mark): Entry => ({ kind: 'mark', key: mark.id, at: mark.at, mark })),
  ].sort((a, b) => b.at.localeCompare(a.at))
  // What was there when the panel opened stays still; what comes after slides in.
  const seen = useRef<Set<string> | null>(null)
  const seenKeys = (seen.current ??= new Set(entries.map((e) => e.key)))
  if (entries.length === 0) return <EmptyState inline className="px-4">{t('mission.agents.none')}</EmptyState>
  const idOf = (ticket: string): string => missionTicketTag(m, ticket)
  const out = withDays(entries, (e) => noteDay(e.at), (e) => {
    const fresh = !seenKeys.has(e.key)
    if (e.kind === 'run') return <RunMoment key={e.key} run={e.run} ctx={ctx} now={now} ticketId={idOf(e.run.ticket)} fresh={fresh} />
    const kind = MARK_KIND[e.mark.kind]!
    const ticket = 'ticket' in e.mark ? e.mark.ticket.id : ''
    return (
      <TimelineItem
        key={e.key}
        icon={kind.icon}
        tone={kind.tone}
        kind={t(kind.label)}
        time={HOUR.format(new Date(e.at))}
        timeTitle={new Date(e.at).toLocaleString('fr-FR')}
        fresh={fresh}
        onClick={ticket ? () => onTicket(ticket) : undefined}
      >
        <MarkSentence mark={e.mark} mission={m} />
      </TimelineItem>
    )
  })
  return (
    <div className="h-full min-h-0 overflow-y-auto px-4 pt-3 pb-6">
      <Timeline label={t('missionChannel.tabs.feed')}>{out}</Timeline>
    </div>
  )
}

/** An agent's state in words once it ended: done, failed, gave a question back, stopped. */
const outcomeWord = (r: RunRow): string => t(`mission.agents.outcome.${r.outcome || 'done'}` as MessageKey)

/**
 * An agent sent, as a moment: its face on the spine, breathing while it works and glowing once when it ends well; its
 * role in its colour and its hour; its ticket's id and its task, and while it works what it does right now in words; at
 * the right how long it took — in red when it failed —, its outcome when it gave a question back or was stopped. A
 * click opens its thread.
 */
function RunMoment({ run: r, ctx, now, ticketId, fresh }: { run: RunRow; ctx: Ctx; now: number; ticketId: string; fresh: boolean }): React.JSX.Element {
  const running = !r.ended_at
  const author = { kind: 'agent' as const, role: roleOf(r.agent), model: useAgentModel(ctx, r.id, running) }
  const ms = Math.max(0, (r.ended_at ? Date.parse(r.ended_at) : now) - Date.parse(r.started_at))
  const doing = useAgentNow(ctx.chatKey, ctx.project, ctx.cwd, r.id, running)
  // Its work ended well while you look: its face glows once, the step ticked (Theo, 2026-11-18: « la vie vient du mouvement »).
  const ticked = useJustTurned(!running && (!r.outcome || r.outcome === 'done'))
  const open = (): void => void navigation.current?.openAgent?.({ chatKey: ctx.chatKey, project: ctx.project, cwd: ctx.cwd, callId: r.id, type: r.agent, task: r.description, at: r.started_at })
  return (
    <TimelineItem
      node={
        <span className={cn('grid rounded-[inherit]', ticked && 'mission-tick')}>
          <AuthorAvatar author={author} size={20} />
        </span>
      }
      kind={roleName(author.role)}
      time={HOUR.format(new Date(r.started_at))}
      timeTitle={new Date(r.started_at).toLocaleString('fr-FR')}
      trailing={
        <span className={cn(running ? 'text-default' : r.outcome === 'failed' ? 'text-danger-text' : 'text-subtle')}>
          {running || !r.outcome || r.outcome === 'done' ? formatDuration(ms) : outcomeWord(r)}
        </span>
      }
      live={running}
      fresh={fresh}
      onClick={open}
      title={t('missionChannel.members.open')}
    >
      {ticketId && <span className="font-mono text-xs text-faint">{ticketId} </span>}
      {running && doing.text ? <span className="text-muted">{doing.text}</span> : r.description}
    </TimelineItem>
  )
}
