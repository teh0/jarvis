// A subagent in the thread: its live line, its log, who is typing.
import { useEffect, useState } from 'react'
import { cn } from 'cn'
import { Check, ChevronRight, X } from '@/components/ui/icons'
import { categoryOf, chatOf, type Category, type ChatItem, type ChatState, type ToolCall } from '../../../../shared/chat'
import { formatDuration } from '../../../../shared/format'
import { useNow } from '@/lib/useNow'
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Pressable } from '@/components/ui/pressable'
import { CardLight } from '@/components/ui/scene'
import { navigation } from '@/lib/navigation'
import { AuthorAvatar, authorColor, roleName, roleOf, type Author } from '@/components/conversation/members'
import { verbOf, doingOf } from '@/components/conversation/tools'
import type { Ctx } from '@/components/conversation/blocks'
import { agentState, agentWorking } from '@/components/conversation/agentModel'
import { backgroundable } from '@/components/conversation/turnModel'
import { ToBackground } from '@/components/conversation/toBackground'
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
/** When each subagent last wrote a record (ms): its step under way began then — long ago, it may be stuck. */
const acted = new Map<string, number>()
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
        const last = Math.max(...records.map((r) => Date.parse(String((r as { timestamp?: unknown }).timestamp ?? '')) || 0))
        if (last > 0) acted.set(modelKey(chatKey, callId), last)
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

/** Its last steps shown under its line while it works: where it goes, not only where it is. */
const STEPS = 3
/** A step under way this long: said in amber, it may wait on something that won't come. */
const STALE = 10 * 60_000

/**
 * A subagent in the conversation (GLOSSARY.md, 'Agent in the thread'), as Claude Code draws its agents (Theo,
 * 2026-12-11: « améliorer l'aperçu des sous-agents qui tournent en fond, le plus gros problème de Jarvis »): its head —
 * its tile, its role, its task, what it spent (actions, tokens, time), always in sight —, and hanging under it on a
 * rule its last steps in words, the one under way with the dots and since when, amber once it has lasted too long;
 * once back, one line of what it says to you. A click opens its thread in the right panel. `compact`, at the thread's
 * foot: the step under way alone.
 */
export function AgentLine({ item, ctx, compact = false }: { item: Extract<ChatItem, { kind: 'agent' }>; ctx: Ctx; compact?: boolean }): React.JSX.Element {
  const c = item.call
  const s = (v: unknown): string => (typeof v === 'string' ? v : '')
  const now = useNow(agentWorking(item))
  const { running, failed, asks, elapsed } = agentState(item, now)
  // One reading of its thread: every two seconds while it works, once when done for its count of actions.
  const log = useAgentLog(ctx.chatKey, ctx.project, c.id, running, !running && !item.progress?.tools)
  const calls = [...(log?.calls.values() ?? [])]
  const actions = item.progress?.tools || calls.length
  const tokens = item.progress?.tokens ?? 0
  const role = roleOf(c.input.subagent_type)
  const author: Author = { kind: 'agent', role, model: useAgentModel(ctx, c.id, running, item) }
  const p = item.progress
  const doing = calls.at(-1) ? doingOf(calls.at(-1) as ToolCall, ctx.cwd) : p?.summary || (p?.lastTool ? verbOf(p.lastTool) : '') || t('conversation.agent.starting')
  const since = running ? now - (acted.get(modelKey(ctx.chatKey, c.id)) ?? now) : 0
  const steps = running ? (calls.length ? calls.slice(compact ? -1 : -STEPS) : null) : null
  const said = personLine(item, null, { taskShown: true })
  return (
    <div data-live={running ? c.id : undefined} className="flex w-full max-w-thread min-w-0 flex-col">
      <div className="flex min-w-0 items-center">
        <Pressable
          onClick={() => openAgentThread(ctx, item)}
          title={t('conversation.openThread')}
          className="group/agent chat-lit -mx-2 flex h-8 min-w-0 flex-1 items-center gap-2 rounded-control px-2 text-left text-sm hover:bg-hover"
        >
          <CardLight />
          <AuthorAvatar author={author} size={18} working={running} />
          <span className="shrink-0 font-medium" style={{ color: authorColor(author) }}>
            {roleName(role)}
          </span>
          <span className="min-w-0 flex-1 truncate text-default">{s(c.input.description)}</span>
          <span className="shrink-0 text-xs text-faint tabular-nums">
            {[actions > 0 && t('conversation.agent.actions', { count: actions }), tokens >= 1000 && t('conversation.agent.tokens', { count: Math.round(tokens / 1000) }), elapsed >= 1000 && formatDuration(elapsed)].filter(Boolean).join(' · ')}
          </span>
          <ChevronRight aria-hidden className="size-3.5 shrink-0 text-faint transition-colors duration-120 group-hover/agent:text-default" />
        </Pressable>
        {running && backgroundable(c) && <ToBackground chatKey={ctx.chatKey} toolUseId={c.id} />}
        {running && item.taskId && (
          <Button variant="quiet" size="inline" type="button" onClick={() => void window.atelier.chat.stopTask(ctx.chatKey, item.taskId ?? '')} className="ml-1 rounded-control px-2 py-1 text-xs font-normal">
            {t('conversation.agent.stop')}
          </Button>
        )}
      </div>
      {/* Its work, hanging under its tile on a rule, as Claude Code's ⎿. */}
      <div className="mb-1 ml-[7px] flex min-w-0 flex-col border-l border-subtle pl-[18px] text-xs">
        {running ? (
          (steps ?? [null]).map((step, i, all) => {
            const current = i === all.length - 1
            const stale = current && since >= STALE
            return (
              <div key={step?.id ?? 'starting'} className={cn('flex h-5 min-w-0 items-center gap-1.5', current ? 'text-subtle' : 'text-faint')}>
                {current ? <TypingDots className="scale-75" /> : step?.status === 'error' ? <X aria-hidden className="size-3 shrink-0 text-danger-text" /> : <Check aria-hidden className="size-3 shrink-0" />}
                <span className="min-w-0 truncate">{step ? doingOf(step, ctx.cwd) : doing}</span>
                {current && since >= 30_000 && (
                  <span className={cn('shrink-0 tabular-nums', stale ? 'text-warning-text' : 'text-faint')}>
                    · {t(stale ? 'conversation.agent.quiet' : 'conversation.agent.since', { time: formatDuration(since) })}
                  </span>
                )}
              </div>
            )
          })
        ) : (
          <div className="flex h-5 min-w-0 items-center gap-1.5 text-muted">
            {failed ? <X aria-hidden className="size-3 shrink-0 text-danger-text" /> : <Check aria-hidden className="size-3 shrink-0 text-faint" />}
            <span data-slot="agent-said" className="min-w-0 truncate">
              {failed && <span className="text-danger-text">{t('conversation.agent.failed')}{said && ' · '}</span>}
              {!failed && asks && <span className="text-default">{t('conversation.agent.asks')}{said && ' · '}</span>}
              {said}
              {!said && !failed && !asks && t('conversation.agent.done')}
            </span>
          </div>
        )}
      </div>
    </div>
  )
}
