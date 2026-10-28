// A subagent in the thread: its live line, its log, who is typing.
import { useEffect, useState } from 'react'
import { cn } from 'cn'
import { ChevronRight } from '@/components/ui/icons'
import { categoryOf, chatOf, type Category, type ChatItem, type ChatState } from '../../../../shared/chat'
import { formatDuration } from '../../../../shared/format'
import { useNow } from '@/lib/useNow'
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Pressable } from '@/components/ui/pressable'
import { navigation } from '@/lib/navigation'
import { StateDot } from '@/components/ui/state-dot'
import { AuthorAvatar, authorColor, roleName, roleOf, roleThe, type Author } from '@/components/conversation/members'
import { verbOf, targetOf } from '@/components/conversation/tools'
import type { Ctx } from '@/components/conversation/blocks'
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

/** A subagent's own thread, from its transcript: while it works, every two seconds; once done, when `wanted`. */
export function useAgentLog(chatKey: string, project: string, callId: string, running: boolean, wanted: boolean): ChatState | null {
  const [log, setLog] = useState<ChatState | null>(null)
  useEffect(() => {
    // No chat (a sample): nothing to read.
    if (typeof window.atelier.chat.agent !== 'function' || !callId || !chatKey) return
    let alive = true
    const read = (): void =>
      void window.atelier.chat.agent(chatKey, callId, project).then((records) => {
        if (alive && records.length > 0) setLog(chatOf(records))
      })
    if (!running && !wanted) return
    read()
    if (!running) return
    const timer = setInterval(read, 2000)
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [running, wanted, chatKey, callId])
  return log
}

/** What a subagent does right now, in a few words ('Reads activation.service.ts'): its last call, read as it goes. */
export function useAgentNow(chatKey: string, project: string, cwd: string, callId: string, running: boolean): { text: string; id: string; kind: Category | '' } {
  const log = useAgentLog(chatKey, project, callId, running, false)
  const last = [...(log?.calls.values() ?? [])].at(-1)
  return last ? { text: `${verbOf(last.name)} ${targetOf(last, cwd)}`.trim(), id: last.id, kind: categoryOf(last.name) } : { text: '', id: '', kind: '' }
}

/**
 * What Claude Code tells the session about a subagent, never words of its own: the background launch and its id, where
 * its output goes, how to reach it (2026-10-28: 'agentId: a1aa… (internal ID - do not mention to u…' showed as a line).
 */
const HARNESS = /^(Async agent launched|agentId\s*:|output_file\s*:|The agent is working in the background|You will be notified|Use SendMessage)|internal ID - do not mention/i

/** A subagent's report, in a few words: past its 'Status:' line, without its 'Proof:' label, its first line said. */
export function reportExcerpt(report: string): string {
  if (/^\s*Async agent launched/i.test(report)) return ''
  const line = report
    .split('\n')
    .map((l) => l.trim().replace(/^[-*•]\s+/, ''))
    .find((l) => l && !/^\**Status\**\s*:/i.test(l) && !HARNESS.test(l))
  return (line ?? '').replace(/^(Proof|Preuve|Learned|Résultat)\s*:\s*/i, '').replace(/[*#>`]/g, '')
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

/** An agent's state from its item: at work, how long, what it spent, how it ended. */
export function agentState(item: Extract<ChatItem, { kind: 'agent' }>, now: number): { running: boolean; failed: boolean; asks: boolean; elapsed: number } {
  const c = item.call
  const running = c.status === 'running' || item.working === true
  const outcome = /^\s*Status:\s*(done|failed|asks)\b/im.exec(c.result)?.[1]
  const sent = item.at ? Date.parse(item.at) : (item.startedAt ?? 0)
  const elapsed = running ? (sent ? now - sent : 0) : item.progress?.durationMs || (item.endedAt && sent ? item.endedAt - sent : 0)
  return { running, failed: c.status === 'error' || outcome === 'failed', asks: outcome === 'asks', elapsed: Math.max(0, elapsed) }
}

/**
 * A subagent in the conversation (GLOSSARY.md, 'Agent in the thread'): one live line under the message of mine that
 * sent it, as a thread's start on Discord — its face, its role in its colour, its task in words, for how long; while
 * it works the dots and what it does right now, once back the first words of its report, a red mark when it failed;
 * 'n actions · Open thread ›' opens its thread in the right panel.
 */
export function AgentLine({ item, ctx }: { item: Extract<ChatItem, { kind: 'agent' }>; ctx: Ctx }): React.JSX.Element {
  const c = item.call
  const s = (v: unknown): string => (typeof v === 'string' ? v : '')
  const tick = useNow(c.status === 'running' || item.working === true)
  const { running, failed, asks, elapsed } = agentState(item, tick)
  const doing = useAgentNow(ctx.chatKey, ctx.project, ctx.cwd, c.id, running)
  // Its count of actions: what Claude Code says it spent, else read from its thread once.
  const log = useAgentLog(ctx.chatKey, ctx.project, c.id, false, !running && !item.progress?.tools)
  const actions = item.progress?.tools || (log ? log.calls.size : 0)
  const role = roleOf(c.input.subagent_type)
  const author: Author = { kind: 'agent', role }
  const p = item.progress
  const now = doing.text || p?.summary || (p?.lastTool ? verbOf(p.lastTool) : '') || t('conversation.agent.starting')
  const said = running ? now : reportExcerpt(c.result) || p?.summary || ''
  return (
    <div className="my-1 flex w-full max-w-[640px] min-w-0 items-stretch">
      <Pressable
        onClick={() => openAgentThread(ctx, item)}
        className="group/agent @container flex min-w-0 flex-1 flex-col gap-1 rounded-card bg-surface-highest px-3 py-2.5 text-left transition-colors duration-120 hover:bg-[color-mix(in_oklab,var(--bg-surface-highest),var(--text-strong)_4%)]"
      >
        <span className="flex min-w-0 items-center gap-2">
          <AuthorAvatar author={author} size={24} />
          <span className="shrink-0 text-body font-medium" style={{ color: authorColor(author) }}>
            {roleName(role)}
          </span>
          <span className="min-w-0 truncate text-body text-default">{s(c.input.description)}</span>
          <span className="flex-1" />
          {elapsed >= 1000 && <span className="shrink-0 font-mono text-small text-subtle tabular-nums">{formatDuration(elapsed)}</span>}
        </span>
        <span className="flex min-w-0 items-center gap-2 pl-8 text-body">
          {running ? <TypingDots className="text-default" /> : failed && <StateDot state="danger" />}
          <span className={cn('min-w-0 flex-1 truncate', running ? 'text-default' : 'text-subtle')}>
            {failed && <span className="text-danger-text">{t('conversation.agent.failed')}{said && ' · '}</span>}
            {!failed && asks && <span className="text-default">{t('conversation.agent.asks')}{said && ' · '}</span>}
            {said}
          </span>
          <span className="flex shrink-0 items-center gap-1 text-small text-subtle transition-colors duration-120 group-hover/agent:text-default">
            {actions > 0 && <span className="font-mono tabular-nums @max-[400px]:hidden">{t('conversation.agent.actions', { count: actions })} ·</span>}
            {t('conversation.openThread')}
            <ChevronRight className="size-3.5" />
          </span>
        </span>
      </Pressable>
      {running && item.taskId && (
        <Button variant="quiet" size="inline" type="button" onClick={() => void window.atelier.chat.stopTask(ctx.chatKey, item.taskId ?? '')} className="ml-1 self-center rounded-control px-2 py-1 text-small font-normal">
          {t('conversation.agent.stop')}
        </Button>
      )}
    </div>
  )
}

export const capitalize = (x: string): string => x.charAt(0).toUpperCase() + x.slice(1)

/**
 * Who works right now, just above the box as Discord's '… is typing' (GLOSSARY.md): 'The Researcher and the
 * Reviewer are working…' while subagents do, 'Jarvis is writing…' while I do alone — always after the same three
 * dots (Theo, 2026-10-28: one way to say it, the dots); an empty strip otherwise, so the box never moves.
 */
export function TypingLine({ s, hidden = false }: { s: ChatState; hidden?: boolean }): React.JSX.Element {
  const roles = [...new Set([...s.agents.values()].filter((a) => a.call.status === 'running' || a.working === true).map((a) => roleOf(a.call.input.subagent_type)))]
  const names = roles.map(roleThe)
  const joined = names.length > 1 ? `${names.slice(0, -1).join(', ')}${t('conversation.typing.and')}${names.at(-1)}` : (names[0] ?? '')
  const text = hidden ? '' : names.length > 0 ? capitalize(t(names.length > 1 ? 'conversation.typing.many' : 'conversation.typing.one', { names: joined })) : s.busy ? t('conversation.typing.jarvis') : ''
  return (
    <div className="flex h-6 shrink-0 items-center gap-1.5 px-5 text-small text-default" role="status">
      {text && (
        <>
          <TypingDots />
          <span className="min-w-0 truncate">
            <span className="font-semibold">{text}</span>…
          </span>
        </>
      )}
    </div>
  )
}
