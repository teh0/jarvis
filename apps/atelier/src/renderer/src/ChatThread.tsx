import { useEffect, useMemo, useRef, useState } from 'react'
import Markdown, { defaultUrlTransform, type Components } from 'react-markdown'
import { codeComponents } from '@/components/design/code'
import remarkGfm from 'remark-gfm'
import { cn } from 'cn'
import {
  ArrowUp,
  BookmarkCheck,
  Bot,
  Brain,
  Check,
  ChevronRight,
  Copy,
  CornerDownRight,
  FileCode,
  FileText,
  Globe,
  ImagePlus,
  ListChecks,
  Pencil,
  Search,
  Sparkles,
  Square,
  SquareTerminal,
  Wrench,
  X,
} from 'lucide-react'
import type { Ask } from '../../shared/entities'
import { chatOf, stepState, stepsOf, type Block, type ChatItem, type ChatState, type ToolCall } from '../../shared/chat'
import { useChat } from './useChat'
import { formatDuration } from '../../shared/format'
import { t, type MessageKey } from '../../shared/i18n'
import { Button } from '@/components/ui/button'
import { StateIcon } from '@/components/design/state'
import QuestionCard from './QuestionCard'
import Shade from './Shade'

/**
 * Jarvis in a chat (decision 024), the way Claude Desktop shows a conversation: what you said,
 * what it says as it writes, what it did gathered in one line you open, its subagents as cards,
 * its questions as cards in the thread, its task list. The same session as the terminal, read
 * from its transcript, then live.
 */
export default function ChatThread({
  chatKey,
  project,
  cwd,
  folder,
  ask,
  onOpenInside,
  onToTerminal,
  closed = '',
  footer,
  scene = false,
}: {
  chatKey: string
  project: string
  /** its working folder: paths are shown relative to it */
  cwd: string
  /** its drafts' folder: where its questions are answered */
  folder: string
  /** the question that waits for the person */
  ask: Ask | null
  /** a web link: in Jarvis's browser, beside the conversation */
  onOpenInside: (url: string) => void
  /** move the session to the terminal; without it, the chat offers no way there */
  onToTerminal?: () => void
  /** the session to read when it is closed (a finished release): its conversation is still there */
  closed?: string
  /** in place of the composer, when the session can't be written to */
  footer?: React.ReactNode
  /** the discussion as a scene (Scene, below): the words very large, the work in a panel on the right */
  scene?: boolean
}): React.JSX.Element {
  const { s, known, loads } = useChat(chatKey, project, closed)
  const [busySince, setBusySince] = useState<number | null>(null)
  useEffect(() => setBusySince(s.busy ? (busySince ?? Date.now()) : null), [s.busy])

  // Stuck to the bottom until you scroll up to read. What arrives pushes the conversation up
  // smoothly (Theo, 2026-10-14, after Factory's chat): each frame covers part of the way left, so a
  // new message slides into place instead of the thread jumping. Opening a conversation goes
  // straight to its end.
  const scroller = useRef<HTMLDivElement>(null)
  const stuck = useRef(true)
  const jumped = useRef(false)
  // A fresh reading opens at its end.
  useEffect(() => {
    jumped.current = false
  }, [loads])
  const following = useRef(0)
  useEffect(() => {
    const z = scroller.current
    if (!z || !stuck.current) return
    if (!jumped.current) {
      z.scrollTop = z.scrollHeight
      if (s.items.length > 0) jumped.current = true
      return
    }
    if (following.current) return
    const step = (): void => {
      const left = z.scrollHeight - z.clientHeight - z.scrollTop
      if (!stuck.current || left < 1) {
        following.current = 0
        return
      }
      z.scrollTop += Math.max(1, left * 0.2)
      following.current = requestAnimationFrame(step)
    }
    following.current = requestAnimationFrame(step)
  })
  useEffect(() => () => cancelAnimationFrame(following.current), [])

  const send = (text: string, images: Pasted[]): void => {
    stuck.current = true
    void window.atelier.chat.send(chatKey, text, images.map((i) => ({ mediaType: i.mediaType, data: i.data })))
  }

  const links: Components = {
    a: ({ href, children }) => (
      <a
        href={href}
        onClick={(e) => {
          e.preventDefault()
          if (!href) return
          if (href.startsWith('jarvis://ticket/')) window.dispatchEvent(new CustomEvent('jarvis:open-ticket', { detail: href.slice(16) }))
          else if (/^https?:/.test(href)) e.metaKey ? void window.open(href) : onOpenInside(href)
        }}
        title={href}
      >
        {children}
      </a>
    ),
  }
  const ctx: Ctx = { cwd, links, chatKey, project }
  const onScroll = (e: React.UIEvent<HTMLDivElement>): void => {
    // Our own glide down isn't the person scrolling: only a move away from the end unsticks.
    if (following.current) return
    const z = e.currentTarget
    stuck.current = z.scrollHeight - z.scrollTop - z.clientHeight < 32
  }
  const onWheel = (e: React.WheelEvent): void => {
    if (e.deltaY < 0) {
      stuck.current = false
      cancelAnimationFrame(following.current)
      following.current = 0
    }
  }

  if (scene)
    return (
      <Scene
        s={s}
        known={known}
        ask={ask}
        folder={folder}
        ctx={ctx}
        busySince={busySince}
        scroll={{ ref: scroller, onScroll, onWheel }}
        composer={footer ?? <Composer busy={s.busy} onSend={send} onStop={() => void window.atelier.chat.stop(chatKey)} onToTerminal={onToTerminal} glass />}
      />
    )

  return (
    <div className="flex h-full min-h-0 flex-col bg-surface-travail">
      <div
        ref={scroller}
        onScroll={onScroll}
        onWheel={onWheel}
        className="min-h-0 flex-1 overflow-y-auto"
      >
        <div className="mx-auto flex w-full max-w-[760px] flex-col gap-4 px-6 pt-6 pb-4">
          {s.items.length === 0 && !s.streaming && !ask && <p className="py-10 text-center text-ui text-muted-foreground">{t('chatView.empty')}</p>}
          {stepsOf(s.items).map((b) =>
            b.kind === 'step' ? (
              <Step key={b.id} block={b} ctx={ctx} fresh={(id) => !known.has(id)} />
            ) : (
              <div key={b.id} className={cn('flex min-w-0 flex-col', !known.has(b.id) && 'anim-arrive')}>
                <Item item={b.item} ctx={ctx} />
              </div>
            ),
          )}
          {s.streaming && <Prose text={s.streaming} links={links} />}
          {ask && <QuestionCard key={ask.qid} ask={ask} folderId={folder} />}
          {s.busy && !ask && <Working since={busySince} />}
        </div>
      </div>
      {footer ?? <Composer busy={s.busy} onSend={send} onStop={() => void window.atelier.chat.stop(chatKey)} onToTerminal={onToTerminal} />}
    </div>
  )
}

type Ctx = { cwd: string; links: Components; chatKey: string; project: string }

/**
 * A step (shared/chat.ts `stepsOf`): a dot in the margin — at work while one of its tools runs, at
 * rest once done — what Jarvis said, and the work it did for it set in under it. No line: the dot
 * and the indent say it (Theo, 2026-10-14, after Factory).
 */
function Step({ block, ctx, fresh }: { block: Extract<Block, { kind: 'step' }>; ctx: Ctx; fresh: (id: string) => boolean }): React.JSX.Element {
  const state = stepState(block)
  // Once the step stops working, what it did folds into one line: what's left is what it said and
  // what it asks (Theo, 2026-10-14). While it works, every line shows.
  const folded = block.work.filter((w) => FOLDABLE.includes(w.kind))
  const fold = state !== 'active' && folded.length >= 2
  return (
    <div className={cn('relative min-w-0 pl-5', fresh(block.id) && 'anim-arrive')}>
      {/* Centred on its first line: a message's (22 px), or a tool line's. */}
      <span
        aria-hidden
        className={cn(
          'absolute left-[1px] size-[9px] rounded-full transition-colors duration-500',
          block.text ? 'top-[7px]' : 'top-[-1px]',
          state === 'active' && 'bg-etat-actif shadow-[0_0_0_3px_color-mix(in_oklab,var(--etat-actif)_25%,transparent)]',
          state === 'waitingOnYou' && 'bg-etat-attention shadow-[0_0_0_3px_color-mix(in_oklab,var(--etat-attention)_25%,transparent)]',
          state === 'done' && 'bg-etat-succes',
        )}
      />
      {block.text && <Said text={block.text.text} links={ctx.links} />}
      {/* Its work, set in under what it said: it belongs to it. */}
      <div className={cn('flex min-w-0 flex-col gap-2', block.text && 'pl-5')}>
        {fold && <WorkFold items={folded} ctx={ctx} />}
        {block.work
          .filter((w) => !fold || !FOLDABLE.includes(w.kind))
          .map((w) => (
            <div key={w.id} className={cn('flex min-w-0 flex-col', fresh(w.id) && 'anim-arrive')}>
              <Item item={w} ctx={ctx} />
            </div>
          ))}
      </div>
    </div>
  )
}

// ── What the thread shows ──────────────────────────────────────────────────

function Item({ item, ctx }: { item: ChatItem; ctx: Ctx }): React.JSX.Element | null {
  switch (item.kind) {
    case 'you':
      return (
        <div className="group/msg ml-16 flex flex-col self-end">
          <div className="whitespace-pre-wrap rounded-lg border bg-card px-3.5 py-2.5 text-lecture">
            {item.images > 0 && <div className="mb-1 text-note text-muted-foreground">{t('chatView.images', { count: item.images })}</div>}
            {item.text}
          </div>
          <MessageActions text={item.text} end />
        </div>
      )
    case 'ai':
      return <Said text={item.text} links={ctx.links} />
    case 'thinking':
      return <Thinking text={item.text} />
    case 'tools':
      return <Tools calls={item.calls} ctx={ctx} />
    case 'agent':
      return <Agent item={item} ctx={ctx} />
    case 'question':
      return <Asked item={item} />
    case 'todos':
      return <Todos item={item} />
    case 'memory':
      return (
        <div className="flex items-start gap-2 text-note text-muted-foreground">
          <BookmarkCheck className="mt-[2px] size-3.5 shrink-0" />
          <span>
            <span className="font-medium text-foreground/80">{t('chatView.remembered')}</span> {item.text}
          </span>
        </div>
      )
    case 'note':
      return (
        <div className={cn('flex items-center gap-2 text-note', item.tone === 'error' ? 'text-danger' : 'text-muted-foreground')}>
          {item.tone === 'error' && <StateIcon state="error" size={12} />}
          {item.text === 'interrupted' ? t('chatView.interrupted') : item.text === 'compacted' ? t('chatView.compacted') : item.text}
        </div>
      )
  }
}

/** Markdown drops links it doesn't know: Jarvis's own (`jarvis://ticket/…`) are kept. */
const keepJarvisLinks = (url: string): string => (url.startsWith('jarvis://') ? url : defaultUrlTransform(url))

function Prose({ text, links }: { text: string; links: Components }): React.JSX.Element {
  return (
    // A readable measure (about 72 characters), air between paragraphs, a slightly taller line: a
    // long answer reads as paragraphs, not as a block (Theo, 2026-10-14).
    <div className="prose prose-sm min-w-0 max-w-[72ch] text-lecture leading-[1.65] [&>*:first-child]:mt-0 [&>*:last-child]:mb-0 prose-pre:max-w-none prose-pre:overflow-x-auto prose-pre:max-w-full [&_pre_code]:bg-transparent [&_pre_code]:p-0 text-foreground prose-headings:font-semibold prose-h1:text-page prose-h2:text-lecture prose-h3:text-lecture prose-p:my-3 prose-li:my-1 prose-ul:my-3 prose-ol:my-3 prose-pre:my-2 prose-pre:rounded-md prose-pre:border prose-pre:bg-muted prose-pre:text-note prose-pre:text-foreground prose-code:rounded prose-code:bg-muted prose-code:px-1 prose-code:py-0.5 prose-code:font-mono prose-code:text-note prose-code:before:content-none prose-code:after:content-none prose-table:text-ui prose-a:text-foreground prose-a:underline-offset-2 dark:prose-invert">
      <Markdown remarkPlugins={[remarkGfm]} components={{ ...links, ...codeComponents }} urlTransform={keepJarvisLinks}>
        {text}
      </Markdown>
    </div>
  )
}

/** What Jarvis said: its text, and « Copier » on hover. */
function Said({ text, links }: { text: string; links: Components }): React.JSX.Element {
  return (
    <div className="group/msg flex min-w-0 flex-col">
      <Prose text={text} links={links} />
      <MessageActions text={text} />
    </div>
  )
}

/**
 * What one does with a message, under it, as ChatGPT does: copy, as an icon, shown on hover. Its
 * row keeps its room, so it never covers what follows. `end` puts it under your messages, on the right.
 */
function MessageActions({ text, end = false }: { text: string; end?: boolean }): React.JSX.Element {
  const [copied, setCopied] = useState(false)
  return (
    <div className={cn('flex h-6 items-center opacity-0 transition-opacity group-hover/msg:opacity-100', end ? 'justify-end' : '-ml-1')}>
      <button
        type="button"
        title={copied ? t('chatView.copied') : t('chatView.copy')}
        aria-label={t('chatView.copy')}
        onClick={() => {
          void navigator.clipboard.writeText(text)
          setCopied(true)
          setTimeout(() => setCopied(false), 1200)
        }}
        className="flex size-6 items-center justify-center rounded text-muted-foreground hover:bg-accent hover:text-foreground"
      >
        {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
      </button>
    </div>
  )
}

/** A line you open: its icon, its words, a chevron. */
const FOLDABLE: ChatItem['kind'][] = ['tools', 'thinking', 'agent']

/** A finished step's work in one line — « 4 fichiers lus · 3 commandes · 1 agent » —, unfolded on a click. */
function WorkFold({ items, ctx }: { items: ChatItem[]; ctx: Ctx }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const summary = summaryOf(items)
  return (
    <div className="-my-1.5">
      <Fold icon={<ListChecks className="size-3.5 shrink-0" />} label={summary} open={open} onToggle={() => setOpen(!open)} />
      {open && (
        <div className="ml-[13px] flex flex-col gap-2 border-l py-1 pl-2">
          {items.map((w) => (
            <Item key={w.id} item={w} ctx={ctx} />
          ))}
        </div>
      )}
    </div>
  )
}

/** « 4 fichiers lus · 3 commandes · 1 agent »: a step's work in a few words. */
function summaryOf(items: ChatItem[]): string {
  const counts = new Map<string, number>()
  for (const w of items) {
    if (w.kind === 'tools') for (const c of w.calls) counts.set(categoryOf(c.name), (counts.get(categoryOf(c.name)) ?? 0) + 1)
    if (w.kind === 'agent') counts.set('agent', (counts.get('agent') ?? 0) + 1)
  }
  return [...counts.entries()].map(([k, n]) => t(`chatView.summary.${k}` as MessageKey, { count: n })).join(' · ') || t('chatView.thinking')
}

function Fold({
  icon,
  label,
  detail,
  open,
  onToggle,
  state,
}: {
  icon: React.ReactNode
  label: React.ReactNode
  detail?: React.ReactNode
  open: boolean
  onToggle: () => void
  state?: 'active' | 'error' | null
}): React.JSX.Element {
  return (
    <button
      type="button"
      onClick={onToggle}
      className="group/fold flex h-7 w-full min-w-0 items-center gap-2 rounded-md px-1.5 text-left text-ui text-muted-foreground hover:bg-accent/60 hover:text-foreground"
    >
      {state === 'active' ? <StateIcon state="active" muted size={13} /> : state === 'error' ? <StateIcon state="error" size={13} /> : icon}
      <span className="shrink-0">{label}</span>
      {detail && <span className="min-w-0 flex-1 truncate font-mono text-note">{detail}</span>}
      {!detail && <span className="flex-1" />}
      <ChevronRight className={cn('size-3.5 shrink-0 opacity-0 transition-transform group-hover/fold:opacity-100', open && 'rotate-90 opacity-100')} />
    </button>
  )
}

function Thinking({ text }: { text: string }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  return (
    <div>
      <Fold icon={<Brain className="size-3.5 shrink-0" />} label={t('chatView.thinking')} open={open} onToggle={() => setOpen(!open)} />
      {open && <div className="ml-[22px] whitespace-pre-wrap border-l pl-3 text-ui text-muted-foreground italic">{text}</div>}
    </div>
  )
}

// ── Tool calls ─────────────────────────────────────────────────────────────

type Category = 'read' | 'edit' | 'bash' | 'search' | 'web' | 'jarvis' | 'other'

const shortName = (name: string): string => name.split('__').pop() ?? name
const isJarvis = (name: string): boolean => name.startsWith('mcp__atelier__')

function categoryOf(name: string): Category {
  if (name === 'Read') return 'read'
  if (['Write', 'Edit', 'MultiEdit', 'NotebookEdit'].includes(name)) return 'edit'
  if (['Bash', 'BashOutput', 'KillShell'].includes(name)) return 'bash'
  if (['Grep', 'Glob', 'WebSearch', 'ToolSearch'].includes(name)) return 'search'
  if (name === 'WebFetch') return 'web'
  if (isJarvis(name)) return 'jarvis'
  return 'other'
}

const ICONS: Record<Category, typeof FileText> = { read: FileText, edit: Pencil, bash: SquareTerminal, search: Search, web: Globe, jarvis: Sparkles, other: Wrench }

/** A call's verb, in French when we know it. */
export function verbOf(name: string): string {
  const key = `chatView.tool.${isJarvis(name) ? shortName(name) : name}` as MessageKey
  const v = t(key)
  if (v !== key) return v
  // Another server's tool: « server · tool ».
  const parts = name.split('__')
  return parts.length >= 3 ? `${parts[1]} · ${parts.slice(2).join('__')}` : name
}

/** What a call worked on, in a few characters. */
export function targetOf(c: ToolCall, cwd: string): string {
  const i = c.input
  const s = (v: unknown): string => (typeof v === 'string' ? v : '')
  const rel = (p: string): string => (cwd && p.startsWith(`${cwd}/`) ? p.slice(cwd.length + 1) : p)
  switch (c.name) {
    case 'Read':
    case 'Write':
    case 'Edit':
    case 'MultiEdit':
      return rel(s(i.file_path))
    case 'NotebookEdit':
      return rel(s(i.notebook_path))
    case 'Bash':
      return s(i.description) || s(i.command)
    case 'Grep':
    case 'Glob':
      return s(i.pattern)
    case 'WebFetch':
      return s(i.url)
    case 'WebSearch':
    case 'ToolSearch':
      return s(i.query)
    case 'Skill':
      return s(i.skill) || s(i.command)
  }
  if (isJarvis(c.name)) return s(i.ticket) || s(i.name) || s(i.title) || s(i.state) || s(i.url) || s(i.what)
  const first = Object.values(i).find((v) => typeof v === 'string')
  return typeof first === 'string' ? first : ''
}

/** Tool calls in a row: one line that sums them up (« 3 fichiers lus · 2 commandes »), opened on each. */
function Tools({ calls, ctx }: { calls: ToolCall[]; ctx: Ctx }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const running = calls.find((c) => c.status === 'running')
  const failed = calls.some((c) => c.status === 'error')
  const counts = new Map<Category, number>()
  for (const c of calls) counts.set(categoryOf(c.name), (counts.get(categoryOf(c.name)) ?? 0) + 1)
  const summary = [...counts.entries()].map(([k, n]) => t(`chatView.summary.${k}` as MessageKey, { count: n })).join(' · ')
  const only = calls.length === 1 ? calls[0] : null
  const lead = only ?? running
  const Icon = ICONS[categoryOf((lead ?? calls[0]).name)]
  return (
    <div className="-my-1.5">
      {/* The call at work changes: its line comes in, like a new one. */}
      <div key={lead?.id ?? 'summary'} className="anim-arrive">
      <Fold
        icon={<Icon className="size-3.5 shrink-0" />}
        label={lead ? verbOf(lead.name) : summary}
        detail={lead ? targetOf(lead, ctx.cwd) : undefined}
        state={running ? 'active' : failed && !open ? 'error' : null}
        open={open}
        onToggle={() => setOpen(!open)}
      />
      </div>
      {open && (
        <div className="ml-[13px] flex flex-col border-l pl-2">
          {only ? <Output call={only} /> : calls.map((c) => <CallLine key={c.id} call={c} cwd={ctx.cwd} />)}
        </div>
      )}
    </div>
  )
}

function CallLine({ call, cwd, unfolded = false }: { call: ToolCall; cwd: string; unfolded?: boolean }): React.JSX.Element {
  const [open, setOpen] = useState(unfolded)
  const Icon = ICONS[categoryOf(call.name)]
  return (
    <div className="anim-arrive">
      <Fold
        icon={<Icon className="size-3.5 shrink-0" />}
        label={verbOf(call.name)}
        detail={targetOf(call, cwd)}
        state={call.status === 'running' ? 'active' : call.status === 'error' ? 'error' : null}
        open={open}
        onToggle={() => setOpen(!open)}
      />
      {open && (
        <div className="ml-[13px] border-l pl-2">
          <Output call={call} />
        </div>
      )}
    </div>
  )
}

/** What a call did: a command and its output, an edit as a diff, else its answer. */
function Output({ call }: { call: ToolCall }): React.JSX.Element {
  const i = call.input
  const s = (v: unknown): string => (typeof v === 'string' ? v : '')
  const block = 'max-h-[260px] overflow-auto whitespace-pre-wrap break-all rounded-md border bg-muted/50 px-2.5 py-2 font-mono text-note'
  if (call.name === 'Edit' || call.name === 'MultiEdit') {
    const edits = call.name === 'Edit' ? [i] : Array.isArray(i.edits) ? (i.edits as Record<string, unknown>[]) : []
    return (
      <div className="my-1 flex flex-col gap-1.5">
        {edits.map((e, k) => (
          <div key={k} className={cn(block, 'whitespace-pre')}>
            {editLines(s(e.old_string), s(e.new_string)).map((l, n) => (
              <div
                key={n}
                className={l.sign === '-' ? 'bg-diff-retrait-fond text-diff-retrait-texte' : l.sign === '+' ? 'bg-diff-ajout-fond text-diff-ajout-texte' : 'text-muted-foreground'}
              >
                {l.sign} {l.text}
              </div>
            ))}
          </div>
        ))}
        {call.status === 'error' && <div className={cn(block, 'text-danger')}>{call.result}</div>}
      </div>
    )
  }
  return (
    <div className="my-1 flex flex-col gap-1.5">
      {call.name === 'Bash' && <div className={block}>$ {s(i.command)}</div>}
      {call.name === 'Write' && <div className={block}>{s(i.content).slice(0, 4000)}</div>}
      {call.name !== 'Write' && (
        <div className={cn(block, call.status === 'error' && 'text-danger')}>
          {call.status === 'running' ? '…' : call.result.trim() || t('chatView.noOutput')}
        </div>
      )}
    </div>
  )
}

/** An edit as diff lines: what both sides share at the start and the end stays plain. */
function editLines(before: string, after: string): { sign: ' ' | '-' | '+'; text: string }[] {
  const a = before.split('\n')
  const b = after.split('\n')
  let head = 0
  while (head < a.length && head < b.length && a[head] === b[head]) head++
  let tail = 0
  while (tail < a.length - head && tail < b.length - head && a[a.length - 1 - tail] === b[b.length - 1 - tail]) tail++
  return [
    ...a.slice(0, head).map((text) => ({ sign: ' ' as const, text })),
    ...a.slice(head, a.length - tail).map((text) => ({ sign: '-' as const, text })),
    ...b.slice(head, b.length - tail).map((text) => ({ sign: '+' as const, text })),
    ...a.slice(a.length - tail).map((text) => ({ sign: ' ' as const, text })),
  ]
}

// ── Subagents, questions, tasks ────────────────────────────────────────────

/**
 * A subagent: its card says what it does right now (its last call, from its own transcript), how
 * many tools it used and for how long; opened, its whole thread as the chat shows any other. Read
 * from its transcript every two seconds while it works: it runs apart, and the chat's stream
 * doesn't carry it.
 */
function Agent({ item, ctx }: { item: Extract<ChatItem, { kind: 'agent' }>; ctx: Ctx }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const c = item.call
  const running = c.status === 'running'
  const s = (v: unknown): string => (typeof v === 'string' ? v : '')
  const first = c.result.split('\n').find((l) => l.trim()) ?? ''
  const [log, setLog] = useState<ChatState | null>(null)
  useEffect(() => {
    if (typeof window.atelier.chat.agent !== 'function') return
    let alive = true
    const read = (): void =>
      void window.atelier.chat.agent(ctx.chatKey, c.id, ctx.project).then((records) => {
        if (alive && records.length > 0) setLog(chatOf(records))
      })
    // While it works, as it goes; once done, when opened.
    if (!running && !open) return
    read()
    if (!running) return
    const timer = setInterval(read, 2000)
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [running, open, ctx.chatKey, c.id])
  const items = log?.items ?? item.items
  // What it does right now: its last call, else its last words.
  const lastCall = [...(log?.calls.values() ?? [])].at(-1)
  const p = item.progress
  const now = lastCall ? `${verbOf(lastCall.name)} ${targetOf(lastCall, ctx.cwd)}`.trim() : p?.lastTool ? verbOf(p.lastTool) : ''
  const figures = p && p.tools > 0 ? [t('chatView.agentTools', { count: p.tools }), p.durationMs > 0 ? formatDuration(p.durationMs) : ''] : []
  return (
    <div className="rounded-lg border bg-card">
      <button type="button" onClick={() => setOpen(!open)} className="flex w-full items-center gap-2.5 px-3 py-2 text-left">
        {running ? <StateIcon state="active" size={14} /> : c.status === 'error' ? <StateIcon state="error" size={14} /> : <Bot className="size-3.5 shrink-0 text-muted-foreground" />}
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline gap-2">
            <span className="truncate text-ui font-medium">{s(c.input.description) || 'Agent'}</span>
            <span className="shrink-0 font-mono text-micro text-muted-foreground">{s(c.input.subagent_type)}</span>
          </span>
          <span className="block truncate text-note text-muted-foreground">
            {running ? [now || t('chatView.agentStarting'), ...figures].filter(Boolean).join(' · ') : first}
          </span>
        </span>
        <ChevronRight className={cn('size-3.5 shrink-0 text-muted-foreground transition-transform', open && 'rotate-90')} />
      </button>
      {open && (
        <div className="flex flex-col gap-3 border-t px-3 py-3">
          {items.map((x) => (
            <Item key={x.id} item={x} ctx={ctx} />
          ))}
          {running && <Working since={null} />}
          {c.result && (
            <div>
              <div className="mb-1 text-note text-muted-foreground">{t('chatView.agentResult')}</div>
              <Prose text={c.result} links={ctx.links} />
            </div>
          )}
        </div>
      )}
    </div>
  )
}

/** A question asked earlier, and the answer it got. The one that waits is a card at the bottom. */
function Asked({ item }: { item: Extract<ChatItem, { kind: 'question' }> }): React.JSX.Element | null {
  if (item.call.status === 'running') return null
  return (
    <div className="rounded-lg border px-3 py-2.5">
      {item.questions.map((q, k) => (
        <div key={k} className={cn(k > 0 && 'mt-2')}>
          {q.header && <div className="text-note text-muted-foreground">{q.header}</div>}
          <div className="text-ui">{q.question}</div>
        </div>
      ))}
      {item.call.result && (
        <div className="mt-2 flex items-start gap-1.5 text-note text-muted-foreground">
          <CornerDownRight className="mt-0.5 size-3 shrink-0" />
          <span className="whitespace-pre-wrap">{answerOf(item.call.result)}</span>
        </div>
      )}
    </div>
  )
}

/** The person's answer, without the question repeated in front of it. */
export const answerOf = (result: string): string => {
  const said = [...result.matchAll(/R[ée]ponse\s*:\s*(.+)/g)].map((m) => m[1].trim())
  return said.length ? said.join(' · ') : result.trim()
}

function Todos({ item }: { item: Extract<ChatItem, { kind: 'todos' }> }): React.JSX.Element {
  const done = item.todos.filter((x) => x.status === 'completed').length
  return (
    <div className="rounded-lg border px-3 py-2">
      <div className="mb-1 flex items-center gap-2 text-note text-muted-foreground">
        <ListChecks className="size-3.5" />
        {t('chatView.todos')}
        <span className="font-mono">
          {done}/{item.todos.length}
        </span>
      </div>
      {item.todos.map((x, k) => (
        <div key={k} className="flex items-start gap-2 py-0.5 text-ui">
          <span className="mt-[3px]">
            <StateIcon state={x.status === 'completed' ? 'done' : x.status === 'in_progress' ? 'inProgress' : 'todo'} size={12} muted={x.status !== 'in_progress'} />
          </span>
          <span className={cn(x.status === 'completed' && 'text-muted-foreground line-through')}>
            {x.status === 'in_progress' && x.activeForm ? x.activeForm : x.content}
          </span>
        </div>
      ))}
    </div>
  )
}

/** Jarvis works: since when. */
function Working({ since }: { since: number | null }): React.JSX.Element {
  const [, setNow] = useState(0)
  useEffect(() => {
    const timer = setInterval(() => setNow((n) => n + 1), 1000)
    return () => clearInterval(timer)
  }, [])
  return (
    <div className="flex items-center gap-2 text-note text-muted-foreground">
      <StateIcon state="active" muted size={12} />
      {t('chatView.working')}
      {since && <span className="font-mono">{formatDuration(Date.now() - since)}</span>}
    </div>
  )
}

// ── The message box ────────────────────────────────────────────────────────

type Pasted = { mediaType: string; data: string; url: string }

/** An image in full, over everything: a click or Escape closes it. */
function Lightbox({ url, onClose }: { url: string; onClose: () => void }): React.JSX.Element {
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onClose()
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [onClose])
  return (
    <div className="anim-apparait fixed inset-0 z-50 flex cursor-zoom-out items-center justify-center bg-black/75 p-8" onClick={onClose}>
      <img src={url} alt="" className="max-h-full max-w-full rounded-lg shadow-2xl ring-1 ring-white/25" />
    </div>
  )
}

function Composer({
  busy,
  onSend,
  onStop,
  onToTerminal,
  glass = false,
}: {
  busy: boolean
  onSend: (text: string, images: Pasted[]) => void
  onStop: () => void
  onToTerminal?: () => void
  /** see-through, over the living tissue (the scene) */
  glass?: boolean
}): React.JSX.Element {
  const [text, setText] = useState('')
  const [images, setImages] = useState<Pasted[]>([])
  const box = useRef<HTMLTextAreaElement>(null)
  useEffect(() => box.current?.focus(), [])
  // The box grows with what you write, up to a third of the screen.
  useEffect(() => {
    const el = box.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 240)}px`
  }, [text])

  // A capture just taken, offered above the box (Theo, 2026-10-14): one click attaches it, or it
  // goes away by itself after a minute.
  const [offer, setOffer] = useState<(Pasted & { copied?: boolean }) | null>(null)
  useEffect(
    () =>
      window.atelier.onScreenshot?.((s) =>
        setOffer({ mediaType: s.mediaType, data: s.data, url: `data:${s.mediaType};base64,${s.data}`, copied: s.copied }),
      ),
    [],
  )
  useEffect(() => {
    if (!offer) return
    const timer = setTimeout(() => setOffer(null), 60_000)
    return () => clearTimeout(timer)
  }, [offer])
  // An image looked at in full: the capture offered, or one already attached.
  const [enlarged, setEnlarged] = useState<string | null>(null)
  const takeOffer = (): void => {
    if (!offer) return
    setImages((x) => [...x, offer])
    setOffer(null)
    box.current?.focus()
  }

  const ready = text.trim() !== '' || images.length > 0
  const go = (): void => {
    if (!ready) return
    onSend(text.trim(), images)
    setText('')
    setImages([])
  }
  const addFiles = (files: Iterable<File>): void => {
    for (const f of files) {
      if (!/^image\/(png|jpeg|gif|webp)$/.test(f.type)) continue
      const reader = new FileReader()
      reader.onload = () => {
        const url = String(reader.result)
        setImages((x) => [...x, { mediaType: f.type, data: url.split(',')[1] ?? '', url }])
      }
      reader.readAsDataURL(f)
    }
  }

  return (
    <div className="shrink-0 px-6 pb-4">
      {enlarged && <Lightbox url={enlarged} onClose={() => setEnlarged(null)} />}
      {offer && (
        <div className="anim-apparait mx-auto mb-2 flex w-full max-w-[760px] items-center gap-3 rounded-lg border bg-surface-elevee px-2 py-2 shadow-sm">
          <button type="button" onClick={() => setEnlarged(offer.url)} title={t('chatView.enlarge')} className="shrink-0 cursor-zoom-in">
            <img src={offer.url} alt="" className="h-12 w-20 rounded border object-cover" />
          </button>
          <span className="min-w-0 flex-1 text-ui">
            <span className="font-medium">{t(offer.copied ? 'chatView.copiedTitle' : 'chatView.screenshotTitle')}</span>
            <span className="block text-note text-muted-foreground">{t(offer.copied ? 'chatView.copiedHint' : 'chatView.screenshotHint')}</span>
          </span>
          <Button size="sm" className="h-7 gap-1.5 text-ui" onClick={takeOffer}>
            <ImagePlus className="size-3.5" />
            {t('chatView.screenshotAdd')}
          </Button>
          <Button variant="ghost" size="icon" className="size-7 text-muted-foreground" onClick={() => setOffer(null)} aria-label={t('common.close')}>
            <X className="size-3.5" />
          </Button>
        </div>
      )}
      <div
        className={cn(
          'mx-auto w-full max-w-[760px] rounded-xl border shadow-sm focus-within:border-foreground/30',
          glass ? 'bg-surface-elevee/55 backdrop-blur-md' : 'bg-surface-elevee',
        )}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault()
          addFiles(e.dataTransfer.files)
        }}
      >
        {images.length > 0 && (
          <div className="flex flex-wrap gap-2 px-3 pt-3">
            {images.map((img, k) => (
              <div key={k} className="relative">
                <button type="button" onClick={() => setEnlarged(img.url)} title={t('chatView.enlarge')} className="cursor-zoom-in">
                  <img src={img.url} alt="" className="size-14 rounded-md border object-cover" />
                </button>
                <button
                  type="button"
                  title={t('chatView.removeImage')}
                  onClick={() => setImages((x) => x.filter((_, n) => n !== k))}
                  className="absolute -top-1.5 -right-1.5 flex size-4 items-center justify-center rounded-full border bg-background text-muted-foreground hover:text-foreground"
                >
                  <X className="size-2.5" />
                </button>
              </div>
            ))}
          </div>
        )}
        <textarea
          ref={box}
          rows={1}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onPaste={(e) => {
            const files = [...e.clipboardData.files]
            if (files.some((f) => f.type.startsWith('image/'))) {
              e.preventDefault()
              addFiles(files)
              // Pasted by hand: the offer of the same image has no more reason to be.
              if (offer?.copied) setOffer(null)
            }
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault()
              go()
            }
            if (e.key === 'Escape' && busy) onStop()
          }}
          placeholder={busy ? t('chatView.placeholderBusy') : t('chatView.placeholder')}
          className="block max-h-[240px] w-full resize-none bg-transparent px-3.5 pt-3 pb-1 text-lecture outline-none placeholder:text-muted-foreground"
        />
        <div className="flex items-center gap-1 px-2 pb-2">
          {onToTerminal && (
            <Button variant="ghost" size="sm" className="h-7 gap-1.5 px-2 text-note text-muted-foreground" onClick={onToTerminal}>
              <SquareTerminal className="size-3.5" />
              {t('chatView.toTerminal')}
            </Button>
          )}
          <span className="flex-1" />
          {busy && !ready ? (
            <Button size="icon" variant="outline" className="size-7 rounded-full" title={`${t('chatView.stop')} (Esc)`} onClick={onStop}>
              <Square className="size-3 fill-current" />
            </Button>
          ) : (
            <Button size="icon" className="size-7 rounded-full" title={`${t('chatView.send')} (↵)`} disabled={!ready} onClick={go}>
              <ArrowUp className="size-3.5" />
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}

// ── The scene ──────────────────────────────────────────────────────────────

/** What the panel on the right shows: a step's work, or a block of code Jarvis wrote. */
type Shown = { kind: 'step'; id: string } | { kind: 'code'; code: string; lang: string }

/**
 * A discussion as a scene (Theo, 2026-10-16: « le chat qui s'affiche en très gros comme si on avait
 * une discussion, et dès qu'il y a du code ou des questions à montrer, ça ouvre un panel organique à
 * droite »), on black whatever the theme (« un fond noir avec du texte qui défile et une forme
 * organique en fond, dans la pénombre »): behind, a shape in the half-dark that stirs while Jarvis
 * works (Shade.tsx); the words scroll up and fade into the dark at the top. In front, only what is
 * said: Jarvis's last words very large, word by word as they come; yours smaller, on the right; what
 * was said before, smaller and fainter. What it does — its tools, subagents, task list, a question, a
 * block of code — never sits among the words: a line names it, and a panel opens on the right, its
 * edge cut in cells like the tissue it grows from. It opens by itself while Jarvis works or asks.
 */
function Scene({
  s,
  known,
  ask,
  folder,
  ctx,
  busySince,
  scroll,
  composer,
}: {
  s: ChatState
  known: Set<string>
  ask: Ask | null
  folder: string
  ctx: Ctx
  busySince: number | null
  scroll: { ref: React.RefObject<HTMLDivElement | null>; onScroll: (e: React.UIEvent<HTMLDivElement>) => void; onWheel: (e: React.WheelEvent) => void }
  composer: React.ReactNode
}): React.JSX.Element {
  // The turn being lived: from your last message on. Before it, what was said.
  const lastYou = s.items.map((x) => x.kind).lastIndexOf('you')
  const before = lastYou > 0 ? s.items.slice(0, lastYou) : []
  const you = lastYou >= 0 ? (s.items[lastYou] as Extract<ChatItem, { kind: 'you' }>) : null
  const turn = s.items.slice(lastYou + 1)
  const lastSaid = [...turn].reverse().find((x) => x.kind === 'ai')?.id ?? null

  const steps = stepsOf(s.items).filter((b): b is Extract<Block, { kind: 'step' }> => b.kind === 'step' && b.work.length > 0)
  const latest = steps.at(-1) ?? null
  const latestLive = latest !== null && stepState(latest) !== 'done'
  const [shown, setShown] = useState<Shown | null>(null)
  // Closed by hand: it stays closed for that step, and opens again for the next one.
  const [closedFor, setClosedFor] = useState<string | null>(null)
  useEffect(() => {
    if (latest && latestLive && closedFor !== latest.id) setShown({ kind: 'step', id: latest.id })
  }, [latest?.id, latestLive])
  const step = shown?.kind === 'step' ? steps.find((b) => b.id === shown.id) ?? null : null
  const open = ask !== null || (shown !== null && (shown.kind === 'code' || step !== null))
  const close = (): void => {
    if (shown?.kind === 'step') setClosedFor(shown.id)
    setShown(null)
  }

  // Jarvis's words, as large as they are short; streamed ones arrive word by word.
  const streamed = useRef(false)
  if (s.streaming) streamed.current = true
  useEffect(() => {
    streamed.current = false
  }, [you?.id])
  const big = (text: string, id: string | null): React.JSX.Element => (
    <Words
      // One per turn: a streamed answer and the message it becomes share it, a new turn starts afresh.
      key={`current:${you?.id ?? ''}`}
      text={text}
      size={text.length <= 140 ? 34 : text.length <= 420 ? 26 : 20}
      reveal={s.streaming ? 'stream' : id && !known.has(id) && !streamed.current ? 'stagger' : 'none'}
      ctx={ctx}
      onCode={(code, lang) => setShown({ kind: 'code', code, lang })}
    />
  )
  const chip = (b: Extract<Block, { kind: 'step' }>): React.JSX.Element => (
    <WorkLine key={`work:${b.id}`} block={b} selected={open && shown?.kind === 'step' && shown.id === b.id} onOpen={() => setShown({ kind: 'step', id: b.id })} />
  )
  const said = (item: Extract<ChatItem, { kind: 'ai' }>): React.JSX.Element =>
    item.id === lastSaid && !s.streaming ? big(item.text, item.id) : <Words key={item.id} text={item.text} size={17} reveal="none" ctx={ctx} onCode={(code, lang) => setShown({ kind: 'code', code, lang })} />

  return (
    <div className="dark relative flex h-full min-h-0 overflow-hidden bg-black text-foreground">
      <Shade activity={s.calls.size + s.items.length} busy={s.busy} waiting={ask !== null} />
      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        {/* The words scroll up into the dark: the top of the column fades out. */}
        <div
          ref={scroll.ref}
          onScroll={scroll.onScroll}
          onWheel={scroll.onWheel}
          className="min-h-0 flex-1 overflow-y-auto [scrollbar-width:none]"
          style={{ maskImage: 'linear-gradient(to bottom, transparent 0, black 45%)' }}
        >
          <div className="mx-auto flex min-h-full w-full max-w-[880px] flex-col justify-end gap-5 px-10 pt-[30vh] pb-8">
            {s.items.length === 0 && !s.streaming && <p className="font-display text-[30px] leading-tight tracking-tight text-muted-foreground">{t('chatView.empty')}</p>}
            {/* What was said before: smaller, fainter — there to scroll back to, not to read now. */}
            {before.length > 0 && (
              <div className="flex flex-col gap-4 opacity-55 transition-opacity hover:opacity-100">
                {stepsOf(before).map((b) =>
                  b.kind === 'step' ? (
                    <div key={b.id} className="flex flex-col gap-2">
                      {b.text && <Words text={b.text.text} size={15} reveal="none" ctx={ctx} onCode={(code, lang) => setShown({ kind: 'code', code, lang })} />}
                      {b.work.length > 0 && chip(b)}
                    </div>
                  ) : b.item.kind === 'you' ? (
                    <You key={b.id} text={b.item.text} size={14} />
                  ) : b.item.kind === 'ai' ? (
                    <Words key={b.id} text={b.item.text} size={15} reveal="none" ctx={ctx} onCode={(code, lang) => setShown({ kind: 'code', code, lang })} />
                  ) : (
                    <Item key={b.id} item={b.item} ctx={ctx} />
                  ),
                )}
              </div>
            )}
            {/* The turn being lived: your words, then Jarvis's, the last ones very large. */}
            {you && <You key={you.id} text={you.text} size={19} fresh={!known.has(you.id)} />}
            {[
              ...stepsOf(turn).flatMap((b) =>
                b.kind === 'step'
                  ? [...(b.text ? [said(b.text)] : []), ...(b.work.length > 0 ? [chip(b)] : [])]
                  : b.item.kind === 'ai'
                    ? [said(b.item)]
                    : [<Item key={b.id} item={b.item} ctx={ctx} />],
              ),
              ...(s.streaming ? [big(s.streaming, null)] : []),
            ]}
            {ask && (
              <p className="anim-arrive font-display text-[22px] tracking-tight text-etat-attention-texte">{t('chatView.scene.question')} →</p>
            )}
            {s.busy && !ask && !s.streaming && <Working since={busySince} />}
          </div>
        </div>
        <div className="relative">{composer}</div>
      </div>
      <Panel
        open={open}
        title={
          ask
            ? t('chatView.scene.question')
            : shown?.kind === 'code'
              ? t('chatView.scene.code')
              : step && (stepState(step) === 'active' || (s.busy && step.id === latest?.id))
                ? t('chatView.scene.working')
                : t('chatView.scene.done')
        }
        onClose={ask ? undefined : close}
      >
        {ask ? (
          <QuestionCard key={ask.qid} ask={ask} folderId={folder} />
        ) : shown?.kind === 'code' ? (
          <Prose text={`\`\`\`${shown.lang}\n${shown.code}\n\`\`\``} links={ctx.links} />
        ) : (
          // Everything unfolded here: the panel is where the work is read.
          step?.work.map((w) =>
            w.kind === 'tools' ? (
              w.calls.map((c) => <CallLine key={c.id} call={c} cwd={ctx.cwd} unfolded />)
            ) : (
              <div key={w.id} className="flex min-w-0 flex-col anim-arrive">
                <Item item={w} ctx={ctx} />
              </div>
            ),
          )
        )}
      </Panel>
    </div>
  )
}

/** Your words in the scene: on the right, smaller than Jarvis's, no bubble. */
function You({ text, size, fresh = false }: { text: string; size: number; fresh?: boolean }): React.JSX.Element {
  return (
    <p className={cn('ml-24 self-end whitespace-pre-wrap text-right leading-snug text-muted-foreground', fresh && 'anim-arrive')} style={{ fontSize: size }}>
      {text}
    </p>
  )
}

/** A step's work in the scene: one line that names it; a click shows it in the panel. */
function WorkLine({ block, selected, onOpen }: { block: Extract<Block, { kind: 'step' }>; selected: boolean; onOpen: () => void }): React.JSX.Element {
  const state = stepState(block)
  return (
    <button
      type="button"
      onClick={onOpen}
      className={cn(
        'anim-arrive flex h-8 items-center gap-2 self-start rounded-md border px-2.5 text-ui backdrop-blur-md transition-colors',
        selected ? 'border-foreground/30 bg-surface-elevee/70 text-foreground' : 'border-transparent bg-surface-elevee/40 text-muted-foreground hover:text-foreground',
      )}
    >
      <StateIcon state={state} muted={state === 'done'} size={13} />
      {summaryOf(block.work)}
      <ChevronRight className="size-3.5" />
    </button>
  )
}

/**
 * The panel on the right, grown from the tissue: see-through, its left edge cut in cells — a column
 * of steps, a few cells deep, that shift slowly while it lives. It slides in, and out when closed.
 */
function Panel({ open, title, onClose, children }: { open: boolean; title: string; onClose?: () => void; children: React.ReactNode }): React.JSX.Element {
  // Its edge: one step per row of cells, its depth drawn from a slow wave, in whole cells.
  const edge = useMemo(() => {
    const CELL = 14
    const points: string[] = []
    for (let row = 0; row < 120; row++) {
      const depth = Math.round(1.5 + 1.5 * Math.sin(row * 0.55) * Math.sin(row * 0.17 + 1)) * CELL
      points.push(`${depth}px ${row * CELL}px`, `${depth}px ${(row + 1) * CELL}px`)
    }
    return `polygon(100% 0, ${points.join(', ')}, 100% 100%)`
  }, [])
  return (
    <aside
      aria-hidden={!open}
      className={cn(
        'relative z-10 flex h-full shrink-0 flex-col transition-[width,opacity] duration-500 ease-[cubic-bezier(0.2,0.8,0.2,1)]',
        open ? 'w-[min(46%,640px)] opacity-100' : 'pointer-events-none w-0 opacity-0',
      )}
    >
      <div className="absolute inset-0 bg-surface-panneau/80 backdrop-blur-lg" style={{ clipPath: edge }} />
      <div className="relative flex min-h-0 flex-1 flex-col pl-14">
        <div className="flex h-12 shrink-0 items-center gap-2 pr-3">
          <span className="font-display text-[15px] tracking-tight">{title}</span>
          <span className="flex-1" />
          {onClose && (
            <Button variant="ghost" size="icon" className="size-7 text-muted-foreground" onClick={onClose} aria-label={t('common.close')}>
              <X className="size-3.5" />
            </Button>
          )}
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto pr-4 pb-6">{children}</div>
      </div>
    </aside>
  )
}

/** A hast node, loosely: what the words plugin walks. */
type Hast = { type: string; tagName?: string; value?: string; children?: Hast[]; properties?: Record<string, unknown> }

/**
 * When each word of a text being written starts to appear, kept from its first render on: a chunk
 * streamed at once still arrives word by word, each one after the last, and a word already waiting
 * never has its turn moved by the next chunk.
 */
type Plan = { delays: number[]; last: number }

/**
 * Each word in its own span, numbered (`--i`), with its delay from the plan (`--d`, in ms): they can
 * then arrive one after another. Code is left whole.
 */
const wordsPlugin = ({ plan }: { plan?: Plan } = {}) => (tree: Hast) => {
  const now = performance.now()
  let i = 0
  const delayOf = (k: number): number => {
    if (!plan) return 0
    if (plan.delays[k] === undefined) {
      const start = Math.max(now, plan.last + 28)
      plan.delays[k] = Math.min(900, start - now)
      plan.last = start
    }
    return plan.delays[k]
  }
  const walk = (node: Hast): void => {
    if (!node.children || node.tagName === 'pre' || node.tagName === 'code') return
    node.children = node.children.flatMap((child): Hast[] => {
      if (child.type !== 'text') {
        walk(child)
        return [child]
      }
      return (child.value ?? '')
        .split(/(\s+)/)
        .filter(Boolean)
        .map((part) =>
          /^\s+$/.test(part) ? { type: 'text', value: part } : { type: 'element', tagName: 'span', properties: { className: ['mot'], style: `--i:${i};--d:${delayOf(i++)}ms` }, children: [{ type: 'text', value: part }] },
        )
    })
  }
  walk(tree)
}

/** All the text inside a hast node. */
const textOf = (node: Hast): string => node.value ?? (node.children ?? []).map(textOf).join('')

/**
 * Jarvis's words in the scene, at a size: Markdown, each word arriving out of a blur — one after
 * another for a message that lands whole (`stagger`), as they come for one being written (`stream`).
 * A block of code stays out of the words: a line names it, a click shows it in the panel.
 */
function Words({
  text,
  size,
  reveal,
  ctx,
  onCode,
}: {
  text: string
  size: number
  reveal: 'stagger' | 'stream' | 'none'
  ctx: Ctx
  onCode: (code: string, lang: string) => void
}): React.JSX.Element {
  const plan = useRef<Plan>({ delays: [], last: 0 })
  const components: Components = {
    ...ctx.links,
    ...codeComponents,
    pre: ({ node }) => {
      const code = (node?.children?.[0] ?? null) as Hast | null
      const lang = String(((code?.properties?.className as string[] | undefined) ?? []).find((c) => c.startsWith('language-'))?.slice(9) ?? '')
      const body = code ? textOf(code).replace(/\n$/, '') : ''
      const lines = body.split('\n').length
      return (
        <button
          type="button"
          onClick={() => onCode(body, lang)}
          className="not-prose my-2 flex max-w-full items-center gap-2 rounded-md border bg-surface-elevee/60 px-3 py-2 text-left text-ui backdrop-blur-md hover:border-foreground/30"
        >
          <FileCode className="size-4 shrink-0 text-muted-foreground" />
          <span className="min-w-0 truncate font-mono text-note">{body.split('\n')[0]}</span>
          <span className="shrink-0 text-note text-muted-foreground">{t('chatView.scene.lines', { count: lines })}</span>
        </button>
      )
    },
  }
  return (
    <div
      className={cn(
        'prose min-w-0 max-w-none leading-[1.35] tracking-tight text-foreground dark:prose-invert [&>*:first-child]:mt-0 [&>*:last-child]:mb-0 prose-p:my-[0.5em] prose-li:my-[0.15em] prose-a:text-foreground prose-code:rounded prose-code:bg-muted prose-code:px-1 prose-code:font-mono prose-code:text-[0.8em] prose-code:before:content-none prose-code:after:content-none prose-strong:font-semibold',
        reveal === 'stagger' && 'scene-stagger',
        reveal === 'stream' && 'scene-stream',
      )}
      // Its size glides when the answer grows past a step, instead of the whole text jumping.
      style={{ fontSize: size, transition: 'font-size 700ms cubic-bezier(0.2, 0.8, 0.2, 1)' }}
    >
      <Markdown remarkPlugins={[remarkGfm]} rehypePlugins={[[wordsPlugin, { plan: reveal === 'stream' ? plan.current : undefined }]]} components={components} urlTransform={keepJarvisLinks}>
        {text}
      </Markdown>
    </div>
  )
}
