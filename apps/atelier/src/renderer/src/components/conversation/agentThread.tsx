// A subagent's own thread, in the right-hand panel.
import { useLayoutEffect, useMemo, useRef } from 'react'
import { cn } from 'cn'
import { ArrowLeft, X } from '@/components/ui/icons'
import { chatOf, type ChatItem, type ChatState } from '../../../../shared/chat'
import { useChat } from '@/components/conversation/useChat'
import { capitalize, formatDuration } from '../../../../shared/format'
import { useNow } from '@/lib/useNow'
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import { useRefs } from '@/components/conversation/refs'
import { navigation } from '@/lib/navigation'
import { StateDot } from '@/components/ui/state-dot'
import { AuthorAvatar, authorColor, roleName, roleOf, roleThe, type Author } from '@/components/conversation/members'
import { COLUMN, INDENT, type Ctx, useLinks, HOUR } from '@/components/conversation/blocks'
import { useAgentLog, TypingDots } from '@/components/conversation/agents'
import { agentState, agentWorking } from '@/components/conversation/agentModel'
import { Stream } from '@/components/conversation/stream'

/**
 * A subagent's thread (GLOSSARY.md, 'Thread'), in the right panel as a Discord thread: its head — its face, its role,
 * its task, 'Sent by Jarvis at 14:09 · 54 s' —, then its work as messages: my brief, its words, its calls folded,
 * its report; growing while it works. Read from its own transcript; the main conversation stays on the left.
 */
export function AgentThread({
  chatKey,
  project,
  cwd,
  callId,
  known: given = { type: '', task: '', at: '' },
  onClose,
  back = '',
}: {
  chatKey: string
  project: string
  cwd: string
  callId: string
  /** what its line knew: its type, its task, when it was sent — for an agent sent by another one */
  known?: { type: string; task: string; at: string }
  onClose: () => void
  /** where `onClose` goes back to, when it does (a ticket's tab): '←' before its face instead of × at the right */
  back?: string
}): React.JSX.Element {
  const { s } = useChat(chatKey, project)
  const item = s.agents.get(callId)
  const tick = useNow(!!item && agentWorking(item))
  const state = item ? agentState(item, tick) : { running: false, failed: false, asks: false, elapsed: 0 }
  const log = useAgentLog(chatKey, project, callId, state.running, true)
  const links = useLinks((url) => navigation.current?.openUrl(url, project))
  const refs = useRefs(project)
  // The same across renders — it draws again on each frame the main conversation writes —: its lines aren't drawn again (stream.tsx).
  const ctx = useMemo<Ctx>(() => ({ cwd, links, chatKey, project, openInside: (url) => navigation.current?.openUrl(url, project), refs }), [cwd, links, chatKey, project, refs])
  const role = roleOf(item?.call.input.subagent_type ?? given.type)
  const str = (v: unknown): string => (typeof v === 'string' ? v : '')
  // Its model as its own thread says it, else as its line knew it.
  const author: Author = { kind: 'agent', role, model: log?.model || item?.model || str(item?.call.input.model) }
  // Its report, at the end, when its own words didn't already end on it.
  const report = item && !state.running && !/^Async agent launched/i.test(item.call.result) ? item.call.result.trim() : ''
  const items: ChatItem[] = [...(log?.items ?? [])]
  const lastSaid = items.findLast((x) => x.kind === 'ai')
  if (report && (lastSaid?.kind !== 'ai' || lastSaid.text.trim() !== report)) items.push({ kind: 'ai', id: 'report', text: report, ...(item?.endedAt ? { at: new Date(item.endedAt).toISOString() } : {}) })
  const thread: ChatState | null = log || report ? { ...(log ?? chatOf([])), items, busy: state.running, streaming: '' } : null
  const known = useRef<Set<string> | null>(null)
  if (known.current === null && thread) known.current = new Set(items.map((x) => x.id))
  // Stuck to its end while it grows, unless you scroll up.
  const scroller = useRef<HTMLDivElement>(null)
  const stuck = useRef(true)
  useLayoutEffect(() => {
    if (scroller.current && stuck.current) scroller.current.scrollTop = scroller.current.scrollHeight
  })
  const sent = item?.at || given.at
  const sentAt = sent ? HOUR.format(new Date(sent)) : ''
  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex shrink-0 flex-col gap-1.5 border-b border-region py-3 pr-2 pl-4">
        <div className="flex min-w-0 items-center gap-2.5">
          {back && (
            <Button variant="quiet" size="icon-sm" type="button" onClick={onClose} title={back} aria-label={back} className="-ml-2">
              <ArrowLeft className="size-4" />
            </Button>
          )}
          <AuthorAvatar author={author} size={32} />
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="flex min-w-0 items-baseline gap-2">
              <span className="truncate text-sm font-medium" style={{ color: authorColor(author) }}>
                {roleName(role)}
              </span>
              <span className="shrink-0 font-mono text-xs text-muted">{str(item?.call.input.subagent_type) || given.type}</span>
            </span>
            <span className="truncate text-sm text-default">{str(item?.call.input.description) || given.task}</span>
          </div>
          {!back && (
            <Button variant="quiet" size="icon-sm" type="button" onClick={onClose} title={t('conversation.agent.close')} aria-label={t('conversation.agent.close')} className="self-start">
              <X className="size-4" />
            </Button>
          )}
        </div>
        <span className={cn('flex items-center gap-1.5 text-xs text-muted', back ? 'pl-19' : 'pl-10.5')}>
          {state.failed && <StateDot state="danger" />}
          {sentAt && t('conversation.agent.sentBy', { time: sentAt })}
          {state.elapsed >= 1000 && <span className="font-mono tabular-nums">· {formatDuration(state.elapsed)}</span>}
        </span>
      </header>
      <div
        ref={scroller}
        onScroll={(e) => {
          const z = e.currentTarget
          stuck.current = z.scrollHeight - z.scrollTop - z.clientHeight < 32
        }}
        className="relative min-h-0 flex-1 overflow-y-auto"
      >
        <div className={COLUMN}>
          {thread ? (
            <Stream s={thread} known={known.current ?? new Set()} ctx={ctx} voice={author} />
          ) : (
            <p className={cn(INDENT, 'text-sm text-muted')}>{t(state.running ? 'conversation.agent.starting' : 'conversation.agent.noWork')}</p>
          )}
        </div>
      </div>
      <div className="flex h-7 shrink-0 items-center gap-1.5 px-4 text-xs text-default" role="status">
        {state.running && (
          <>
            <TypingDots />
            <span className="truncate">{capitalize(t('conversation.typing.one', { names: roleThe(role) }))}…</span>
          </>
        )}
      </div>
    </div>
  )
}
