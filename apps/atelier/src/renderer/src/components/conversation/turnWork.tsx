// A turn's work in one folded line, its detail one line per action, and while I work the one action going on.
import { useState } from 'react'
import { cn } from 'cn'
import type { ToolCall } from '../../../../shared/chat'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Search } from '@/components/ui/icons'
import type { Block, Ctx } from '@/components/conversation/blocks'
import { ROW, ROW_HOVER, Chevron, Thinking } from '@/components/conversation/rows'
import { ToolRow } from '@/components/conversation/burst'
import { actionsOf, backgroundable, callsOf, exploreSummary, turnSummary } from '@/components/conversation/turnModel'
import { targetOf } from '@/components/conversation/tools'
import { TypingDots } from '@/components/conversation/agents'
import { useSince } from '@/components/conversation/live'
import { ToBackground } from '@/components/conversation/toBackground'
import '@/components/ui/shimmer.css'
import './turnWork.css'

type Work = Extract<Block, { kind: 'work' }>

/**
 * A turn's work, folded (Theo, 2026-12-04: « ça devient très verbeux visuellement… je veux un truc stylé »; after Codex,
 * Linear, Conductor): one grey line that says what came out of it — « J'ai travaillé 3 min 41 s · 2 fichiers modifiés ·
 * 79 tests ✓ · PR #17 › », what failed in the danger's ink — and opens on one line per action, the exploring folded in
 * one. While I work it says « Je travaille », and under it only the action going on, in place: the next one takes its
 * line, nothing piles up — with the typing dots and my turn's time, the live line of my message. A turn that only
 * thought is its thought's own line; the others' thoughts aren't shown.
 */
export function TurnWork({ block, ctx }: { block: Work; ctx: Ctx }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const elapsed = useSince(block.since, block.live)
  const calls = callsOf(block.items)
  if (calls.length === 0) return <Thought items={block.items} />
  const actions = actionsOf(block.items)
  const summary = turnSummary({ calls, files: block.files, durationMs: block.durationMs, live: block.live })
  // While I work, my turn's time right after « Je travaille », as the finished line says its own.
  const parts = block.live && elapsed ? [summary[0], { text: elapsed }, ...summary.slice(1)] : summary
  // Going on now: the call running, else the last one, until the next takes its line.
  const now = block.live ? (calls.findLast((c) => c.status === 'running') ?? calls.at(-1)) : undefined
  // The commands the turn waits on, that can go to the background instead (⌃B); a subagent has it on its own line.
  const waits = block.live ? calls.filter((c) => c.name === 'Bash' && backgroundable(c)) : []
  return (
    <Collapsible open={open} onOpenChange={setOpen} className="flex min-w-0 flex-col">
      <div className="flex min-w-0 items-center">
        <CollapsibleTrigger data-turn-work className="group/row -ml-1.5 flex h-7 w-fit max-w-full min-w-0 items-center gap-1.5 rounded-control px-1.5 text-left text-sm text-muted transition-colors duration-120 hover:bg-hover hover:text-default">
          {/* While I work, Discord's « is typing » and my turn's time: the live line, nothing else says it (live.tsx). */}
          {block.live && <TypingDots className="mr-0.5 scale-80 text-faint" />}
          <span className="min-w-0 truncate">
            {parts.map((p, k) => (
              <span key={k} className={cn(p.danger && 'text-danger-text')}>
                {k > 0 && ' · '}
                {p.text}
              </span>
            ))}
          </span>
          <Chevron className="group-data-[state=open]/row:rotate-90" />
        </CollapsibleTrigger>
        {waits.length > 0 && <ToBackground chatKey={ctx.chatKey} toolUseId={waits.length === 1 ? waits[0].id : undefined} />}
      </div>
      <CollapsibleContent className="turn-detail -mx-1.5 flex max-w-reading flex-col">
        {actions.map((a) => (a.kind === 'call' ? <ToolRow key={a.id} call={a.call} ctx={ctx} /> : <Explored key={a.id} calls={a.calls} ctx={ctx} />))}
      </CollapsibleContent>
      {now && !open && (
        <div className="turn-detail -mx-1.5 flex max-w-reading flex-col">
          <ToolRow key="now" call={now} ctx={ctx} />
        </div>
      )}
    </Collapsible>
  )
}

/** A turn that only thought: its thoughts in one folded line, « J'ai réfléchi 12 s ». */
function Thought({ items }: { items: Work['items'] }): React.JSX.Element {
  const thoughts = items.flatMap((x) => (x.kind === 'thinking' ? [x] : []))
  const seconds = thoughts.reduce((n, x) => n + (x.seconds ?? 0), 0)
  return (
    <div className="-mx-1.5 flex max-w-reading flex-col">
      <Thinking text={thoughts.map((x) => x.text).join('\n\n')} seconds={seconds || undefined} />
    </div>
  )
}

/** What only looked, in a row, in one line — « J'ai exploré le code · 6 lectures », the files it read —, each one opened. */
function Explored({ calls, ctx }: { calls: ToolCall[]; ctx: Ctx }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const names = [...new Set(calls.flatMap((c) => (c.name === 'Read' ? [targetOf(c, ctx.cwd).split('/').pop() ?? ''] : [])).filter(Boolean))]
  return (
    <Collapsible open={open} onOpenChange={setOpen} className="flex min-w-0 flex-col">
      <CollapsibleTrigger className={cn(ROW, ROW_HOVER, 'group/row')}>
        <Search className="size-3.5 shrink-0 text-faint" aria-hidden />
        <span className="shrink-0 font-sans text-sm text-muted">{exploreSummary(calls)}</span>
        <span className="min-w-0 truncate text-faint">{names.join(', ')}</span>
        <span className="flex-1" />
        <Chevron className="group-data-[state=open]/row:rotate-90" />
      </CollapsibleTrigger>
      <CollapsibleContent className="flex flex-col pl-5.5">
        {calls.map((c) => (
          <ToolRow key={c.id} call={c} ctx={ctx} />
        ))}
      </CollapsibleContent>
    </Collapsible>
  )
}
