import { useRef } from 'react'
import { cn } from 'cn'
import type { MissionView, RunRow } from '../../../../shared/entities'
import { formatDuration, shortId } from '../../../../shared/format'
import { t, type MessageKey } from '../../../../shared/i18n'
import type { Ctx } from '@/components/mission/types'
import { navigation } from '@/lib/navigation'
import { AuthorAvatar, authorColor, roleName, roleOf } from '@/components/conversation/members'
import { useAgentNow } from '@/components/conversation/agents'
import { HOUR } from '@/components/conversation/blocks'
import { Timeline, TimelineDay, TimelineItem } from '@/components/ui/timeline'
import { EmptyState } from '@/components/ui/empty-state'
import { missionMarks, type MissionMark } from './marks'
import { MARK_KIND, MarkSentence, noteDay } from './notes'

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
  seen.current ??= new Set(entries.map((e) => e.key))
  if (entries.length === 0) return <EmptyState inline className="px-4">{t('mission.agents.none')}</EmptyState>
  const idOf = (ticket: string): string => {
    const x = m.tickets.find((y) => y.id === ticket)
    return x ? shortId(ctx.projectName, x.number) : ''
  }
  const out: React.ReactNode[] = []
  let day: string | null = null
  for (const e of entries) {
    const d = noteDay(e.at)
    if (d !== day) {
      day = d
      out.push(<TimelineDay key={`day-${d}`}>{d}</TimelineDay>)
    }
    const fresh = !seen.current.has(e.key)
    if (e.kind === 'run') out.push(<RunMoment key={e.key} run={e.run} ctx={ctx} now={now} ticketId={idOf(e.run.ticket)} fresh={fresh} />)
    else {
      const kind = MARK_KIND[e.mark.kind]!
      const ticket = 'ticket' in e.mark ? e.mark.ticket.id : ''
      out.push(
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
          <MarkSentence mark={e.mark} projectName={ctx.projectName} />
        </TimelineItem>,
      )
    }
  }
  return (
    <div className="h-full min-h-0 overflow-y-auto px-4 pt-3 pb-6">
      <Timeline label={t('missionChannel.tabs.feed')}>{out}</Timeline>
    </div>
  )
}

/** An agent's state in words once it ended: done, failed, gave a question back, stopped. */
const outcomeWord = (r: RunRow): string => t(`mission.agents.outcome.${r.outcome || 'done'}` as MessageKey)

/**
 * An agent sent, as a moment: its face on the spine, breathing while it works; its role in its colour and its hour;
 * its ticket's id and its task, and while it works what it does right now in words; at the right how long it took — in
 * red when it failed —, its outcome when it gave a question back or was stopped. A click opens its thread.
 */
function RunMoment({ run: r, ctx, now, ticketId, fresh }: { run: RunRow; ctx: Ctx; now: number; ticketId: string; fresh: boolean }): React.JSX.Element {
  const author = { kind: 'agent' as const, role: roleOf(r.agent) }
  const running = !r.ended_at
  const ms = Math.max(0, (r.ended_at ? Date.parse(r.ended_at) : now) - Date.parse(r.started_at))
  const doing = useAgentNow(ctx.chatKey, ctx.project, ctx.cwd, r.id, running)
  const open = (): void => void navigation.current?.openAgent?.({ chatKey: ctx.chatKey, project: ctx.project, cwd: ctx.cwd, callId: r.id, type: r.agent, task: r.description, at: r.started_at })
  return (
    <TimelineItem
      node={<AuthorAvatar author={author} size={24} />}
      kind={<span style={{ color: authorColor(author) }}>{roleName(author.role)}</span>}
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
      <span className="line-clamp-2">
        {ticketId && <span className="font-mono text-xs text-subtle">{ticketId} · </span>}
        {r.description}
      </span>
      {running && doing.text && <span className="block truncate text-xs text-muted">{doing.text}</span>}
    </TimelineItem>
  )
}
