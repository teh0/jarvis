// The thread's stream: its days, its groups of lines, each line and its actions, a subagent's work opened under it.
import { memo, useContext, useState } from 'react'
import { cn } from 'cn'
import { Check, ChevronRight, Copy, Reply } from '@/components/ui/icons'
import type { ChatItem, ChatState } from '../../../../shared/chat'
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Pressable } from '@/components/ui/pressable'
import { AuthorAvatar, authorColor, useAuthorName, type Author } from '@/components/conversation/members'
import { ResultCard } from '@/components/conversation/cards'
import { resultsOf } from '@/components/conversation/results'
import { QuoteTo, type FeedMark, INDENT, type Ctx, AgentVoice, useLinks, type Block, blocksOf, atOf, dayOf, groupsOf, HOUR, DATE, FULL, headTime, isWork } from '@/components/conversation/blocks'
import { ROW, ROW_HOVER, Chevron, Event, Kept, YourWords, MessageProse, Said, Thinking, Asked, Todos } from '@/components/conversation/rows'
import { CompactWork, Burst } from '@/components/conversation/burst'
import { RunEnd } from '@/components/conversation/changes'
import { navigation } from '@/lib/navigation'
import { Thought, Writing } from '@/components/conversation/writing'
import { useCopied } from '@/lib/useCopied'
import { sameLine, sigOf, type LineProps } from '@/components/conversation/sameLine'
import { openAgentThread, useAgentLog, AgentLine } from '@/components/conversation/agents'
import { firstDrawn, Older } from '@/components/conversation/older'
import { useCardLights } from '@/components/conversation/lit'
import { AnsweredElicitation } from '@/components/question/elicitations'
import './stream.css'

/**
 * The conversation as Discord draws it: a line between two days, 'New' where you stopped reading, then each
 * group under its head. What wasn't there when the conversation opened comes in with a short fade.
 */
export function Stream({
  s,
  known,
  ctx,
  streamed = '',
  unread = '',
  voice = null,
  marks = [],
  limit,
  onOlder,
}: {
  s: ChatState
  known: Set<string>
  ctx: Ctx
  /** the text just written live: already in, no fade */
  streamed?: string
  /** the first item you haven't seen: the 'New' line before it */
  unread?: string
  /** a subagent's thread: whose words these are */
  voice?: Author | null
  /** what happened beside the words, by time (FeedMark) */
  marks?: FeedMark[]
  /** only the last groups (older.tsx, `PAGE`), the older ones on `onOlder` */
  limit?: number
  onOlder?: () => void
}): React.JSX.Element {
  useCardLights()
  const blocks = blocksOf(s, ctx.cwd)
  // The thought under way, seen live where my words will come (writing.tsx, `Thought`).
  if (s.thinkingLive) blocks.push({ kind: 'thought', id: 'thought', text: s.thinkingLive })
  if (s.streaming) blocks.push({ kind: 'writing', id: 'writing', text: s.streaming })
  const all = groupsOf(blocks, voice, unread)
  const cut = firstDrawn(all, limit)
  const groups = all.slice(cut)
  const lastId = s.items.at(-1)?.id ?? ''
  const lastBlock = blocks.at(-1)
  // A mission's ticket is carded once, when first written; later rewrites aren't news.
  const tickets = new Set<number>()
  let day = ''
  const out: React.JSX.Element[] = cut > 0 ? [<Older key="older" onClick={onOlder} />] : []
  // The marks in their time's order, each before the first group said after it; the rest at the end.
  const pending = marks.filter((m) => cut === 0 || m.at >= (groups[0]?.at ?? '')).sort((a, b) => a.at.localeCompare(b.at))
  // Marks that follow each other read as one block: tight between them, a group's gap around them.
  let afterMark = false
  const markUntil = (at: string | null): void => {
    while (pending.length > 0 && (at === null || pending[0].at <= at)) {
      const m = pending.shift()
      if (!m) break
      const mDay = dayOf(m.at)
      if (mDay && mDay !== day) {
        out.push(<DayLine key={`day-${m.id}`} iso={m.at} />)
        day = mDay
        afterMark = false
      }
      out.push(<div key={`mark-${m.id}`} className={afterMark ? 'mt-0.5' : 'mt-space-message first:mt-0'}>{m.node}</div>)
      afterMark = true
    }
  }
  for (const g of groups) {
    if (g.at) markUntil(g.at)
    afterMark = false
    const gDay = dayOf(g.at)
    if (gDay && gDay !== day) {
      out.push(<DayLine key={`day-${g.id}`} iso={g.at} />)
      day = gDay
    }
    if (g.unread) out.push(<UnreadLine key={`unread-${g.id}`} />)
    // The conversation's own words speak with its model — mine, or an agent's in its thread: the frame round the face.
    const author = g.author.kind === 'you' || g.author.model ? g.author : { ...g.author, model: s.model }
    const lines = g.blocks.map((b, k): Line => {
      const live = b.kind === 'item' && b.item.kind === 'ai' && streamed !== '' && b.item.text.trim().startsWith(streamed.trim().slice(0, 200))
      const fresh = b.kind === 'run' ? !known.has(b.id === 'fin' ? lastId : b.id.slice(4)) : b.kind !== 'writing' && b.kind !== 'thought' && !known.has(b.id) && !live
      // A reply seen being written is known once landed: it doesn't fade in again when its writing ends.
      if (live) known.add(b.id)
      return {
        block: b,
        sig: sigOf(s, b),
        author,
        head: k === 0 ? g.at || '' : null,
        working: k === 0 && s.busy && g === groups.at(-1),
        fresh,
        live: s.busy && b === lastBlock,
        settling: live,
        results: b.kind === 'burst' ? resultsOf(b.calls, tickets) : [],
        ctx,
      }
    })
    out.push(<Group key={g.id} lines={lines} />)
  }
  markUntil(null)
  return <>{out}</>
}

// A group skipped whole while none of its lines changed: walking each of 278 groups' lines on every event I write still
// took a third of the window's time (2026-11-13). The group I write in is the one drawn again.
type Line = LineProps & { results: ReturnType<typeof resultsOf> }
const Group = memo(
  function Group({ lines }: { lines: Line[] }): React.JSX.Element {
    return (
      <section className="stream-group mt-space-message flex flex-col first:mt-0">
        {lines.map((l) => (
          <BlockLine key={l.block.id} {...l} />
        ))}
      </section>
    )
  },
  (a, b) => a.lines.length === b.lines.length && a.lines.every((l, k) => sameLine(l, b.lines[k])),
)

/** '26 octobre 2026', between two days: a hairline, the date in its middle. */
export function DayLine({ iso }: { iso: string }): React.JSX.Element {
  return (
    <div role="separator" className="mx-4 mt-6 mb-2 flex h-0 items-center first:mt-2">
      <span className="h-px flex-1 bg-border-muted" aria-hidden />
      <span className="px-2 text-xs font-medium text-muted">{DATE.format(new Date(iso))}</span>
      <span className="h-px flex-1 bg-border-muted" aria-hidden />
    </div>
  )
}

/** 'New': where you stopped reading, a red hairline with its label at the right, as Discord's. */
function UnreadLine(): React.JSX.Element {
  return (
    <div data-unread role="separator" aria-label={t('conversation.unread')} className="relative mt-4 mr-4 ml-4 flex h-0 items-center">
      <span className="h-px flex-1 bg-danger" aria-hidden />
      <span className="rounded-r-xs bg-danger py-px pr-1.5 pl-1 text-xs leading-3.5 font-semibold text-default">{t('conversation.unread')}</span>
    </div>
  )
}

/**
 * One line of a group, as a Discord message: the first carries the head — the face in the 72 px gutter, the name in
 * its colour, the time —, the others show their time in the gutter under the pointer. A message (your words, mine, an
 * agent's line) lights up under the pointer and shows its actions at its top right: Reply, Copy, Open thread.
 */
function BlockLineDrawn({
  block: b,
  sig: _sig,
  author,
  head,
  working,
  fresh,
  live,
  settling = false,
  results,
  ctx,
}: {
  block: Block
  /** what the block shows, in short (`sigOf`): the line draws again only when it changes */
  sig: string
  author: Author
  /** the group's first line: its time ('' when unknown); null for the others */
  head: string | null
  /** the last group while I work: my face breathes */
  working: boolean
  fresh: boolean
  /** the last block while I work: a burst keeps its running call on its line */
  live: boolean
  /** the reply just written live, landed: its last words still coming out (writing.tsx) */
  settling?: boolean
  results: ReturnType<typeof resultsOf>
  ctx: Ctx
}): React.JSX.Element {
  const name = useAuthorName(author)
  const at = atOf(b)
  const text = b.kind === 'item' && (b.item.kind === 'you' || b.item.kind === 'ai') ? b.item.text : b.kind === 'writing' ? b.text : ''
  const agent = b.kind === 'item' && b.item.kind === 'agent' ? b.item : null
  const work = isWork(b)
  return (
    <div
      data-line
      data-you={b.kind === 'item' && b.item.kind === 'you' ? b.item.id : undefined}
      className={cn('group/line relative min-w-0', INDENT, work ? 'py-px' : 'py-0.5', !work && 'transition-colors duration-75 hover:bg-hover', head !== null && 'mt-0', fresh && 'stream-in')}
    >
      {head !== null ? (
        <>
          <AuthorAvatar author={author} working={working} size={28} className="absolute top-1 left-4" />
          <div className="flex min-w-0 items-baseline gap-2">
            <span className="truncate text-sm font-medium" style={{ color: authorColor(author) }}>
              {name}
            </span>
            {head && (
              <time dateTime={head} title={FULL.format(new Date(head))} className="shrink-0 text-xs text-muted">
                {headTime(head)}
              </time>
            )}
          </div>
        </>
      ) : (
        at && (
          <time dateTime={at} title={FULL.format(new Date(at))} className="absolute top-1 left-0 w-12 text-right text-xs leading-5 text-muted opacity-0 group-hover/line:opacity-100">
            {HOUR.format(new Date(at))}
          </time>
        )
      )}
      <div className="flex min-w-0 flex-col">
        {b.kind === 'burst' ? (
          <>
            <Burst calls={b.calls} ctx={ctx} live={live} />
            {results.length > 0 && (
              <div className="my-1 flex flex-col gap-2">
                {results.map((r) => (
                  <ResultCard key={r.id} result={r} openInside={ctx.openInside} cwd={ctx.cwd} />
                ))}
              </div>
            )}
          </>
        ) : b.kind === 'run' ? (
          <RunEnd
            durationMs={b.durationMs}
            files={b.files}
            source={b.source}
            fresh={fresh}
            onOpen={(f) => navigation.current?.openChanges?.({ project: ctx.project, cwd: ctx.cwd, head: b.head, files: b.files, file: f.file })}
          />
        ) : b.kind === 'writing' ? (
          <Writing text={b.text} links={ctx.links} refs={ctx.refs} />
        ) : b.kind === 'thought' ? (
          <Thought text={b.text} links={ctx.links} refs={ctx.refs} />
        ) : b.item.kind === 'you' ? (
          <YourWords item={b.item} ctx={ctx} jarvis={author.kind === 'jarvis'} />
        ) : b.item.kind === 'ai' ? (
          settling ? <Writing text={b.item.text} links={ctx.links} refs={ctx.refs} whole /> : <MessageProse text={b.item.text} links={ctx.links} refs={ctx.refs} />
        ) : (
          <Item item={b.item} ctx={ctx} />
        )}
      </div>
      {!work && (text || agent) && <LineActions text={text} agent={agent} ctx={ctx} />}
    </div>
  )
}

/** A line drawn again only when what it shows changed (`sameLine`): while I write, the line I write alone. */
const BlockLine = memo(BlockLineDrawn, sameLine)

/**
 * A message's actions, floating at its top right under the pointer as Discord's: Reply (the message quoted in the
 * box), Copy, and on an agent's line Open thread. Its line carries `group/line` (the thread's and the team view's).
 */
export function LineActions({ text, agent, ctx }: { text: string; agent: Extract<ChatItem, { kind: 'agent' }> | null; ctx: Ctx }): React.JSX.Element {
  const quote = useContext(QuoteTo)
  const [copied, copy] = useCopied()
  return (
    <div className="absolute -top-4 right-4 z-10 hidden items-center rounded-control border border-muted bg-base-low p-0.5 shadow-low group-hover/line:flex focus-within:flex [[data-hover]_&]:flex">
      {quote && text && (
        <Button variant="quiet" size="icon-sm" type="button"  title={t('conversation.reply')} aria-label={t('conversation.reply')} onClick={() => quote(text)}>
          <Reply className="size-4.5" />
        </Button>
      )}
      {text && (
        <Button
          variant="quiet"
          size="icon-sm"
          type="button"
          title={copied ? t('conversation.copied') : t('conversation.copy')}
          aria-label={t('conversation.copy')}
          onClick={() => copy(text)}
        >
          {copied ? <Check className="size-4.5" /> : <Copy className="size-4.5" />}
        </Button>
      )}
      {agent && (
        <Button variant="quiet" size="icon-sm" type="button" className="w-auto gap-1.5 px-2 text-sm" onClick={() => openAgentThread(ctx, agent)}>
          {t('conversation.openThread')}
          <ChevronRight className="size-3.5" />
        </Button>
      )}
    </div>
  )
}

function Item({ item, ctx }: { item: ChatItem; ctx: Ctx }): React.JSX.Element | null {
  switch (item.kind) {
    case 'you':
      return <YourWords item={item} ctx={ctx} />
    case 'ai':
      return <Said text={item.text} ctx={ctx} />
    case 'thinking':
      return <Thinking text={item.text} seconds={item.seconds} />
    case 'tools':
      return <Burst calls={item.calls} ctx={ctx} />
    case 'agent':
      return <AgentLine item={item} ctx={ctx} />
    case 'question':
      return <Asked item={item} />
    case 'elicited':
      return <AnsweredElicitation item={item} />
    case 'todos':
      return <Todos item={item} />
    case 'agentDone':
      // The agent's own line says it came back: not twice.
      return null
    case 'memory':
    case 'noted':
      return <Kept item={item} project={ctx.project} />
    case 'note':
      return (
        <Event danger={item.tone === 'error'}>
          {item.text === 'interrupted' ? (
            t('chatView.interrupted')
          ) : item.text === 'compacted' ? (
            t('chatView.compacted')
          ) : item.text.startsWith('jarvis:') ? (
            // What Jarvis wrote to the session on its own: a quiet line, its words on hover.
            <span title={item.text.slice(7)}>{t('chatView.fromJarvis')}</span>
          ) : (
            item.text
          )}
        </Event>
      )
  }
}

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
