// A turn's work in one folded line, its detail one line per action, and while I work the one action going on.
import { useState } from 'react'
import { cn } from 'cn'
import type { ToolCall } from '../../../../shared/chat'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { FileText } from '@/components/ui/icons'
import type { Block, Ctx } from '@/components/conversation/blocks'
import { ROW, ROW_HOVER, Chevron, Thinking } from '@/components/conversation/rows'
import { ToolRow } from '@/components/conversation/burst'
import { actionsOf, callsOf, looksSummary, turnSummary, type Action } from '@/components/conversation/turnModel'
import { targetOf } from '@/components/conversation/tools'
import '@/components/ui/shimmer.css'
import './turnWork.css'

type Work = Extract<Block, { kind: 'work' }>

/**
 * A turn's work, folded (Theo, 2026-12-04: « ça devient très verbeux visuellement… je veux un truc stylé »; after Codex,
 * Linear, Conductor): one grey line — « J'ai travaillé 4 min · 5 commandes · 3 fichiers modifiés › » — that opens on one
 * line per action. While I work it says « Je travaille · 2 commandes », and under it only the action going on, in place:
 * the next one takes its line, nothing piles up. A turn that only thought is its thought's own line.
 */
export function TurnWork({ block, ctx }: { block: Work; ctx: Ctx }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const calls = callsOf(block.items)
  const actions = actionsOf(block.items)
  if (calls.length === 0) return <div className="turn-detail -mx-1.5 flex max-w-reading flex-col">{actions.map((a) => <ActionRow key={a.id} action={a} ctx={ctx} />)}</div>
  const { head, failed } = turnSummary({ calls, files: block.files, durationMs: block.durationMs, live: block.live })
  // Going on now: the call running, else the last one, until the next takes its line.
  const now = block.live ? (calls.findLast((c) => c.status === 'running') ?? calls.at(-1)) : undefined
  return (
    <Collapsible open={open} onOpenChange={setOpen} className="flex min-w-0 flex-col">
      <CollapsibleTrigger data-turn-work className="group/row -ml-1.5 flex h-7 w-fit max-w-full min-w-0 items-center gap-1.5 rounded-control px-1.5 text-left text-sm text-muted transition-colors duration-120 hover:bg-hover hover:text-default">
        <span className="min-w-0 truncate">{head}</span>
        {failed && <span className="shrink-0 text-danger-text">· {failed}</span>}
        <Chevron className="group-data-[state=open]/row:rotate-90" />
      </CollapsibleTrigger>
      <CollapsibleContent className="turn-detail -mx-1.5 flex max-w-reading flex-col">
        {actions.map((a) => (
          <ActionRow key={a.id} action={a} ctx={ctx} />
        ))}
      </CollapsibleContent>
      {now && !open && (
        <div className="turn-detail -mx-1.5 flex max-w-reading flex-col">
          <ToolRow key="now" call={now} ctx={ctx} />
        </div>
      )}
    </Collapsible>
  )
}

/** A line of the detail: a thought folded, a call, the reads in a row folded together. */
function ActionRow({ action, ctx }: { action: Action; ctx: Ctx }): React.JSX.Element {
  if (action.kind === 'thinking') return <Thinking text={action.item.text} seconds={action.item.seconds} />
  if (action.kind === 'call') return <ToolRow call={action.call} ctx={ctx} />
  return <Looks calls={action.calls} ctx={ctx} />
}

/** Reads and searches in a row, in one line: how many, and the names they read — opened, each one on its own line. */
function Looks({ calls, ctx }: { calls: ToolCall[]; ctx: Ctx }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const names = calls.map((c) => (c.name === 'Read' ? (targetOf(c, ctx.cwd).split('/').pop() ?? '') : `"${targetOf(c, ctx.cwd)}"`)).filter(Boolean)
  return (
    <Collapsible open={open} onOpenChange={setOpen} className="flex min-w-0 flex-col">
      <CollapsibleTrigger className={cn(ROW, ROW_HOVER, 'group/row')}>
        <FileText className="size-3.5 shrink-0 text-faint" aria-hidden />
        <span className="shrink-0 font-sans text-sm text-muted">{looksSummary(calls)}</span>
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
