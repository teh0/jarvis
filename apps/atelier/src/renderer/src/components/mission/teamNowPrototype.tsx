// PROTOTYPE (dev only): the team view's « En ce moment » strip, and the mission head's toggle between the two views.
import { useState } from 'react'
import type { ChatState } from '../../../../shared/chat'
import type { MissionView } from '../../../../shared/entities'
import { missionTicketTag } from '../../../../shared/missionNumber'
import { ticketsAsking } from '../../../../shared/asks'
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Pill } from '@/components/ui/pill'
import { Pressable } from '@/components/ui/pressable'
import { Tooltip } from '@/components/ui/tooltip'
import { UserMultiple } from '@/components/ui/icons'
import { HOUR, type Ctx } from '@/components/conversation/blocks'
import { AuthorAvatar, authorColor, roleName, roleOf } from '@/components/conversation/members'
import { agentState, useAgentNow } from '@/components/conversation/agents'
import { verbOf } from '@/components/conversation/tools'
import { stepWord } from './parts'
import { personLine, type AgentItem } from './teamPrototype'

const KEY = 'jarvis.prototype.teamView'

/** Whether this viewer last looked at the team view, kept in this window's storage (nothing if it can't be read). */
export function useTeamView(): [boolean, (on: boolean) => void] {
  const [on, setOn] = useState(() => {
    try {
      return localStorage.getItem(KEY) === '1'
    } catch {
      return false
    }
  })
  return [
    on,
    (next) => {
      setOn(next)
      try {
        localStorage.setItem(KEY, next ? '1' : '0')
      } catch {
        /* private window: the view is not remembered */
      }
    },
  ]
}

/** The head's glyph that switches the conversation to the team view and back (prototype, development only). */
export function TeamToggle({ on, onChange }: { on: boolean; onChange: (on: boolean) => void }): React.JSX.Element {
  return (
    <Tooltip label={t('missionChannel.team.toggle')}>
      <Button variant="glyph" size="glyph" type="button" aria-pressed={on} aria-label={t('missionChannel.team.toggle')} onClick={() => onChange(!on)}>
        <UserMultiple />
      </Button>
    </Tooltip>
  )
}

/**
 * Over the team view, what to know at a glance: who works right now and on what (their face, their role, the ticket
 * and its step, what they do), what waits on you — a click goes to it —, and the last agent back with its line for you.
 */
export function TeamNow({ s, mission, asking, ctx, onJump }: { s: ChatState; mission: MissionView; asking: boolean; ctx: Ctx; onJump: (id: string) => void }): React.JSX.Element {
  const agents = [...s.agents.values()]
  const working = agents.filter((a) => agentState(a, 0).running)
  const back = agents.filter((a) => !agentState(a, 0).running && a.endedAt).sort((a, b) => (b.endedAt ?? 0) - (a.endedAt ?? 0))[0]
  const waiting = ticketsAsking(mission).length || (asking ? 1 : 0)
  const question = s.items.find((i) => i.kind === 'question' && i.call.status === 'running')
  return (
    <div className="flex shrink-0 flex-col gap-1 border-b border-subtle px-4 py-2">
      <div className="flex min-w-0 items-center gap-2">
        <span className="shrink-0 text-xs font-medium text-muted">{t('missionChannel.team.now.title')}</span>
        {working.length === 0 && <span className="text-sm text-muted">{s.busy ? t('conversation.typing.jarvis') : t('missionChannel.team.now.idle')}</span>}
        <span className="flex min-w-0 flex-1 items-center gap-1 overflow-hidden">
          {working.map((a) => (
            <Working key={a.id} agent={a} mission={mission} ctx={ctx} onJump={() => onJump(`answer-${a.id}`)} />
          ))}
        </span>
        {waiting > 0 && (
          <Pressable onClick={() => question && onJump(question.id)} className="shrink-0 rounded-full">
            <Pill tone="attention" dot>{t('missionChannel.team.now.waiting', { count: waiting })}</Pill>
          </Pressable>
        )}
      </div>
      {back && <LastBack agent={back} mission={mission} onJump={() => onJump(`answer-${back.id}`)} />}
    </div>
  )
}

/** One agent at work: its face, its role in its colour, its ticket and step, what it does right now. */
function Working({ agent, mission, ctx, onJump }: { agent: AgentItem; mission: MissionView; ctx: Ctx; onJump: () => void }): React.JSX.Element {
  const role = roleOf(agent.call.input.subagent_type)
  const run = mission.runs.find((r) => r.id === agent.id)
  const doing = useAgentNow(ctx.chatKey, ctx.project, ctx.cwd, agent.call.id, true)
  const p = agent.progress
  const said = doing.text || p?.summary || (p?.lastTool ? verbOf(p.lastTool) : '') || t('conversation.agent.starting')
  return (
    <Pressable onClick={onJump} className="flex min-w-0 shrink items-center gap-1.5 rounded-control px-1.5 py-0.5 text-left text-sm transition-colors duration-120 hover:bg-hover">
      <AuthorAvatar author={{ kind: 'agent', role }} size={20} working />
      <span className="shrink-0 font-medium" style={{ color: authorColor({ kind: 'agent', role }) }}>
        {roleName(role)}
      </span>
      {run?.ticket && (
        <span className="shrink-0 text-muted">
          <span className="font-mono text-default">{missionTicketTag(mission, run.ticket)}</span>
          {run.step && ` · ${stepWord(run.step)}`}
        </span>
      )}
      <span className="min-w-0 truncate text-muted">· {said}</span>
    </Pressable>
  )
}

/** The last agent back: 'Just finished · Implémenteur #5 · its line for you · 13:47'. */
function LastBack({ agent, mission, onJump }: { agent: AgentItem; mission: MissionView; onJump: () => void }): React.JSX.Element {
  const role = roleOf(agent.call.input.subagent_type)
  const run = mission.runs.find((r) => r.id === agent.id)
  return (
    <Pressable onClick={onJump} className="flex min-w-0 items-center gap-1.5 text-left text-xs text-muted transition-colors duration-120 hover:text-default">
      <span className="shrink-0">{t('missionChannel.team.now.last')}</span>
      <span className="shrink-0 font-medium" style={{ color: authorColor({ kind: 'agent', role }) }}>
        {roleName(role)}
      </span>
      {run?.ticket && <span className="shrink-0 font-mono text-default">{missionTicketTag(mission, run.ticket)}</span>}
      <span className="min-w-0 truncate">· {personLine(agent.call.result)}</span>
      {agent.endedAt && <span className="shrink-0 tabular-nums">· {HOUR.format(new Date(agent.endedAt))}</span>}
    </Pressable>
  )
}
