// The team view's « En ce moment » strip, and the toggle between the two views that a discussion's head and a
// mission's both carry.
import { useSyncExternalStore } from 'react'
import type { ChatState } from '../../../../shared/chat'
import type { MissionView } from '../../../../shared/entities'
import { missionTicketTag } from '../../../../shared/missionNumber'
import { asksOf } from '../../../../shared/asks'
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Pill } from '@/components/ui/pill'
import { Pressable } from '@/components/ui/pressable'
import { Tooltip } from '@/components/ui/tooltip'
import { UserMultiple } from '@/components/ui/icons'
import { HOUR, type Ctx } from '@/components/conversation/blocks'
import { AuthorAvatar, authorColor, roleName, roleOf } from '@/components/conversation/members'
import { useAgentDoing, useAgentModel } from '@/components/conversation/agents'
import { agentState } from '@/components/conversation/agentModel'
import { stepWord } from '@/components/mission/parts'
import { personLine, sentAgents, type AgentItem } from './teamModel'

const KEY = 'jarvis.teamView'

/** The view in use, shared by every conversation on screen: switched in one window, switched in all. */
let teamView = ((): boolean => {
  try {
    return localStorage.getItem(KEY) === '1'
  } catch {
    return false
  }
})()
const watchers = new Set<() => void>()
const watch = (changed: () => void): (() => void) => {
  watchers.add(changed)
  return () => void watchers.delete(changed)
}

/**
 * Whether this viewer last looked at the team view — one choice for every discussion and mission, kept on this machine
 * (off if it can't be read).
 */
export function useTeamView(): [boolean, (on: boolean) => void] {
  const on = useSyncExternalStore(watch, () => teamView)
  return [
    on,
    (next) => {
      teamView = next
      try {
        localStorage.setItem(KEY, next ? '1' : '0')
      } catch {
        /* private window: the view is not remembered */
      }
      for (const changed of watchers) changed()
    },
  ]
}

/** The head's glyph — a discussion's, a mission's — that switches the conversation to the team view and back. */
export function TeamToggle(): React.JSX.Element {
  const [on, setOn] = useTeamView()
  // On the writing bar beside the Wizz (Theo, 2026-11-02: the head's tabs were already many): lit while the team speaks.
  return (
    <Tooltip label={t('conversation.team.toggle')}>
      <Button variant="quiet" size="icon-sm" type="button" aria-pressed={on} aria-label={t('conversation.team.toggle')} onClick={() => setOn(!on)} className={on ? 'bg-selected text-default' : undefined}>
        <UserMultiple />
      </Button>
    </Tooltip>
  )
}

/**
 * Over the team view, what to know at a glance: who works right now and on what (their face, their role, what they do;
 * in a mission, the ticket and its step), what waits on you — a click goes to it —, and the last agent back with its
 * line for you.
 */
export function TeamNow({ s, mission = null, asking, ctx, onJump }: { s: ChatState; mission?: MissionView | null; asking: boolean; ctx: Ctx; onJump: (id: string) => void }): React.JSX.Element {
  const agents = sentAgents(s)
  const working = agents.filter((a) => agentState(a, 0).running)
  const back = agents.filter((a) => !agentState(a, 0).running && a.endedAt).sort((a, b) => (b.endedAt ?? 0) - (a.endedAt ?? 0))[0]
  // Each ask once (shared/asks.ts: one question on two tickets is one thing), and the brain's own question besides.
  const waiting = (mission ? asksOf(mission).length : 0) + (asking ? 1 : 0)
  const question = s.items.find((i) => i.kind === 'question' && i.call.status === 'running')
  return (
    <div className="flex shrink-0 flex-col gap-1 border-b border-subtle px-4 py-2">
      <div className="flex min-w-0 items-center gap-2">
        <span className="shrink-0 text-xs font-medium text-muted">{t('conversation.team.now.title')}</span>
        {working.length === 0 && <span className="text-sm text-muted">{s.busy ? t('conversation.typing.jarvis') : t('conversation.team.now.idle')}</span>}
        <span className="flex min-w-0 flex-1 items-center gap-1 overflow-hidden">
          {working.map((a) => (
            <Working key={a.id} agent={a} mission={mission} ctx={ctx} onJump={() => onJump(`answer-${a.id}`)} />
          ))}
        </span>
        {waiting > 0 && (
          <Pressable onClick={() => question && onJump(question.id)} className="shrink-0 rounded-full">
            <Pill tone="attention" dot>{t('conversation.team.now.waiting', { count: waiting })}</Pill>
          </Pressable>
        )}
      </div>
      {back && <LastBack agent={back} mission={mission} onJump={() => onJump(`answer-${back.id}`)} />}
    </div>
  )
}

/** One agent at work: its face, its role in its colour, its ticket and step in a mission, what it does right now. */
function Working({ agent, mission, ctx, onJump }: { agent: AgentItem; mission: MissionView | null; ctx: Ctx; onJump: () => void }): React.JSX.Element {
  const role = roleOf(agent.call.input.subagent_type)
  const run = mission?.runs.find((r) => r.id === agent.id)
  const said = useAgentDoing(ctx, agent, true)
  const model = useAgentModel(ctx, agent.id, true, agent)
  return (
    <Pressable onClick={onJump} className="flex min-w-0 shrink items-center gap-1.5 rounded-control px-1.5 py-0.5 text-left text-sm transition-colors duration-120 hover:bg-hover">
      <AuthorAvatar author={{ kind: 'agent', role, model }} size={20} working />
      <span className="shrink-0 font-medium" style={{ color: authorColor({ kind: 'agent', role }) }}>
        {roleName(role)}
      </span>
      {mission && run?.ticket && (
        <span className="shrink-0 text-muted">
          <span className="font-mono text-default">{missionTicketTag(mission, run.ticket)}</span>
          {run.step && ` · ${stepWord(run.step)}`}
        </span>
      )}
      <span className="min-w-0 truncate text-muted">· {said}</span>
    </Pressable>
  )
}

/** The last agent back: 'Just finished · Implémenteur #5 · its line for you · 13:47' (its ticket in a mission). */
function LastBack({ agent, mission, onJump }: { agent: AgentItem; mission: MissionView | null; onJump: () => void }): React.JSX.Element {
  const role = roleOf(agent.call.input.subagent_type)
  const run = mission?.runs.find((r) => r.id === agent.id)
  return (
    <Pressable onClick={onJump} className="flex min-w-0 items-center gap-1.5 text-left text-xs text-muted transition-colors duration-120 hover:text-default">
      <span className="shrink-0">{t('conversation.team.now.last')}</span>
      <span className="shrink-0 font-medium" style={{ color: authorColor({ kind: 'agent', role }) }}>
        {roleName(role)}
      </span>
      {mission && run?.ticket && <span className="shrink-0 font-mono text-default">{missionTicketTag(mission, run.ticket)}</span>}
      <span className="min-w-0 truncate">· {personLine(agent, mission)}</span>
      {agent.endedAt && <span className="shrink-0 tabular-nums">· {HOUR.format(new Date(agent.endedAt))}</span>}
    </Pressable>
  )
}
