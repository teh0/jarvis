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
import { AuthorAvatar, roleName, roleOf, type Author } from '@/components/conversation/members'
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

/** A step under way this long: said in amber, it may wait on something that won't come. */
const STALE = 10 * 60_000

type AgentItem = Extract<ChatItem, { kind: 'agent' }>

/**
 * What a subagent's line and its card say (Theo, 2026-12-11: « améliorer l'aperçu des sous-agents qui tournent en
 * fond »): its task, its role, what it spent, the step under way and since when — stale past ten minutes —, once back
 * what it says to you. One reading of its thread: every two seconds while it works, once when done for its count.
 */
export function useAgentView(item: AgentItem, ctx: Ctx) {
  const c = item.call
  const now = useNow(agentWorking(item))
  const { running, failed, asks, elapsed } = agentState(item, now)
  const log = useAgentLog(ctx.chatKey, ctx.project, c.id, running, !running && !item.progress?.tools)
  const calls = [...(log?.calls.values() ?? [])]
  const p = item.progress
  const last = calls.at(-1) as ToolCall | undefined
  const role = roleOf(c.input.subagent_type)
  const since = running ? now - (acted.get(modelKey(ctx.chatKey, c.id)) ?? now) : 0
  return {
    task: typeof c.input.description === 'string' ? c.input.description : '',
    role,
    author: { kind: 'agent', role, model: useAgentModel(ctx, c.id, running, item) } as Author,
    running,
    failed,
    asks,
    elapsed,
    actions: p?.tools || calls.length,
    tokens: p?.tokens ?? 0,
    doing: last ? doingOf(last, ctx.cwd) : p?.summary || (p?.lastTool ? verbOf(p.lastTool) : '') || t('conversation.agent.starting'),
    since,
    stale: since >= STALE,
    said: personLine(item, null, { taskShown: true }),
    cut: item.cut === true,
  }
}
export type AgentView = ReturnType<typeof useAgentView>

/** What it spent, in one grey run: '11 actions · 33 k tokens · 4 min 12 s'. */
export const spentOf = (v: AgentView): string =>
  [v.actions > 0 && t('conversation.agent.actions', { count: v.actions }), v.tokens >= 1000 && t('conversation.agent.tokens', { count: Math.round(v.tokens / 1000) }), v.elapsed >= 1000 && formatDuration(v.elapsed)].filter(Boolean).join(' · ')

/** Where it stands, in one line: the step under way with the dots and since when, or once back what it says to you. */
export function AgentStatus({ v, className }: { v: AgentView; className?: string }): React.JSX.Element {
  if (v.running)
    return (
      <div className={cn('flex h-5 min-w-0 items-center gap-1.5 text-xs text-subtle', className)}>
        <TypingDots className="scale-75" />
        <span className="min-w-0 truncate">{v.doing}</span>
        {v.since >= 30_000 && (
          <span className={cn('shrink-0 tabular-nums', v.stale ? 'text-warning-text' : 'text-faint')}>
            · {t(v.stale ? 'conversation.agent.quiet' : 'conversation.agent.since', { time: formatDuration(v.since) })}
          </span>
        )}
      </div>
    )
  return (
    <div className={cn('flex h-5 min-w-0 items-center gap-1.5 text-xs text-muted', className)}>
      {v.failed ? <X aria-hidden className="size-3 shrink-0 text-danger-text" /> : <Check aria-hidden className="size-3 shrink-0 text-faint" />}
      <span data-slot="agent-said" className="min-w-0 truncate">
        {v.failed && <span className="text-danger-text">{t('conversation.agent.failed')}{v.said && ' · '}</span>}
        {!v.failed && v.asks && <span className="text-default">{t('conversation.agent.asks')}{v.said && ' · '}</span>}
        {v.said}
        {!v.said && !v.failed && !v.asks && t(v.cut ? 'conversation.agent.cut' : 'conversation.agent.done')}
      </span>
    </div>
  )
}

/**
 * A subagent in the conversation (GLOSSARY.md, 'Agent in the thread'), one line as the tools that draw them well do
 * (.scratch veille, 2026-12-11: Claude Code, Cursor, Codex): its task first — what it does, not its kind —, its role in
 * grey, what it spent always in sight; hanging under it on a rule, the step under way and since when, or what it says
 * once back. Its steps stay out of the thread: a click opens them in its thread, in the right panel.
 */
export function AgentLine({ item, ctx }: { item: AgentItem; ctx: Ctx }): React.JSX.Element {
  const v = useAgentView(item, ctx)
  const c = item.call
  return (
    <div data-live={v.running ? c.id : undefined} className="agent-line flex w-full max-w-thread min-w-0 flex-col">
      <div className="flex min-w-0 items-center">
        <Pressable
          onClick={() => openAgentThread(ctx, item)}
          title={t('conversation.openThread')}
          className="group/agent chat-lit -mx-2 flex h-8 min-w-0 flex-1 items-center gap-2 rounded-control px-2 text-left text-sm hover:bg-hover"
        >
          <CardLight />
          <AuthorAvatar author={v.author} size={18} working={v.running} />
          {/* Narrow, the task keeps its room: what it spent gives way first, then its role. */}
          <span className="min-w-24 shrink truncate font-medium text-default">{v.task || roleName(v.role)}</span>
          {v.task && <span className="min-w-0 shrink-[2] truncate text-muted">{roleName(v.role)}</span>}
          <span className="min-w-0 flex-1 shrink-[3] truncate text-right text-xs text-faint tabular-nums">{spentOf(v)}</span>
          <ChevronRight aria-hidden className="size-3.5 shrink-0 text-faint transition-colors duration-120 group-hover/agent:text-default" />
        </Pressable>
        {v.running && backgroundable(c) && <ToBackground chatKey={ctx.chatKey} toolUseId={c.id} />}
        {v.running && item.taskId && (
          <Button variant="quiet" size="inline" type="button" onClick={() => void window.atelier.chat.stopTask(ctx.chatKey, item.taskId ?? '')} className="ml-1 rounded-control px-2 py-1 text-xs font-normal">
            {t('conversation.agent.stop')}
          </Button>
        )}
      </div>
      {/* Where it stands, hanging under its tile on a rule, as Claude Code's ⎿. */}
      <AgentStatus v={v} className="mb-1 ml-1.75 border-l border-subtle pl-4.5" />
    </div>
  )
}
