// A run of work between two of my messages: its actions one per line, in time; a long run folded in one line.
import { useState } from 'react'
import { cn } from 'cn'
import { t } from '../../../../shared/i18n'
import type { ToolCall } from '../../../../shared/chat'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Layers, Search } from '@/components/ui/icons'
import type { Block, Ctx } from '@/components/conversation/blocks'
import { ROW, ROW_HOVER, Chevron, Thinking } from '@/components/conversation/rows'
import { ToolRow } from '@/components/conversation/burst'
import { actionsOf, callsOf, exploreSummary, turnSummary, type Action } from '@/components/conversation/turnModel'
import { targetOf } from '@/components/conversation/tools'
import '@/components/ui/shimmer.css'
import './turnWork.css'

type Work = Extract<Block, { kind: 'work' }>

/** Past this many actions, a run folds into one line: a few read at a glance, a long run would bury the words. */
const FOLD = 4

/**
 * A run of work between two of my messages, flat (Theo, 2026-12-09: « on s'y perd… trop d'imbrication »): its actions
 * one per line, in the order they came, under the words that announced them — one level, a click on a line for its
 * detail. A longer run folds into « 7 actions · 79 tests ✓ · PR #17 › »; while I work, the action going on stays in
 * sight under it, the last line of the thread. A run that only thought is its thought's own line.
 */
export function TurnWork({ block, ctx }: { block: Work; ctx: Ctx }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const calls = callsOf(block.items)
  if (calls.length === 0) return <Thought items={block.items} />
  const actions = actionsOf(block.items)
  const row = (a: Action): React.JSX.Element => (a.kind === 'call' ? <ToolRow key={a.id} call={a.call} ctx={ctx} toBackground /> : <Explored key={a.id} calls={a.calls} ctx={ctx} />)
  if (actions.length <= FOLD) return <div className="-mx-1.5 flex max-w-reading min-w-0 flex-col">{actions.map(row)}</div>
  // Folded: all of it once done; while I work, all but the action going on, kept under the fold.
  const folded = block.live ? actions.slice(0, -1) : actions
  const foldedCalls = folded.flatMap((a) => (a.kind === 'call' ? [a.call] : a.calls))
  // What came out of them, after their count: the tests, the PR, what failed — the files changed have the turn's card.
  const outcome = turnSummary({ calls: foldedCalls, files: 0, durationMs: 0, live: false }).slice(1)
  const parts = [{ text: t('chatView.turn.actions', { count: folded.length }) }, ...outcome]
  return (
    <div className="-mx-1.5 flex max-w-reading min-w-0 flex-col">
      <Collapsible open={open} onOpenChange={setOpen} className="flex min-w-0 flex-col">
        <CollapsibleTrigger data-turn-work className={cn(ROW, ROW_HOVER, 'group/row font-sans text-sm text-muted hover:text-default')}>
          <Layers className="size-3.5 shrink-0 text-faint" aria-hidden />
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
        <CollapsibleContent className="turn-detail flex flex-col">{folded.map(row)}</CollapsibleContent>
      </Collapsible>
      {block.live && row(actions.at(-1)!)}
    </div>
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

/**
 * What only looked, in a row, in one line — « J'ai exploré le code · 6 lectures », the files it read —: nothing to open,
 * the names are what it read.
 */
function Explored({ calls, ctx }: { calls: ToolCall[]; ctx: Ctx }): React.JSX.Element {
  const names = [...new Set(calls.flatMap((c) => (c.name === 'Read' ? [targetOf(c, ctx.cwd).split('/').pop() ?? ''] : [])).filter(Boolean))]
  const running = calls.some((c) => c.status === 'running')
  return (
    <div className={cn(ROW, 'cursor-default')}>
      <Search className={cn('size-3.5 shrink-0', running ? 'text-default' : 'text-faint')} aria-hidden />
      <span className={cn('shrink-0 font-sans text-sm', running ? 'shimmer-text' : 'text-muted')}>{exploreSummary(calls)}</span>
      <span className="min-w-0 truncate text-faint" title={names.join(', ')}>
        {names.join(', ')}
      </span>
    </div>
  )
}
