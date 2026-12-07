// A message's simple lines: your words, my words, a thought, an event, a question asked, a todo list.
import { memo, useContext, useState } from 'react'
import { placed } from '../../../../shared/inlineImages'
import Markdown, { defaultUrlTransform, type Components } from 'react-markdown'
import { codeComponents } from '@/components/content/code'
import { InlineCode, MessageFolders } from '@/components/conversation/fileLinks'
import { foldersOf } from '@/components/conversation/fileLinkModel'
import { richComponents, richRehype, richRemark } from '@/components/content/rich'
import remarkGfm from 'remark-gfm'
import { cn } from 'cn'
import { Brain, CheckBold, ChevronRight, ClipboardCheck, ListChecked, NotebookFill, Quotes, type LucideIcon } from '@/components/ui/icons'
import { CardHead, ThreadCard } from '@/components/conversation/threadCard'
import type { ChatItem } from '../../../../shared/chat'
import { formatDuration } from '../../../../shared/format'
import { t } from '../../../../shared/i18n'
import { attachedFiles } from './attachments'
import { FileCard } from './attachmentCards'
import { MediaViewer } from '@/components/ui/media-viewer'
import { ThreadImage } from '@/components/content/keep'
import { AnsweredQuestion } from '@/components/question/answered'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { refsPlugin, type Refs } from '@/components/conversation/refs'
import { fadeWords } from '@/components/conversation/smooth'
import { StateDot } from '@/components/ui/state-dot'
import { Pressable } from '@/components/ui/pressable'
import { navigation } from '@/lib/navigation'
import { type Ctx, AgentVoice } from '@/components/conversation/blocks'

/** A row of the stream: 28 px, mono at `text-xs`, grey; the dot, then its words; a chevron at the right when it opens. */
export const ROW = 'flex h-7 w-full min-w-0 items-center gap-2 rounded-control px-1.5 text-left font-mono text-xs text-default'
export const ROW_HOVER = 'transition-colors duration-120 hover:bg-hover'

/** The way into a row's detail: faint, in the ink of the words once the row is under the pointer. */
export function Chevron({ className }: { className?: string }): React.JSX.Element {
  return <ChevronRight data-chevron className={cn('size-3 shrink-0 text-faint transition-[transform,color,opacity] duration-120 group-hover/row:text-default', className)} />
}

/**
 * Something that happened without anyone speaking (a memory kept, an interruption, an error): one grey line, its dot —
 * or its kind's icon (`icon`: the notebook of a memory).
 */
export function Event({ danger = false, icon: Icon, children }: { danger?: boolean; icon?: LucideIcon; children: React.ReactNode }): React.JSX.Element {
  return (
    <p className={cn('flex min-w-0 items-start gap-2 px-1 text-xs leading-5.5', danger ? 'text-danger-text' : 'text-muted')}>
      {Icon ? <Icon className="mt-1 size-3.5 shrink-0 -mx-1" aria-hidden /> : <StateDot state={danger ? 'danger' : 'neutral'} className="mt-2" />}
      <span className="min-w-0">{children}</span>
    </p>
  )
}

/**
 * What I kept, in one line: a remark written to the project's memory, or a line noted in its « À faire » at your word —
 * a click on that one opens the list beside the conversation.
 */
export function Kept({ item, project }: { item: Extract<ChatItem, { kind: 'memory' | 'noted' }>; project: string }): React.JSX.Element {
  if (item.kind === 'memory')
    return (
      <Event icon={NotebookFill}>
        <span className="text-default">{t('chatView.remembered')}</span> {item.text}
      </Event>
    )
  return (
    <Event icon={ListChecked}>
      <Pressable onClick={() => navigation.current?.openTodos?.(project)} className="text-left transition-colors duration-120 hover:text-default">
        <span className="text-default">{t('chatView.noted')}</span> {item.text}
      </Pressable>
    </Event>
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
    <div className="flex min-w-0 flex-col gap-1">
      {quoted && (
        <blockquote className="my-0.5 flex w-fit max-w-full items-start gap-2 rounded-control bg-input px-3 py-1.5 text-sm whitespace-pre-wrap text-muted">
          <Quotes className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          <span className="min-w-0">{quoted}</span>
        </blockquote>
      )}
      {(rest || item.images.length > 0) && <WordsAndImages text={rest} images={item.images} />}
      {files.length > 0 && (
        <div className="flex flex-col gap-1.5 pt-0.5">
          {files.map((f) => (
            <FileCard key={f} path={f} />
          ))}
        </div>
      )}
    </div>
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
/**
 * Jarvis's own addresses kept; a picture's path on the Mac (`/…/x.png`, `file://…`) read through `atelier://picture`, so
 * what a session made shows in the thread rather than in a preview it must open (main/questionVisuals.ts bounds it).
 */
const keepJarvisLinks = (url: string, key: string): string => {
  if (/^(jarvis|atelier):\/\//.test(url)) return url
  const path = url.startsWith('file://') ? decodeURIComponent(url.slice(7)) : url
  if (key === 'src' && path.startsWith('/') && !path.startsWith('//')) return `atelier://picture/?path=${encodeURIComponent(path)}`
  return defaultUrlTransform(url)
}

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
      {/* A file a message names is a link to it (fileLinks.tsx); a name alone is looked for in the folders it names too. */}
      <MessageFolders.Provider value={foldersOf(text)}>
        <Markdown remarkPlugins={[remarkGfm, ...richRemark, [refsPlugin, { refs }]]} rehypePlugins={fade ? [...richRehype, [fadeWords, fade]] : richRehype} components={{ ...links, ...codeComponents, code: InlineCode, ...richComponents, ...tableCells }} urlTransform={keepJarvisLinks}>
          {text}
        </Markdown>
      </MessageFolders.Provider>
    </div>
  )
})

/** A subagent's words, under its line in the journal (`SubagentWork`): smaller and grey. */
export function Said({ text, ctx }: { text: string; ctx: Ctx }): React.JSX.Element {
  const agent = useContext(AgentVoice)
  return <MessageProse text={text} links={ctx.links} refs={ctx.refs} className={cn(agent && 'text-sm text-muted [&_p]:my-1.5')} />
}

/**
 * 'Thought for 3 s ›': a folded line in the faintest ink, under the actions' (Theo, 2026-12-04: the work must not drown
 * my words), its time when the records give it (shared/chat.ts, `thinkingSince`); never open by itself.
 */
export function Thinking({ text, seconds }: { text: string; seconds?: number }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <CollapsibleTrigger className={cn(ROW, ROW_HOVER, 'group/row text-faint hover:text-muted')}>
        <Brain className="size-3.5 shrink-0" aria-hidden />
        <span className="min-w-0 flex-1 truncate font-sans text-sm">{seconds ? t('chatView.thoughtFor', { duration: formatDuration(seconds * 1000) }) : t('chatView.thought')}</span>
        <Chevron className="group-data-[state=open]/row:rotate-90" />
      </CollapsibleTrigger>
      <CollapsibleContent className="max-h-60 overflow-y-auto pb-1.5 pl-7 text-xs leading-4.5 whitespace-pre-wrap text-muted">{text}</CollapsibleContent>
    </Collapsible>
  )
}

/** A question asked earlier and what became of it: the folded card. The one that waits is the card with its rail. */
export function Asked({ item }: { item: Extract<ChatItem, { kind: 'question' }> }): React.JSX.Element | null {
  if (item.call.status === 'running') return null
  return <AnsweredQuestion item={item} />
}

/**
 * Its list of tasks, as a card of the thread: « Tâches » and how many are done, one line per step in words — a check
 * once done (its words grey), the dot at work on the one under way, an empty ring for those to come.
 */
export function Todos({ item }: { item: Extract<ChatItem, { kind: 'todos' }> }): React.JSX.Element {
  const done = item.todos.filter((x) => x.status === 'completed').length
  return (
    <ThreadCard className="my-1 gap-1 py-2.5">
      <CardHead icon={ClipboardCheck} kind={t('chatView.todos')} end={<span className="font-mono text-muted tabular-nums">{done}/{item.todos.length}</span>} />
      <ul className="flex min-w-0 flex-col">
        {item.todos.map((x, k) => (
          <li key={k} className="flex h-6 min-w-0 items-center gap-2 text-sm">
            <span className="grid size-3.5 shrink-0 place-items-center" aria-label={t(`chatView.todoState.${x.status}`)}>
              {x.status === 'completed' ? <CheckBold className="size-3.5 text-success-text" /> : <StateDot state={x.status === 'in_progress' ? 'active' : 'todo'} />}
            </span>
            <span className={cn('min-w-0 truncate', x.status === 'completed' ? 'text-muted line-through decoration-border-strong' : x.status === 'in_progress' ? 'text-strong' : 'text-default')}>
              {x.status === 'in_progress' && x.activeForm ? x.activeForm : x.content}
            </span>
          </li>
        ))}
      </ul>
    </ThreadCard>
  )
}

/**
 * What you sent, as you saw it (Theo, 2026-10-19: the image sent must show): your words, each image placed in them by
 * its tag (`[Image 1]`, shared/inlineImages.ts; Theo, 2026-11-04: « voici un screen qui le montre ») shown there, in
 * its place; the images no tag placed above the words, as thumbnails. Each opened in large.
 */
function WordsAndImages({ text, images }: { text: string; images: string[] }): React.JSX.Element {
  const [shown, setShown] = useState<number | null>(null)
  const { parts, rest } = placed(text, images.length)
  const image = (k: number, className: string): React.JSX.Element => (
    <ThreadImage key={`i${k}`} src={images[k]} alt={t('chatView.imageN', { n: k + 1 })} title={t('gallery.kind.image')} onOpen={() => setShown(k)} className={className} />
  )
  return (
    <>
      {rest.length > 0 && <div className="flex flex-wrap gap-1.5">{rest.map((k) => image(k, 'max-h-40 max-w-60 rounded-card border border-subtle object-contain transition-colors duration-200 hover:border-normal'))}</div>}
      {parts.length > 0 && (
        <div className="text-md whitespace-pre-wrap text-default">
          {parts.map((p, k) => ('image' in p ? <span key={k} className="my-1.5 block">{image(p.image, 'max-h-72 max-w-full rounded-card border border-subtle object-contain transition-colors duration-200 hover:border-normal')}</span> : <span key={k}>{p.text}</span>))}
        </div>
      )}
      <MediaViewer items={images.map((src, k) => ({ kind: 'image', src, alt: t('chatView.imageN', { n: k + 1 }) }))} index={shown} onIndex={setShown} />
    </>
  )
}
