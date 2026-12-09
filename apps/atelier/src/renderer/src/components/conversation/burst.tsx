// My technical work folded in a sentence, the call running under it, and a call's output.
import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { cn } from 'cn'
import { categoryOf, type ToolCall } from '../../../../shared/chat'
import { formatDuration } from '../../../../shared/format'
import { useNow } from '@/lib/useNow'
import { t } from '../../../../shared/i18n'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { StateDot } from '@/components/ui/state-dot'
import { Book, FileText, Globe, Pencil, Plug, Search, Terminal, type LucideIcon } from '@/components/ui/icons'
import { errorLines, outcomeOf } from '@/components/conversation/commands'
import { verbOf, shownTarget, burstSentence, editStat, editLines, commandDoing, readableCommand } from '@/components/conversation/tools'
import type { Ctx } from '@/components/conversation/blocks'
import { ROW, ROW_HOVER, Chevron } from '@/components/conversation/rows'
import { backgroundable } from '@/components/conversation/turnModel'
import { ToBackground } from '@/components/conversation/toBackground'
import './burst.css'
import '@/components/ui/shimmer.css'

/** An agent's work shown at a glance (a ticket's card): only its changes stand, the rest folds into one sentence. */
export const CompactWork = createContext(false)

/**
 * Tool calls in a row fold into one sentence inside my message (Theo, 2026-10-27, Discord's codes) — 'I read 6
 * files and ran 3 commands ›' — that opens on the rows; what failed and what still runs stay in sight under it.
 * `live`: the burst I'm in, whose last call keeps its line under the sentence.
 */
export function Burst({ calls, ctx, live = false }: { calls: ToolCall[]; ctx: Ctx; live?: boolean }): React.JSX.Element {
  const compact = useContext(CompactWork)
  const [open, setOpen] = useState(false)
  // At a glance (a ticket's card), what I changed stands on its own; the rest folds, however few.
  const standing = compact ? calls.filter((c) => editStat(c) !== null) : []
  const rest = compact ? calls.filter((c) => editStat(c) === null) : calls
  const running = rest.filter((c) => c.status === 'running')
  const failed = rest.filter((c) => c.status === 'error')
  const done = rest.filter((c) => c.status === 'done')
  const folds = done.length > 0
  // Under the sentence, one line that stays (Theo, 2026-10-26: a command must not flash on screen and vanish
  // like a blink): the call running, else the last one done until the next begins. The next call takes
  // the same line — its words change in place — instead of a row that appears, then folds away a moment later.
  // Once the burst is behind me, its last call folds into the sentence too.
  const tail = folds && !compact ? (running[0] ?? (live ? done.at(-1) : undefined)) : undefined
  const folded = tail ? done.filter((c) => c !== tail) : done
  return (
    <div className="flex min-w-0 flex-col">
      {folds ? (
        folded.length > 0 && (
          <Collapsible open={open} onOpenChange={setOpen}>
            <CollapsibleTrigger className={cn(ROW, ROW_HOVER, 'group/row')}>
              <StateDot state="neutral" />
              <span className="min-w-0 flex-1 truncate font-sans text-sm text-muted">{burstSentence(folded)}</span>
              <Chevron className="group-data-[state=open]/row:rotate-90" />
            </CollapsibleTrigger>
            <CollapsibleContent className="flex flex-col pl-4.5">
              {folded.map((c) => (
                <ToolRow key={c.id} call={c} ctx={ctx} />
              ))}
            </CollapsibleContent>
          </Collapsible>
        )
      ) : (
        done.map((c) => <ToolRow key={c.id} call={c} ctx={ctx} />)
      )}
      {failed.map((c) => (
        <ToolRow key={c.id} call={c} ctx={ctx} />
      ))}
      {tail && <ToolRow key="tail" call={tail} ctx={ctx} />}
      {running
        .filter((c) => c !== tail)
        .map((c) => (
          <ToolRow key={c.id} call={c} ctx={ctx} />
        ))}
      {standing.map((c) => (
        <ToolRow key={c.id} call={c} ctx={ctx} />
      ))}
    </div>
  )
}

/** When each running call was first seen here: the transcript gives a call no start, the screen counts from its arrival. */
const seenRunning = new Map<string, number>()

/** How long a call has run, ticking each second while it does; 0 once it's done. */
function useElapsed(id: string, running: boolean): number {
  const now = useNow(running)
  if (!running) {
    seenRunning.delete(id)
    return 0
  }
  if (!seenRunning.has(id)) seenRunning.set(id, Date.now())
  return now - (seenRunning.get(id) ?? now)
}

/** A call's kind, by its icon: a terminal, a page read, a pencil, a lens, the globe, a plug for another server's tool. */
export function callIcon(name: string): LucideIcon {
  if (name === 'Skill') return Book
  const k = categoryOf(name)
  return k === 'bash' ? Terminal : k === 'read' ? FileText : k === 'edit' ? Pencil : k === 'search' ? Search : k === 'web' ? Globe : Plug
}

/** A call in words a person reads, and the real thing beside it: a command by its description, then the command itself. */
export function callWords(call: ToolCall, cwd: string): { title: string; detail: string } {
  if (call.name !== 'Bash') return { title: verbOf(call.name), detail: shownTarget(call, cwd) }
  const command = typeof call.input.command === 'string' ? call.input.command : ''
  const description = typeof call.input.description === 'string' ? call.input.description : ''
  return { title: commandDoing(command, description, cwd), detail: readableCommand(command, cwd) }
}

/**
 * One call, one line (Theo, 2026-12-04, after Conductor): its kind's icon, a short title in words, the real thing grey
 * in mono beside it — the command, the file and its `+28 −9` —, at its end what came out of it (« 79 tests ✓ », « PR
 * #17 », commands.ts), how long it has run while it does, a chevron to its raw detail; failed, its error's first lines. While it runs, its title shimmers; done, it goes quiet. A command's terminal opens by itself, unfolding, only
 * once it has run three seconds (opening a few ms before folding again stutters), and folds once it's done, unless you
 * opened it.
 */
export function ToolRow({ call, ctx, toBackground = false }: { call: ToolCall; ctx: Ctx; toBackground?: boolean }): React.JSX.Element {
  const running = call.status === 'running'
  const failed = call.status === 'error'
  const bash = call.name === 'Bash'
  const [chosen, setChosen] = useState<boolean | null>(null)
  // The live line holds one call after another: what you opened was the one before.
  const [shown, setShown] = useState(call.id)
  if (shown !== call.id) {
    setShown(call.id)
    setChosen(null)
  }
  const stat = editStat(call)
  const elapsed = useElapsed(call.id, running)
  // Never opened by itself: what a command prints comes at its end, an open well would only hold its `$` line and « … ».
  const open = chosen ?? false
  const Icon = callIcon(call.name)
  const words = callWords(call, ctx.cwd)
  const title = words.title
  // A command said in words is read by them: its raw line is in its terminal, a click away (Theo, 2026-12-09: « brouillon »).
  const detail = bash && typeof call.input.description === 'string' && call.input.description.trim() ? '' : words.detail
  const outcome = outcomeOf(call)
  const errors = failed ? errorLines(call) : []
  // A command the turn waits on: its line as long as its words, « Mettre en fond » right after (Theo, 2026-12-09).
  const inBackground = toBackground && running && backgroundable(call)
  return (
    <Collapsible open={open} onOpenChange={setChosen} data-live={running ? call.id : undefined} className="flex min-w-0 flex-col">
      <div className="flex min-w-0 items-center">
        <CollapsibleTrigger className={cn(ROW, ROW_HOVER, 'group/row min-w-0', inBackground ? 'w-fit max-w-full' : 'flex-1')}>
          <Icon className={cn('size-3.5 shrink-0', running ? 'text-default' : failed ? 'text-danger-text' : 'text-faint')} aria-hidden />
          <span className={cn('max-w-[60%] shrink-0 truncate font-sans text-sm', running ? 'shimmer-text' : failed ? 'text-default' : 'text-muted')}>{title}</span>
          {detail && detail !== title && (
            <span className={cn('min-w-0 truncate transition-colors duration-200', running ? 'text-muted' : 'text-faint')} title={detail}>
              {detail}
            </span>
          )}
          {stat && (
            <span className="shrink-0 tabular-nums">
              <span className="text-success-text">+{stat.plus}</span> <span className="text-danger-text">−{stat.minus}</span>
            </span>
          )}
          <span className="flex-1" />
          {outcome && <span className={cn('shrink-0 pl-2 font-sans text-xs tabular-nums', outcome.danger ? 'text-danger-text' : 'text-muted')}>{outcome.text}</span>}
          {running && elapsed >= 1000 && <span className="shrink-0 text-faint tabular-nums">{formatDuration(elapsed)}</span>}
          <Chevron className="group-data-[state=open]/row:rotate-90" />
        </CollapsibleTrigger>
        {/* What this command makes the turn wait on can go on in the background: right after its time (⌃B). */}
        {inBackground && <ToBackground chatKey={ctx.chatKey} toolUseId={call.id} />}
      </div>
      {/* A failure says what went wrong without a click: its first lines, mono and quiet, under its line. */}
      {failed && !open && errors.length > 0 && (
        <div className="-mt-0.5 mb-1 flex min-w-0 flex-col pl-7 font-mono text-xs leading-4.5 text-muted">
          {errors.map((l, k) => (
            <span key={k} className="truncate">
              {l}
            </span>
          ))}
        </div>
      )}
      <CollapsibleContent className="call-detail pl-7">
        <div>
          <Output call={call} />
        </div>
      </CollapsibleContent>
    </Collapsible>
  )
}


/**
 * A dark well for what the machine answered: the floor's ground under the thread's cards, their hairline and radius
 * (cards.css), mono, scrolled inside, never the window.
 */
export const WELL = 'my-1 max-h-65 max-w-reading overflow-auto rounded-control border border-subtle bg-base-lowest px-3 py-2 font-mono text-xs leading-4.5 whitespace-pre-wrap break-all'

/** A well that failed: its whole frame in a soft red, its words red — no rail at its left. */
const FAILED_FRAME = 'border-danger/45'
export const FAILED = `${FAILED_FRAME} text-danger-text`

/** What a call did: a command's terminal, an edit as a diff, else its answer. */
function Output({ call }: { call: ToolCall }): React.JSX.Element {
  const i = call.input
  const s = (v: unknown): string => (typeof v === 'string' ? v : '')
  if (call.name === 'Bash') return <TerminalOutput call={call} />
  if (call.name === 'Edit' || call.name === 'MultiEdit' || call.name === 'Write') {
    const edits = call.name === 'Edit' ? [i] : call.name === 'MultiEdit' && Array.isArray(i.edits) ? (i.edits as Record<string, unknown>[]) : []
    const lines =
      call.name === 'Write'
        ? s(i.content).split('\n').slice(0, 400).map((text) => ({ sign: '+' as const, text }))
        : edits.flatMap((e) => editLines(s(e.old_string), s(e.new_string)))
    return (
      <div className="flex flex-col">
        <div className={cn(WELL, 'px-0 py-1 whitespace-pre')}>
          {lines.map((l, n) => (
            <div
              key={n}
              className={cn('px-3', l.sign === '-' ? 'bg-danger/12 text-danger-text' : l.sign === '+' ? 'bg-success/12 text-success-text' : 'text-faint')}
            >
              <span className="mr-2 inline-block w-2 select-none">{l.sign === ' ' ? ' ' : l.sign}</span>
              {l.text || ' '}
            </div>
          ))}
        </div>
        {call.status === 'error' && <div className={cn(WELL, FAILED)}>{call.result}</div>}
      </div>
    )
  }
  return <div className={cn(WELL, call.status === 'error' && FAILED)}>{call.status === 'running' ? '…' : call.result.trim() || t('chatView.noOutput')}</div>
}

/**
 * A command's terminal inside its row: the command on its `$` line, held at the top, then what it printed; its frame
 * red when it failed. Its last lines in sight while it runs.
 */
function TerminalOutput({ call }: { call: ToolCall }): React.JSX.Element {
  const box = useRef<HTMLDivElement>(null)
  const running = call.status === 'running'
  useEffect(() => {
    if (running && box.current) box.current.scrollTop = box.current.scrollHeight
  }, [running, call.result])
  const command = typeof call.input.command === 'string' ? call.input.command : ''
  return (
    <div ref={box} className={cn(WELL, 'px-0 py-0 text-default', call.status === 'error' && FAILED_FRAME)}>
      {/* Its command on a line of its own, stuck at the top while what it prints scrolls under it. */}
      <div className="sticky top-0 border-b border-subtle bg-base-lowest px-3 py-1.5 text-muted">
        <span className="text-faint select-none">$ </span>
        {command}
      </div>
      <div className={cn('px-3 py-2', running && 'font-sans text-muted')}>{running ? t('chatView.outputAtEnd') : call.result.trim() || t('chatView.noOutput')}</div>
    </div>
  )
}
