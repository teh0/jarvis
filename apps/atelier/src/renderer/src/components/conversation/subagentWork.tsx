// A subagent's work as it goes, under its line in a ticket's card: the chat's own rows.
import { useState } from 'react'
import { cn } from 'cn'
import type { ChatItem } from '../../../../shared/chat'
import { t } from '../../../../shared/i18n'
import { Pressable } from '@/components/ui/pressable'
import { AgentVoice, type Ctx, useLinks } from '@/components/conversation/blocks'
import { ROW, ROW_HOVER, Chevron, MessageProse } from '@/components/conversation/rows'
import { CompactWork } from '@/components/conversation/burst'
import { useAgentLog } from '@/components/conversation/agents'
import { Item } from '@/components/conversation/stream'

/**
 * A subagent's work as it goes — what it read, ran, wrote, said —, the chat's own rows: in a ticket's
 * card, under its phase (Theo, 2026-10-19: the subagents' work must stand out more).
 */
export function SubagentWork({
  chatKey,
  project,
  cwd,
  callId,
  running,
  onOpenInside,
  compact = false,
}: {
  /** at a glance: its reads and commands folded, its words and its changes in sight */
  compact?: boolean
  chatKey: string
  project: string
  cwd: string
  callId: string
  running: boolean
  onOpenInside: (url: string) => void
}): React.JSX.Element {
  const links = useLinks(onOpenInside)
  const log = useAgentLog(chatKey, project, callId, running, true)
  const ctx: Ctx = { cwd, links, chatKey, project }
  // Its brief, folded: the row already says its task, the work is what's looked at.
  const [brief, setBrief] = useState(false)
  if (!log) return <p className="font-mono text-xs text-muted">{t('chatView.agentStarting')}</p>
  const [first, ...rest] = log.items
  const briefed = first?.kind === 'you'
  const items = (briefed ? rest : log.items).filter((x) => !compact || x.kind !== 'thinking')
  // The tools in a row between two things said make one burst: their calls merged.
  const shown: ChatItem[] = []
  for (const x of items) {
    const last = shown.at(-1)
    if (x.kind === 'tools' && last?.kind === 'tools') shown[shown.length - 1] = { ...last, calls: [...last.calls, ...x.calls] }
    else shown.push(x)
  }
  return (
    <AgentVoice.Provider value>
    <CompactWork.Provider value={compact}>
    <div className="flex min-w-0 flex-col gap-1">
      {briefed && (
        <Pressable onClick={() => setBrief(!brief)} className={cn(ROW, ROW_HOVER, 'group/row text-muted')} data-state={brief ? 'open' : 'closed'}>
          <span className="size-1.5 shrink-0" aria-hidden />
          <span className="min-w-0 flex-1 truncate">{t('chatView.agentBrief')}</span>
          <Chevron className="group-data-[state=open]/row:rotate-90" />
        </Pressable>
      )}
      {briefed && brief && <MessageProse text={first.text} links={ctx.links} className="pl-4.5 text-sm text-muted" />}
      {shown.map((x) => (
        <Item key={x.id} item={x} ctx={ctx} />
      ))}
    </div>
    </CompactWork.Provider>
    </AgentVoice.Provider>
  )
}
