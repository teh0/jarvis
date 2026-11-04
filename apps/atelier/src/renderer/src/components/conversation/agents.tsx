// A subagent in the thread: its live line, its log, who is typing.
import { useEffect, useState } from 'react'
import { cn } from 'cn'
import { ChevronRight } from '@/components/ui/icons'
import { categoryOf, chatOf, type Category, type ChatItem, type ChatState } from '../../../../shared/chat'
import { capitalize, formatDuration } from '../../../../shared/format'
import { useNow } from '@/lib/useNow'
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Pressable } from '@/components/ui/pressable'
import { navigation } from '@/lib/navigation'
import { AuthorAvatar, authorColor, roleName, roleOf, roleThe, type Author } from '@/components/conversation/members'
import { verbOf, doingOf } from '@/components/conversation/tools'
import type { Ctx } from '@/components/conversation/blocks'
import { agentState, agentWorking } from '@/components/conversation/agentModel'
import { personLine } from '@/components/conversation/teamModel'
import './agents.css'

/**
 * A subagent's thread, in the right panel (GLOSSARY.md, 'Thread'). What its line knows goes with it: an agent sent by
 * another agent isn't in the main conversation, its thread would not know its role or its task.
 */
export function openAgentThread(ctx: Ctx, item: Extract<ChatItem, { kind: 'agent' }>): void {
  const str = (v: unknown): string => (typeof v === 'string' ? v : '')
  navigation.current?.openAgent?.({ chatKey: ctx.chatKey, project: ctx.project, cwd: ctx.cwd, callId: item.call.id, type: str(item.call.input.subagent_type), task: str(item.call.input.description), at: item.at ?? '' })
}

// ── Subagents, questions, tasks ────────────────────────────────────────────

/** The model each subagent answered with, by its chat and call, as soon as one reading of its thread said it: it never changes. */
const models = new Map<string, string>()
const modelKey = (chatKey: string, callId: string): string => `${chatKey}\0${callId}`

/** A subagent's own thread, from its transcript: while it works, every two seconds; once done, when `wanted`. */
export function useAgentLog(chatKey: string, project: string, callId: string, running: boolean, wanted: boolean): ChatState | null {
  const [log, setLog] = useState<ChatState | null>(null)
  useEffect(() => {
    // No chat (a sample), or nothing asked of it: nothing to read.
    if (typeof window.atelier.chat.agent !== 'function' || !callId || !chatKey || (!running && !wanted)) return
    // A read come back after the line went, or after it changed agent, lands nowhere.
    let alive = true
    const read = (): void =>
      void window.atelier.chat.agent(chatKey, callId, project).then((records) => {
        if (!alive || records.length === 0) return
        const read = chatOf(records)
        if (read.model) models.set(modelKey(chatKey, callId), read.model)
        setLog(read)
      })
    read()
    const timer = running ? setInterval(read, 2000) : undefined
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [running, wanted, chatKey, callId, project])
  return log
}

/**
 * The model a subagent answers with (`claude-haiku-4-5-…`), for the frame round its face: what its messages said live
 * (`item.model`), else what a reading of its thread said, else its thread read for it — once, or every two seconds
 * while it works until its first message says it —, else the alias it was sent with ('sonnet'); '' when nothing says.
 */
export function useAgentModel(ctx: Pick<Ctx, 'chatKey' | 'project'>, callId: string, running: boolean, item?: Extract<ChatItem, { kind: 'agent' }> | null): string {
  const known = item?.model || models.get(modelKey(ctx.chatKey, callId)) || ''
  const log = useAgentLog(ctx.chatKey, ctx.project, callId, running && !known, !known)
  const alias = item?.call.input.model
  return known || log?.model || (typeof alias === 'string' ? alias : '')
}

/** What a subagent does right now, in a few words ('Lit activation.service.ts', never a raw command): its last call, read as it goes. */
export function useAgentNow(chatKey: string, project: string, cwd: string, callId: string, running: boolean): { text: string; id: string; kind: Category | '' } {
  const log = useAgentLog(chatKey, project, callId, running, false)
  const last = [...(log?.calls.values() ?? [])].at(-1)
  return last ? { text: doingOf(last, cwd), id: last.id, kind: categoryOf(last.name) } : { text: '', id: '', kind: '' }
}

/** What a subagent at work does right now, in words: its last call, else what Claude Code says of it, else 'starting'. */
export function useAgentDoing(ctx: Ctx, item: Extract<ChatItem, { kind: 'agent' }>, running: boolean): string {
  const doing = useAgentNow(ctx.chatKey, ctx.project, ctx.cwd, item.call.id, running)
  const p = item.progress
  return doing.text || p?.summary || (p?.lastTool ? verbOf(p.lastTool) : '') || t('conversation.agent.starting')
}

/** The three dots of someone at work, as Discord's '… is typing'. */
export function TypingDots({ className }: { className?: string }): React.JSX.Element {
  return (
    <span className={cn('typing-dots', className)} aria-hidden>
      <i />
      <i />
      <i />
    </span>
  )
}

/**
 * A subagent in the conversation (GLOSSARY.md, 'Agent in the thread'): one live line of activity under the message of
 * mine that sent it, as Linear's — its tile, its role, its task in words; while it works the dots and what it does right
 * now, once back what it says to you (`personLine`, as in the team view: never its report's English, read in full in its
 * thread), in grey, a red word when it failed; for how long at the right, its actions on hover. A click opens its thread
 * in the right panel.
 */
export function AgentLine({ item, ctx }: { item: Extract<ChatItem, { kind: 'agent' }>; ctx: Ctx }): React.JSX.Element {
  const c = item.call
  const s = (v: unknown): string => (typeof v === 'string' ? v : '')
  const tick = useNow(agentWorking(item))
  const { running, failed, asks, elapsed } = agentState(item, tick)
  // Its count of actions: what Claude Code says it spent, else read from its thread once.
  const log = useAgentLog(ctx.chatKey, ctx.project, c.id, false, !running && !item.progress?.tools)
  const actions = item.progress?.tools || (log ? log.calls.size : 0)
  const role = roleOf(c.input.subagent_type)
  const author: Author = { kind: 'agent', role, model: useAgentModel(ctx, c.id, running, item) }
  const doing = useAgentDoing(ctx, item, running)
  const said = running ? doing : personLine(item, null, { taskShown: true })
  return (
    <div className="flex w-full max-w-thread min-w-0 items-center">
      {/* One line of activity, as Linear's (Theo, 2026-11-04: « énormément de blocs qui s'enchaînent »): no card —
          its tile, who, its task, then what it does or says in grey; how long and the way to its thread at the right. */}
      <Pressable
        onClick={() => openAgentThread(ctx, item)}
        title={t('conversation.openThread')}
        className="group/agent -mx-2 flex h-8 min-w-0 flex-1 items-center gap-2 rounded-control px-2 text-left text-sm transition-colors duration-120 hover:bg-hover"
      >
        <AuthorAvatar author={author} size={18} working={running} />
        <span className="shrink-0 font-medium" style={{ color: authorColor(author) }}>
          {roleName(role)}
        </span>
        <span className="min-w-0 shrink truncate text-default">{s(c.input.description)}</span>
        {(said || failed || asks) && (
          <span className="flex min-w-0 flex-1 items-center gap-1.5 text-muted">
            <span aria-hidden className="shrink-0 text-faint">·</span>
            {running && <TypingDots />}
            <span data-slot="agent-said" className="min-w-0 truncate">
              {failed && <span className="text-danger-text">{t('conversation.agent.failed')}{said && ' · '}</span>}
              {!failed && asks && <span className="text-default">{t('conversation.agent.asks')}{said && ' · '}</span>}
              {said}
            </span>
          </span>
        )}
        <span className="flex-1" />
        {actions > 0 && <span className="shrink-0 text-xs text-faint tabular-nums opacity-0 transition-opacity duration-120 group-hover/agent:opacity-100">{t('conversation.agent.actions', { count: actions })}</span>}
        {elapsed >= 1000 && <span className="shrink-0 text-xs text-faint tabular-nums">{formatDuration(elapsed)}</span>}
        <ChevronRight aria-hidden className="size-3.5 shrink-0 text-faint transition-colors duration-120 group-hover/agent:text-default" />
      </Pressable>
      {running && item.taskId && (
        <Button variant="quiet" size="inline" type="button" onClick={() => void window.atelier.chat.stopTask(ctx.chatKey, item.taskId ?? '')} className="ml-1 rounded-control px-2 py-1 text-xs font-normal">
          {t('conversation.agent.stop')}
        </Button>
      )}
    </div>
  )
}

/**
 * Who works right now, just above the box as Discord's '… is typing' (GLOSSARY.md): 'The Researcher and the
 * Reviewer are working…' while subagents do, 'Jarvis is writing…' while I do alone — always after the same three
 * dots (Theo, 2026-10-28: one way to say it, the dots); an empty strip otherwise, so the box never moves.
 */
export function TypingLine({ s, hidden = false }: { s: ChatState; hidden?: boolean }): React.JSX.Element {
  const roles = [...new Set([...s.agents.values()].filter(agentWorking).map((a) => roleOf(a.call.input.subagent_type)))]
  const names = roles.map(roleThe)
  const joined = names.length > 1 ? `${names.slice(0, -1).join(', ')}${t('conversation.typing.and')}${names.at(-1)}` : (names[0] ?? '')
  const text = hidden ? '' : names.length > 0 ? capitalize(t(names.length > 1 ? 'conversation.typing.many' : 'conversation.typing.one', { names: joined })) : s.busy ? t('conversation.typing.jarvis') : ''
  return (
    <div className="flex h-6 shrink-0 items-center gap-1.5 px-5 text-xs text-default" role="status">
      {text && (
        <>
          <TypingDots />
          <span className="min-w-0 truncate">
            <span className="font-medium">{text}</span>…
          </span>
        </>
      )}
    </div>
  )
}
