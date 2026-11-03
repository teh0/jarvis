// A message's simple lines: your words, my words, a thought, an event, a question asked, a todo list.
import { memo, useContext, useState } from 'react'
import Markdown, { defaultUrlTransform, type Components } from 'react-markdown'
import { codeComponents } from '@/components/content/code'
import { richComponents, richRehype, richRemark } from '@/components/content/rich'
import remarkGfm from 'remark-gfm'
import { cn } from 'cn'
import { ChevronRight, FileText, Quotes } from '@/components/ui/icons'
import type { ChatItem } from '../../../../shared/chat'
import { formatDuration } from '../../../../shared/format'
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Pressable } from '@/components/ui/pressable'
import { attachedFiles, fileParts } from './attachments'
import { MediaViewer } from '@/components/ui/media-viewer'
import { ThreadImage } from '@/components/content/keep'
import { AnsweredQuestion } from '@/components/question/answered'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { refsPlugin, type Refs } from '@/components/conversation/refs'
import { fadeWords } from '@/components/conversation/smooth'
import { StateDot } from '@/components/ui/state-dot'
import { type Ctx, AgentVoice } from '@/components/conversation/blocks'

/** A row of the stream: 28 px, mono at `text-xs`, grey; the dot, then its words; a chevron at the right when it opens. */
export const ROW = 'flex h-7 w-full min-w-0 items-center gap-2 rounded-xs px-1.5 text-left font-mono text-xs text-default'
export const ROW_HOVER = 'transition-colors duration-120 hover:bg-hover'

export function Chevron({ className }: { className?: string }): React.JSX.Element {
  return <ChevronRight className={cn('size-3 shrink-0 text-faint transition-transform duration-120', className)} />
}

/** Something that happened without anyone speaking (a memory kept, an interruption, an error): one grey line. */
export function Event({ danger = false, children }: { danger?: boolean; children: React.ReactNode }): React.JSX.Element {
  return (
    <p className={cn('flex min-w-0 items-start gap-2 px-1 text-xs leading-5.5', danger ? 'text-danger-text' : 'text-muted')}>
      <StateDot state={danger ? 'danger' : 'neutral'} className="mt-2" />
      <span className="min-w-0">{children}</span>
    </p>
  )
}

/**
 * Your words, as any message on Discord: plain text on the left under your name, a quote you sent with them ('> …',
 * from 'Quote' or 'Reply') as a quote block above. Jarvis's kickoff of a subagent's thread (`jarvis`) is Markdown.
 */
export function YourWords({ item, ctx, jarvis = false }: { item: Extract<ChatItem, { kind: 'you' }>; ctx: Ctx; jarvis?: boolean }): React.JSX.Element {
  if (jarvis) return <Brief text={item.text} ctx={ctx} />
  const lines = item.text.split('\n')
  let n = 0
  while (n < lines.length && /^>/.test(lines[n])) n++
  const quoted = lines.slice(0, n).map((l) => l.replace(/^> ?/, '')).join('\n')
  const { text: rest, files } = attachedFiles(lines.slice(n).join('\n').trim())
  return (
    <div className={cn('flex min-w-0 flex-col gap-1', item.pending && 'opacity-60')}>
      {quoted && (
        <blockquote className="my-0.5 flex w-fit max-w-full items-start gap-2 rounded-control bg-input px-3 py-1.5 text-sm whitespace-pre-wrap text-muted">
          <Quotes className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          <span className="min-w-0">{quoted}</span>
        </blockquote>
      )}
      {item.images.length > 0 && <Thumbnails images={item.images} />}
      {rest && <p className="text-md whitespace-pre-wrap text-default">{rest}</p>}
      {files.length > 0 && (
        <div className="flex flex-col gap-1.5 pt-0.5">
          {files.map((f) => (
            <FileCard key={f} path={f} />
          ))}
        </div>
      )}
      {item.pending && (
        <span className="flex items-center gap-2 text-xs text-muted">
          {t('chatView.pending')}
          <Button variant="link" size="inline" type="button" onClick={() => void window.atelier.chat.stop(ctx.chatKey)} className="text-default hover:underline">
            {t('chatView.interruptToSay')}
          </Button>
        </span>
      )}
    </div>
  )
}

/**
 * A file joined to your message, as an attachment on Discord: its kind on a tile, its name, its kind and folder in grey;
 * a click opens it with the Mac's own app for it (Preview for a PDF). The path, which the AI reads, on hover.
 */
export function FileCard({ path }: { path: string }): React.JSX.Element {
  const { name, kind, folder } = fileParts(path)
  return (
    <Pressable
      onClick={() => window.atelier.revealInFinder(path)}
      title={path}
      className="flex w-fit max-w-thread min-w-0 items-center gap-3 rounded-card border border-subtle bg-input py-2 pr-4 pl-2 text-left transition-colors duration-120 hover:border-strong"
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-control bg-hover text-muted">
        <FileText className="size-5" aria-hidden />
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-sm font-medium text-default">{name}</span>
        <span className="truncate text-xs text-muted">{[kind, folder].filter(Boolean).join(' · ')}</span>
      </span>
    </Pressable>
  )
}

/** What I asked a subagent, at the top of its thread: folded under one line, all of it on a click. */
function Brief({ text, ctx }: { text: string; ctx: Ctx }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <CollapsibleTrigger className={cn(ROW, ROW_HOVER, 'group/row -ml-1.5 w-[calc(100%+12px)]')}>
        <span className="min-w-0 flex-1 truncate font-sans text-sm text-default">
          <span className="text-muted">{t('conversation.agent.brief')} · </span>
          {text.split('\n')[0]}
        </span>
        <Chevron className="group-data-[state=open]/row:rotate-90" />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <MessageProse text={text} links={ctx.links} refs={ctx.refs} className="text-sm text-default" />
      </CollapsibleContent>
    </Collapsible>
  )
}

/**
 * Markdown drops links it doesn't know: Jarvis's own are kept — a ticket (`jarvis://ticket/…`), and a picture it serves
 * (`atelier://demo/<step>`, a demo's capture), which its brain shows in a reply.
 */
const keepJarvisLinks = (url: string): string => (/^(jarvis|atelier):\/\//.test(url) ? url : defaultUrlTransform(url))

const NUMBER = /^[\s\d.,%€$+−-]+$/

/** A table's cells: one that holds a number alone reads in mono, on the right (index.css `td[data-number]`). */
const tableCells: Components = {
  td: ({ children, style }) => {
    const text = typeof children === 'string' ? children : Array.isArray(children) && children.every((c) => typeof c === 'string') ? children.join('') : ''
    return (
      <td style={style} data-number={text.trim() && NUMBER.test(text) ? '' : undefined}>
        {children}
      </td>
    )
  },
}

// Memoised: a message already said isn't parsed again on each frame of the one being written.
export const MessageProse = memo(function MessageProse({
  text,
  links,
  refs = null,
  className,
  streaming = false,
  rise = true,
  fade,
}: {
  text: string
  links: Components
  refs?: Refs
  className?: string
  /** being written: a caret at its end */
  streaming?: boolean
  /** being written: each new paragraph rises in (not when it goes on from words already shown) */
  rise?: boolean
  /** being written: the words just let out, fading in (writing.tsx) */
  fade?: Parameters<typeof fadeWords>[0]
}): React.JSX.Element {
  return (
    // Bare, the feed's whole width as Discord's (Theo, 2026-10-27), with a rhythm (index.css `.chat-prose`): a long
    // answer reads as paragraphs, not as a block (Theo, 2026-10-14, then 2026-10-25: a raw block reads as unfinished).
    <div className={cn('chat-prose min-w-0', className)} data-streaming={streaming ? '' : undefined} data-rise={streaming && rise ? '' : undefined}>
      <Markdown remarkPlugins={[remarkGfm, ...richRemark, [refsPlugin, { refs }]]} rehypePlugins={fade ? [...richRehype, [fadeWords, fade]] : richRehype} components={{ ...links, ...codeComponents, ...richComponents, ...tableCells }} urlTransform={keepJarvisLinks}>
        {text}
      </Markdown>
    </div>
  )
})

/** A subagent's words, under its line in the journal (`SubagentWork`): smaller and grey. */
export function Said({ text, ctx }: { text: string; ctx: Ctx }): React.JSX.Element {
  const agent = useContext(AgentVoice)
  return <MessageProse text={text} links={ctx.links} refs={ctx.refs} className={cn(agent && 'text-sm text-muted [&_p]:my-1.5')} />
}

/** What I thought, folded under one grey line; never open by itself. */
/** 'Thought for 3 s ›': a grey folded line, its time when the records give it (shared/chat.ts, `thinkingSince`). */
export function Thinking({ text, seconds }: { text: string; seconds?: number }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <CollapsibleTrigger className={cn(ROW, ROW_HOVER, 'group/row text-muted')}>
        <span className="size-1.5 shrink-0" aria-hidden />
        <span className="min-w-0 flex-1 truncate font-sans text-sm">{seconds ? t('chatView.thoughtFor', { duration: formatDuration(seconds * 1000) }) : t('chatView.thought')}</span>
        <Chevron className="group-data-[state=open]/row:rotate-90" />
      </CollapsibleTrigger>
      <CollapsibleContent className="max-h-60 overflow-y-auto pb-1.5 pl-4.5 text-xs leading-4.5 whitespace-pre-wrap text-muted">{text}</CollapsibleContent>
    </Collapsible>
  )
}

/** A question asked earlier and what became of it: the folded card. The one that waits is the card with its rail. */
export function Asked({ item }: { item: Extract<ChatItem, { kind: 'question' }> }): React.JSX.Element | null {
  if (item.call.status === 'running') return null
  return <AnsweredQuestion item={item} />
}

/** Its list of tasks: a grey heading with the count, one row per step — done, under way, to do. */
export function Todos({ item }: { item: Extract<ChatItem, { kind: 'todos' }> }): React.JSX.Element {
  const done = item.todos.filter((x) => x.status === 'completed').length
  return (
    <div className="flex min-w-0 flex-col px-1 font-mono text-xs">
      <span className="flex h-5.5 items-center gap-2 text-muted">
        <span className="size-1.5 shrink-0" aria-hidden />
        <span className="text-default">{t('chatView.todos')}</span>
        <span className="tabular-nums">
          {done}/{item.todos.length}
        </span>
      </span>
      {item.todos.map((x, k) => (
        <span key={k} className="flex h-5.5 min-w-0 items-center gap-2">
          <StateDot state={x.status === 'completed' ? 'neutral' : x.status === 'in_progress' ? 'active' : 'todo'} />
          <span className={cn('min-w-0 truncate', x.status === 'completed' ? 'text-faint line-through' : x.status === 'in_progress' ? 'text-default' : 'text-default')}>
            {x.status === 'in_progress' && x.activeForm ? x.activeForm : x.content}
          </span>
        </span>
      ))}
    </div>
  )
}

/** What you sent, as you saw it (Theo, 2026-10-19: the image sent must show): its thumbnails, each opened in large. */
function Thumbnails({ images }: { images: string[] }): React.JSX.Element | null {
  const [shown, setShown] = useState<number | null>(null)
  if (images.length === 0) return null
  return (
    <div className="flex flex-wrap gap-1.5">
      {images.map((src, k) => (
        <ThreadImage key={k} src={src} alt={t('chatView.imageN', { n: k + 1 })} title={t('gallery.kind.image')} onOpen={() => setShown(k)} className="max-h-40 max-w-60 rounded-md border border-strong object-contain" />
      ))}
      <MediaViewer items={images.map((src, k) => ({ kind: 'image', src, alt: t('chatView.imageN', { n: k + 1 }) }))} index={shown} onIndex={setShown} />
    </div>
  )
}
