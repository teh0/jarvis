// What runs in the background for a conversation: one line over its box, and the right panel that lists it all.
import { useEffect, useState, useSyncExternalStore } from 'react'
import { cn } from 'cn'
import type { ChatState } from '../../../../shared/chat'
import { formatDuration } from '../../../../shared/format'
import { t } from '../../../../shared/i18n'
import { useNow } from '@/lib/useNow'
import { navigation } from '@/lib/navigation'
import { Button } from '@/components/ui/button'
import { Pressable } from '@/components/ui/pressable'
import { ChevronRight, MobileSession, X } from '@/components/ui/icons'
import { INDENT, type Ctx } from '@/components/conversation/blocks'
import { AgentStatus, TypingDots, openAgentThread, spentOf, useAgentView } from '@/components/conversation/agents'
import { AuthorAvatar, roleName } from '@/components/conversation/members'
import { sentAgents, type AgentItem } from './teamModel'
import { agentWorking } from './agentModel'

// ── The conversations on screen, for the panel beside them ─────────────────
// The panel reads the thread's own state, never the transcript again: the thread hands it over as it draws.
const live = new Map<string, ChatState>()
const watchers = new Set<() => void>()
let version = 0
const publish = (chatKey: string, s: ChatState): void => {
  live.set(chatKey, s)
  version += 1
  for (const changed of watchers) changed()
}
const watch = (changed: () => void): (() => void) => {
  watchers.add(changed)
  return () => void watchers.delete(changed)
}
export function useLiveChat(chatKey: string): ChatState | null {
  useSyncExternalStore(watch, () => version)
  return live.get(chatKey) ?? null
}

/**
 * Over the box, whenever something runs in the background (.scratch veille, 2026-12-11: Claude Code's « 1 subagent
 * working »): how many agents work for me and how many commands run, and whether I listen — said in words, so you know
 * you can talk to me. A click lists them all in the right panel. Nothing at rest.
 */
export function AtWork({ s, ctx }: { s: ChatState; ctx: Ctx }): React.JSX.Element | null {
  useEffect(() => publish(ctx.chatKey, s))
  if (s.away) return <AwayLine s={s} ctx={ctx} />
  const agents = sentAgents(s).filter(agentWorking).length
  const commands = s.background.length
  if (agents + commands === 0) return null
  const parts = [agents > 0 && t('conversation.atWork.agents', { count: agents }), commands > 0 && t('conversation.atWork.commands', { count: commands })].filter(Boolean)
  return (
    <div className={cn('anim-appear flex shrink-0 pb-1.5', INDENT)}>
      <Pressable
        onClick={() => navigation.current?.openTasks?.({ chatKey: ctx.chatKey, project: ctx.project, cwd: ctx.cwd })}
        title={t('conversation.atWork.open')}
        className="group/at -mx-2 flex h-7 min-w-0 items-center gap-2 rounded-control px-2 text-xs text-subtle hover:bg-hover"
      >
        <TypingDots className="scale-75 text-active" />
        <span className="min-w-0 truncate">
          <span className="text-default">{parts.join(' · ')}</span>
          <span className="text-muted"> — {t(s.busy ? 'conversation.atWork.busy' : 'conversation.atWork.free')}</span>
        </span>
        <ChevronRight aria-hidden className="size-3.5 shrink-0 text-faint group-hover/at:text-default" />
      </Pressable>
    </div>
  )
}

/** On the phone (main/away.ts): where to find it there, and how to take it back here. */
function AwayLine({ s, ctx }: { s: ChatState; ctx: Ctx }): React.JSX.Element {
  return (
    <div className={cn('anim-appear flex shrink-0 items-center gap-2 pb-1.5 text-xs', INDENT)}>
      <MobileSession aria-hidden className="size-3.5 shrink-0 text-active" />
      {s.busy && <TypingDots className="scale-75 text-active" />}
      <span className="min-w-0 truncate">
        <span className="text-default">{t('conversation.away.on', { name: s.away?.name ?? '' })}</span>
        <span className="text-muted"> — {t('conversation.away.hint')}</span>
      </span>
      <Button variant="secondary" size="sm" type="button" className="ml-auto shrink-0" onClick={() => void window.atelier.chat.comeBack(ctx.chatKey)}>
        {t('conversation.away.back')}
      </Button>
    </div>
  )
}

/** An agent in the panel, as Claude Code's background tasks: its task, its role and time, what it spent, where it stands. */
function AgentCard({ item, ctx }: { item: AgentItem; ctx: Ctx }): React.JSX.Element {
  const v = useAgentView(item, ctx)
  return (
    <div className={cn('flex flex-col gap-1 rounded-card border bg-base-low p-3', v.stale ? 'border-warning/50' : 'border-subtle')}>
      <div className="flex min-w-0 items-center gap-2">
        <AuthorAvatar author={v.author} size={18} working={v.running} />
        <span className="min-w-0 flex-1 truncate text-sm font-medium text-default">{v.task || roleName(v.role)}</span>
      </div>
      <div className="flex min-w-0 items-center gap-1.5 text-xs text-muted">
        <span className="shrink-0">{roleName(v.role)}</span>
        {spentOf(v) && <span className="min-w-0 truncate text-faint tabular-nums">· {spentOf(v)}</span>}
      </div>
      <AgentStatus v={v} />
      <div className="flex items-center gap-1 pt-1">
        <Button variant="secondary" size="sm" type="button" onClick={() => openAgentThread(ctx, item)}>
          {t('conversation.atWork.thread')}
        </Button>
        {v.running && item.taskId && (
          <Button variant="quiet" size="sm" type="button" onClick={() => void window.atelier.chat.stopTask(ctx.chatKey, item.taskId ?? '')}>
            {t('conversation.agent.stop')}
          </Button>
        )}
      </div>
    </div>
  )
}

/** A command left running in the background: what it does, since when. */
function CommandCard({ description, since }: { description: string; since: number }): React.JSX.Element {
  const now = useNow(true)
  return (
    <div className="flex flex-col gap-1 rounded-card border border-subtle bg-base-low p-3">
      <span className="truncate text-sm font-medium text-default">{description}</span>
      <span className="flex items-center gap-1.5 text-xs text-subtle">
        <TypingDots className="scale-75" />
        {formatDuration(Math.max(0, now - since))}
      </span>
    </div>
  )
}

/**
 * The right panel's « En fond » (the background tasks of Claude Code's app): what runs, a card each — agents and
 * commands —, then what is finished, one line each, folded. A card leads to the agent's thread.
 */
export function AtWorkPanel({ chatKey, project, cwd, onClose }: { chatKey: string; project: string; cwd: string; onClose: () => void }): React.JSX.Element {
  const s = useLiveChat(chatKey)
  const [showDone, setShowDone] = useState(false)
  const ctx: Ctx = { cwd, project, chatKey, links: {} }
  const agents = s ? sentAgents(s) : []
  const running = agents.filter(agentWorking)
  const done = agents.filter((a) => !agentWorking(a)).reverse()
  const commands = s?.background ?? []
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex h-11 shrink-0 items-center gap-2 border-b border-region pr-2 pl-4">
        <span className="flex-1 heading-sm text-default">{t('conversation.atWork.title')}</span>
        <Button variant="quiet" size="icon-sm" type="button" onClick={onClose} title={t('shell.panel.close')} aria-label={t('shell.panel.close')}>
          <X className="size-4" />
        </Button>
      </header>
      <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-3">
        {running.length + commands.length > 0 ? (
          <>
            <p className="px-1 text-xs text-muted">{t('conversation.atWork.running')} · {running.length + commands.length}</p>
            {running.map((a) => (
              <AgentCard key={a.id} item={a} ctx={ctx} />
            ))}
            {commands.map((b) => (
              <CommandCard key={b.id} description={b.description} since={b.since} />
            ))}
          </>
        ) : (
          <p className="px-1 py-2 text-sm text-muted">{t('conversation.atWork.none')}</p>
        )}
        {done.length > 0 && (
          <>
            <Pressable onClick={() => setShowDone(!showDone)} className="mt-2 flex h-7 items-center gap-1.5 rounded-control px-1 text-xs text-muted hover:text-default">
              {t('conversation.atWork.finished')} · {done.length}
              <ChevronRight aria-hidden className={cn('size-3.5 transition-transform duration-120', showDone && 'rotate-90')} />
            </Pressable>
            {showDone && done.map((a) => <DoneLine key={a.id} item={a} ctx={ctx} />)}
          </>
        )}
      </div>
    </div>
  )
}

/** A finished agent, one line: its task, what it says, a click to its thread. */
function DoneLine({ item, ctx }: { item: AgentItem; ctx: Ctx }): React.JSX.Element {
  const v = useAgentView(item, ctx)
  return (
    <Pressable onClick={() => openAgentThread(ctx, item)} className="-mx-1 flex min-w-0 flex-col rounded-control px-2 py-1 text-left hover:bg-hover">
      <span className="truncate text-sm text-default">{v.task || roleName(v.role)}</span>
      <AgentStatus v={v} />
    </Pressable>
  )
}
