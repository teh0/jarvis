import { createContext, memo, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import Markdown, { defaultUrlTransform, type Components } from 'react-markdown'
import { codeComponents, langOfFile, useTokens } from '@/components/design/code'
import { richComponents, richRehype, richRemark } from '@/components/design/rich'
import { FileMenu } from '@/components/design/openWith'
import remarkGfm from 'remark-gfm'
import { cn } from 'cn'
import { agentEmoji } from '@/components/design/agentEmoji'
import { ArrowDown, ArrowUp, Attachment, Check, ChevronRight, Code, Copy, FileJson, FileText, ImageIcon, Notification, Stop, X, type LucideIcon } from '@/components/design/icons'
import type { Ask } from '../../shared/entities'
import { categoryOf, chatOf, isJarvis, type Category, type ChatItem, type ChatState, type ToolCall } from '../../shared/chat'
import { useChat } from './useChat'
import { wroteInstead } from '../../shared/reply'
import { formatDuration } from '../../shared/format'
import { useNow } from './useSessionThread'
import { t, type MessageKey } from '../../shared/i18n'
import { Button } from '@/components/ui/button'
import { chatText, exportName, saveText } from './chatExport'
import QuestionCard, { AnsweredQuestion } from './QuestionCard'
import { ComposerTools } from './ComposerTools'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Textarea } from '@/components/ui/textarea'
import { refsPlugin, useRefs, type Refs } from './refs'
import { PrHover, TicketHover } from './Peek'
import { Facts, type Fact } from '@/components/design/misc'
import { IdentityBand } from '@/components/bureau/identityRow'
import { LOGO } from '@/components/bureau/window'

/**
 * Jarvis in a chat (decision 024), with the codes of Claude Code's desktop app and Codex's (langage.md, « Les pièces de
 * la conversation », 2026-10-25): two voices only — your words in a quiet block on the right, mine bare on the left —,
 * each tool call one mono line with its state dot, a burst of them folded into one sentence, a command's terminal
 * inside its row, one live line at the bottom that says what I do right now, an agent one line where it started, a
 * question a card with an amber rail. The same session as the terminal, read from its transcript, then live.
 */

export default function ChatThread({
  chatKey,
  project,
  cwd,
  folder,
  ask,
  onOpenInside,
  onShowAgent,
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
  /** a mission's: its agents' detail is in the journal (« En direct »), each one a line here that opens it there */
  onShowAgent?: (callId: string) => void
}): React.JSX.Element {
  const { s, known, loads } = useChat(chatKey, project)
  // What I last wrote live: once whole, its message takes its place without coming in a second time.
  const streamed = useRef('')
  if (s.streaming) streamed.current = s.streaming
  // Its Claude session, for the composer's footer — every chat, not the discussion's alone (Theo, 2026-10-19: « partout
  // où il y en a »). None before the first message: asked again until there is.
  const [session, setSession] = useState('')
  useEffect(() => {
    setSession('')
    let alive = true
    const read = (): void => void window.atelier.chat.session?.(chatKey).then((x) => alive && setSession(x))
    read()
    const timer = setInterval(read, 5000)
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [chatKey])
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
  // Scrolled up to read while the stream grew: a pill says so, and leads back down (Theo, 2026-10-21). Nothing
  // when nothing new came.
  const [unseen, setUnseen] = useState(false)
  useEffect(() => {
    if (!stuck.current && jumped.current) setUnseen(true)
  }, [s.items.length, s.streaming.length])
  const toEnd = (): void => {
    const z = scroller.current
    if (!z) return
    stuck.current = true
    setUnseen(false)
    z.scrollTo({ top: z.scrollHeight, behavior: 'smooth' })
  }
  // Before the frame is painted: opening a conversation shows its end at once, never its top then a jump
  // (Theo, 2026-10-21: « à l'ouverture d'un ticket l'affichage est très brut »).
  useLayoutEffect(() => {
    const z = scroller.current
    if (!z || !stuck.current || jumped.current) return
    z.scrollTop = z.scrollHeight
    if (s.items.length > 0) jumped.current = true
  })
  const follow = (): void => {
    const z = scroller.current
    if (!z || !stuck.current || !jumped.current) return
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
  }
  useEffect(follow)
  // What grows without a render of the thread — the box shrinking back once a long message is sent, a block laid out
  // late — follows too (Theo, 2026-10-26: « quand je finis d'écrire un message un peu gros, ça ne scrolle pas en bas »).
  useEffect(() => {
    const z = scroller.current
    if (!z) return
    const seen = new ResizeObserver(() => follow())
    seen.observe(z)
    if (z.firstElementChild) for (const c of z.children) seen.observe(c)
    return () => seen.disconnect()
  }, [])
  useEffect(() => () => cancelAnimationFrame(following.current), [])

  const send = (text: string, images: Pasted[]): void => {
    stuck.current = true
    setUnseen(false)
    // A question waits: the session hears nothing else until it's answered — a message would wait
    // behind it, read too late. Your words go in its place (Theo, 2026-10-17: « couper la phase de
    // question pour apporter des précisions »): an answer, a precision or a question of yours — never
    // taken for every answer (Theo, 2026-10-19: « je suis obligé de skip toutes les questions »).
    if (ask && text && images.length === 0) {
      void window.atelier.replyAsk(folder, ask.qid, wroteInstead(ask.questions, text))
      return
    }
    void window.atelier.chat.send(chatKey, text, images.map((i) => ({ mediaType: i.mediaType, data: i.data })))
  }
  const links = useLinks(onOpenInside)
  const refs = useRefs(project)
  const ctx: Ctx = { cwd, links, chatKey, project, openInside: onOpenInside, refs }
  // The whole conversation as plain text, saved where you say (chatExport.ts); named after your first words.
  const exportConversation = (): void => {
    const first = s.items.find((x): x is Extract<ChatItem, { kind: 'you' }> => x.kind === 'you')?.text.trim() ?? ''
    const title = first ? (first.length > 60 ? `${first.slice(0, 60).trimEnd()}…` : first) : t('chatView.conversation')
    saveText(exportName(title), chatText(s.items, title, (c) => `${verbOf(c.name)} ${targetOf(c, cwd)}`.trim()))
  }
  const onScroll = (e: React.UIEvent<HTMLDivElement>): void => {
    // Our own glide down isn't the person scrolling: only a move away from the end unsticks.
    if (following.current) return
    const z = e.currentTarget
    stuck.current = z.scrollHeight - z.scrollTop - z.clientHeight < 32
    if (stuck.current) setUnseen(false)
  }
  const onWheel = (e: React.WheelEvent): void => {
    if (e.deltaY < 0) {
      stuck.current = false
      cancelAnimationFrame(following.current)
      following.current = 0
    }
  }

  // Your last message, kept in sight at the top once the thread has scrolled past it (Theo, 2026-10-20: « fixe en haut
  // l'aperçu de mon dernier message quand il n'est plus visible »): what I'm answering stays in mind; a click goes back.
  const lastYou = s.items.findLast((x): x is Extract<ChatItem, { kind: 'you' }> => x.kind === 'you')
  const [youAbove, setYouAbove] = useState(false)
  useEffect(() => {
    const root = scroller.current
    const el = lastYou && root?.querySelector<HTMLElement>(`[data-you="${CSS.escape(lastYou.id)}"]`)
    if (!root || !el) return setYouAbove(false)
    const seen = new IntersectionObserver(([e]) => setYouAbove(!e.isIntersecting && e.boundingClientRect.top < (e.rootBounds?.top ?? 0)), { root })
    seen.observe(el)
    return () => seen.disconnect()
  }, [lastYou?.id, s.items.length])

  return (
    <ShowAgent.Provider value={onShowAgent ?? null}>
      <div data-thread className="flex h-full min-h-0 flex-col">
        <div ref={scroller} onScroll={onScroll} onWheel={onWheel} className="min-h-0 flex-1 overflow-y-auto">
          {/* A band across the top with its shadow, never a bubble (Theo, 2026-10-26: « ça prête à confusion car on
              dirait que c'est un message dans le flux »). */}
          {lastYou && youAbove && (
            <div className="sticky top-0 z-20 h-0">
              <button
                type="button"
                onClick={() => scroller.current?.querySelector(`[data-you="${CSS.escape(lastYou.id)}"]`)?.scrollIntoView({ block: 'start', behavior: 'smooth' })}
                title={t('chatView.toYourMessage')}
                className="bureau-arrivee flex h-10 w-full items-center border-b border-[var(--bureau-filet)] bg-[var(--bureau-entete)] text-left shadow-[0_6px_16px_rgb(0_0_0/0.35)] transition-colors duration-120 hover:bg-[color-mix(in_oklab,var(--bureau-entete),white_4%)]"
              >
                <span className="mx-auto flex w-full max-w-[760px] min-w-0 items-center gap-2.5 px-6">
                  <ArrowUp className="size-3.5 shrink-0 text-[var(--bureau-ink-muted)]" />
                  <span className="shrink-0 text-small font-medium text-[var(--bureau-ink-muted)]">{t('chatView.youSaid')}</span>
                  <span className="min-w-0 truncate text-body text-[var(--bureau-ink)]">{lastYou.text || t('chatView.anImage')}</span>
                </span>
              </button>
            </div>
          )}
          <div className={COLUMN}>
            {/* A conversation not yet begun: one grey line, before anyone spoke. */}
            {s.items.length === 0 && !s.streaming && !ask && <p className="text-small text-[var(--bureau-ink-faint)]">{t('chatView.msnIntro')}</p>}
            <Stream s={s} known={known} ctx={ctx} streamed={streamed.current} />
            {s.streaming && <Prose text={s.streaming} links={links} refs={refs} streaming />}
            {ask && <QuestionCard key={ask.qid} ask={ask} folderId={folder} />}
          </div>
        </div>
        {unseen && <NewMessages onClick={toEnd} />}
        {/* The one place that says « running » (langage.md): what I do right now, for how long, above the box. */}
        {s.busy && !ask && <NowLine s={s} since={busySince} cwd={cwd} />}
        <Composer
          draftKey={`${chatKey}:${session}`}
          busy={s.busy}
          onSend={send}
          onStop={() => void window.atelier.chat.stop(chatKey)}
          asking={ask !== null}
          extra={<Wizz chatKey={chatKey} />}
          tools={<ComposerTools chatKey={chatKey} session={session} onExport={exportConversation} />}
        />
      </div>
    </ShowAgent.Provider>
  )
}

/**
 * The thread's reading column: a measure, the same above the box and in the box; 24 px between the blocks of a turn,
 * 40 before your message (Theo, 2026-10-26: « encore trop collés les messages »).
 */
const COLUMN = 'mx-auto flex w-full max-w-[760px] flex-col gap-6 px-6 pt-6 pb-4'

/** « ↓ Nouveaux messages », over the box: the stream grew while you were up reading; a click goes back down. */
function NewMessages({ onClick }: { onClick: () => void }): React.JSX.Element {
  return (
    <div className="pointer-events-none relative z-30 flex justify-center">
      <button
        type="button"
        onClick={onClick}
        className="bureau-arrivee pointer-events-auto absolute -top-10 flex h-7 items-center gap-1.5 rounded-[var(--bureau-r-popup)] border border-[var(--bureau-filet)] bg-[var(--bureau-panneau)] px-3 font-mono text-small text-[var(--reading-foreground)] shadow-[var(--bureau-ombre-flottant)] transition-colors duration-120 hover:border-[var(--bureau-bord-survol)]"
      >
        <ArrowDown className="size-3" />
        {t('chatView.newMessages')}
      </button>
    </div>
  )
}

/**
 * Jarvis's mark at 10 px — the logo's cells (window.tsx `LOGO`) — breathing on the live line while I work (index.css).
 * Never in a message's margin any more (Theo, 2026-10-26: « ce logo collé comme ça, illisible »).
 */
export function VoiceMark({ className }: { className?: string }): React.JSX.Element {
  return (
    <svg viewBox="0 0 3 3" className={cn('bureau-voix shrink-0', className)} data-live="" aria-hidden>
      {LOGO.map(([r, c]) => (
        <rect key={`${r}${c}`} x={c + 0.1} y={r + 0.1} width={0.8} height={0.8} fill="currentColor" />
      ))}
    </svg>
  )
}

export type Ctx = {
  cwd: string
  links: Components
  chatKey: string
  project: string
  /** a web link: in Jarvis's browser */
  openInside?: (url: string) => void
  /** the tickets and PRs of the board it names, made links (refs.ts) */
  refs?: Refs
}

/**
 * In a mission, its agents' detail is the journal's (« En direct »): here, each agent is one line that leads there.
 * Null: a discussion, where the line opens on the agent's work in place.
 */
const ShowAgent = createContext<((callId: string) => void) | null>(null)

/** Inside a subagent's own work (opened under its line): its words are its, set smaller and greyer than mine. */
const AgentVoice = createContext(false)

/**
 * The links of what Jarvis writes: a ticket opens in Jarvis, a web page in its browser (⌘: outside). The
 * same component across renders: a new one each time would remount the link and replay its words'
 * animation forever — the words of a link stayed invisible (2026-10-17).
 */
function useLinks(onOpenInside: (url: string) => void): Components {
  const openInside = useRef(onOpenInside)
  openInside.current = onOpenInside
  return useMemo<Components>(() => ({
    a: ({ href, children }) => {
      const link = (
        <a
          href={href}
          onClick={(e) => {
            e.preventDefault()
            if (!href) return
            // A web link is LinkChooser's (App): Jarvis's browser or the Mac's, asked where it was clicked.
            if (href.startsWith('jarvis://ticket/')) window.dispatchEvent(new CustomEvent('jarvis:open-ticket', { detail: href.slice(16) }))
          }}
          title={href?.startsWith('jarvis://') || PR_URL.test(href ?? '') ? undefined : href}
        >
          {children}
        </a>
      )
      // A ticket or a PR: what it is, on hover (Peek.tsx).
      if (href?.startsWith('jarvis://ticket/')) return <TicketHover id={href.slice(16)}>{link}</TicketHover>
      if (href && PR_URL.test(href)) return <PrHover url={href}>{link}</PrHover>
      return link
    },
  }), [])
}

// ── The stream ─────────────────────────────────────────────────────────────

/** What the stream draws, in order: an item, a burst of tool calls, or the end of a run. */
type Block =
  | { kind: 'item'; id: string; item: ChatItem }
  | { kind: 'burst'; id: string; calls: ToolCall[] }
  /** `source`: where the files' counts come from — git at the turn's end when the main process counted it, else my own edits */
  | { kind: 'run'; id: string; durationMs: number; files: ChangedLines[]; source: 'git' | 'edits' }

type ChangedLines = { path: string; file: string; plus: number; minus: number }

/**
 * The stream's blocks: tool calls in a row (across my messages) make one burst; a run — from one of your messages to
 * the next, or to the end once I'm done — closes with a divider that says how long I worked and which files I changed.
 * The divider only when I did something: a plain answer needs none. The files by git's count when the turn has it
 * (`s.turns`, by your message's uuid), else by my edits.
 */
function blocksOf(s: ChatState, cwd: string): Block[] {
  const out: Block[] = []
  let run: { at: number; lastAt: number; tools: number; files: Map<string, ChangedLines>; uuid: string } | null = null
  const close = (id: string): void => {
    if (run && run.tools > 0 && run.lastAt > run.at) {
      const git = run.uuid ? s.turns.get(run.uuid) : undefined
      const files = git
        ? git.files.map((f) => ({ path: cwd ? `${cwd}/${f.path}` : f.path, file: f.path, plus: f.additions, minus: f.deletions }))
        : [...run.files.values()]
      out.push({ kind: 'run', id, durationMs: run.lastAt - run.at, files, source: git ? 'git' : 'edits' })
    }
    run = null
  }
  for (const item of s.items) {
    if (item.kind === 'agentDone') continue
    if (item.kind === 'you') {
      close(`fin-${item.id}`)
      if (!item.pending && item.at) run = { at: Date.parse(item.at), lastAt: 0, tools: 0, files: new Map(), uuid: item.uuid ?? '' }
    }
    if (item.kind === 'ai' && item.at && run) run.lastAt = Date.parse(item.at)
    if (item.kind === 'tools') {
      if (run) {
        run.tools += item.calls.length
        for (const c of item.calls) {
          const stat = editStat(c)
          if (!stat) continue
          const path = String(c.input.file_path ?? '')
          const file = targetOf(c, cwd)
          const had = run.files.get(path) ?? { path, file, plus: 0, minus: 0 }
          run.files.set(path, { ...had, plus: had.plus + stat.plus, minus: had.minus + stat.minus })
        }
      }
      const last = out[out.length - 1]
      if (last?.kind === 'burst') last.calls = [...last.calls, ...item.calls]
      else out.push({ kind: 'burst', id: item.id, calls: item.calls })
      continue
    }
    if (item.kind === 'agent' && run) run.tools += 1
    out.push({ kind: 'item', id: item.id, item })
  }
  if (!s.busy) close('fin')
  return out
}

/**
 * The blocks in order, 16 px apart inside a turn, 28 px between two turns (your words, then mine). What wasn't there
 * when the conversation opened comes in with a short fade; a run's end fades in and its files slide open.
 */
function Stream({ s, known, ctx, streamed = '' }: { s: ChatState; known: Set<string>; ctx: Ctx; /** the text just written live: already in, no fade */ streamed?: string }): React.JSX.Element {
  const blocks = blocksOf(s, ctx.cwd)
  const lastId = s.items.at(-1)?.id ?? ''
  const isYou = (b: Block | undefined): boolean => b?.kind === 'item' && b.item.kind === 'you'
  const one = (b: Block, k: number): React.JSX.Element => {
    const live = b.kind === 'item' && b.item.kind === 'ai' && streamed !== '' && b.item.text.trim().startsWith(streamed.trim().slice(0, 200))
    const fresh = b.kind === 'run' ? !known.has(b.id === 'fin' ? lastId : b.id.slice(4)) : !known.has(b.id) && !live
    const turn = k > 0 && (isYou(b) || isYou(blocks[k - 1]))
    return (
      <div key={b.id} className={cn('flex min-w-0 flex-col', turn && 'mt-3', fresh && b.kind !== 'run' && 'bureau-arrivee')}>
        {b.kind === 'burst' ? <Burst calls={b.calls} ctx={ctx} /> : b.kind === 'run' ? <RunEnd durationMs={b.durationMs} files={b.files} source={b.source} fresh={fresh} /> : <Item item={b.item} ctx={ctx} />}
      </div>
    )
  }
  // Work in a row (calls, a thought, an agent, a memory kept) reads as one block of lines, 2 px apart, as Codex and
  // Claude show it — not lines floating 24 px apart, each as heavy as a paragraph (Theo, 2026-10-26: « la qualité du chat »).
  const out: React.JSX.Element[] = []
  for (let k = 0; k < blocks.length; k++) {
    if (!isWork(blocks[k])) {
      out.push(one(blocks[k], k))
      continue
    }
    const from = k
    while (k + 1 < blocks.length && isWork(blocks[k + 1])) k++
    out.push(
      <div key={`work-${blocks[from].id}`} className="flex min-w-0 flex-col gap-0.5">
        {blocks.slice(from, k + 1).map((b, n) => one(b, from + n))}
      </div>,
    )
  }
  return <>{out}</>
}

/** A line of work, not words: it packs with the lines beside it. */
const WORK: ChatItem['kind'][] = ['thinking', 'tools', 'agent', 'todos', 'memory', 'note']
const isWork = (b: Block): boolean => b.kind === 'burst' || (b.kind === 'item' && WORK.includes(b.item.kind))

function Item({ item, ctx }: { item: ChatItem; ctx: Ctx }): React.JSX.Element | null {
  switch (item.kind) {
    case 'you':
      return <You item={item} ctx={ctx} />
    case 'ai':
      return <Said text={item.text} at={item.at} ctx={ctx} />
    case 'thinking':
      return <Thinking text={item.text} seconds={item.seconds} />
    case 'tools':
      return <Burst calls={item.calls} ctx={ctx} />
    case 'agent':
      return <AgentRow item={item} ctx={ctx} />
    case 'question':
      return <Asked item={item} />
    case 'todos':
      return <Todos item={item} />
    case 'agentDone':
      // The agent's own line says it came back: not twice.
      return null
    case 'memory':
      return (
        <Event>
          <span className="text-[var(--reading-foreground)]">{t('chatView.remembered')}</span> {item.text}
        </Event>
      )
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

/** A 6 px state dot at the left of a row: at rest, at work, waiting on you, succeeded, failed; hollow for what is still to do. */
export function Dot({ state, className }: { state: 'neutral' | 'active' | 'attention' | 'success' | 'danger' | 'todo'; className?: string }): React.JSX.Element {
  return (
    <i
      aria-hidden
      className={cn(
        // Its colour settles in 120 ms when a row ends.
        'size-1.5 shrink-0 transition-colors duration-120', // a cell, square (langage.md, « Cases vivantes »)
        state === 'active' && 'bg-[var(--state-active)]',
        state === 'attention' && 'bg-[var(--state-attention)]',
        state === 'success' && 'bg-[var(--state-success)]',
        state === 'danger' && 'bg-[var(--state-danger)]',
        state === 'neutral' && 'bg-[var(--state-neutral)]',
        state === 'todo' && 'border border-[var(--state-neutral)]',
        className,
      )}
    />
  )
}

/** A row of the stream: 28 px, mono at `text-small`, grey; the dot, then its words; a chevron at the right when it opens. */
const ROW = 'flex h-7 w-full min-w-0 items-center gap-2 rounded-[var(--bureau-r-item)] px-1.5 text-left font-mono text-small text-[var(--reading-foreground)]'
const ROW_HOVER = 'transition-colors duration-120 hover:bg-[var(--bureau-survol)]'

function Chevron({ className }: { className?: string }): React.JSX.Element {
  return <ChevronRight className={cn('size-3 shrink-0 text-[var(--bureau-ink-faint)] transition-transform duration-120', className)} />
}

/** Something that happened without anyone speaking (a memory kept, an interruption, an error): one grey line. */
function Event({ danger = false, children }: { danger?: boolean; children: React.ReactNode }): React.JSX.Element {
  return (
    <p className={cn('flex min-w-0 items-start gap-2 px-1 text-small leading-[22px]', danger ? 'text-[var(--state-danger-text)]' : 'text-[var(--bureau-ink-muted)]')}>
      <Dot state={danger ? 'danger' : 'neutral'} className="mt-2" />
      <span className="min-w-0">{children}</span>
    </p>
  )
}

/** Your words: the only boxed thing, a quiet block on the right, a step lighter than the window. */
function You({ item, ctx }: { item: Extract<ChatItem, { kind: 'you' }>; ctx: Ctx }): React.JSX.Element {
  return (
    <div data-you={item.id} className="group/msg mt-4 flex max-w-[75%] flex-col items-end gap-1 self-end first:mt-0">
      <div
        className={cn(
          // A filled block, no frame, as ChatGPT and Codex draw it: the step of light says « you », a frame added weight.
          'whitespace-pre-wrap rounded-[var(--bureau-r-menu)] bg-[var(--bureau-bubble)] px-4 py-2.5 text-reading text-[var(--strong-foreground)]',
          item.pending && 'border border-dashed border-[var(--bureau-filet-fort)] bg-transparent text-[var(--bureau-ink-muted)]',
        )}
      >
        {item.images.length > 0 && (
          <div className={cn(item.text && 'mb-2')}>
            <Thumbnails images={item.images} />
          </div>
        )}
        {item.text}
      </div>
      {item.pending ? (
        <span className="flex items-center gap-2 text-small text-[var(--bureau-ink-muted)]">
          {t('chatView.pending')}
          <button type="button" onClick={() => void window.atelier.chat.stop(ctx.chatKey)} className="text-[var(--reading-foreground)] hover:underline">
            {t('chatView.interruptToSay')}
          </button>
        </span>
      ) : (
        <MessageActions text={item.text} at={item.at} end />
      )}
    </div>
  )
}

const PR_URL = /^https:\/\/github\.com\/[^/]+\/[^/]+\/pull\/\d+\/?$/

/** Markdown drops links it doesn't know: Jarvis's own (`jarvis://ticket/…`) are kept. */
const keepJarvisLinks = (url: string): string => (url.startsWith('jarvis://') ? url : defaultUrlTransform(url))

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
const Prose = memo(function Prose({
  text,
  links,
  refs = null,
  className,
  streaming = false,
}: {
  text: string
  links: Components
  refs?: Refs
  className?: string
  /** being written: a caret at its end */
  streaming?: boolean
}): React.JSX.Element {
  return (
    // Bare, on a reading measure (about 70 characters), with a rhythm (index.css `.bureau-prose`): a long answer reads
    // as paragraphs, not as a block (Theo, 2026-10-14, then 2026-10-25: « très brut de décoffrage »).
    <div className={cn('bureau-prose min-w-0', className)} data-streaming={streaming ? '' : undefined}>
      <Markdown remarkPlugins={[remarkGfm, ...richRemark, [refsPlugin, { refs }]]} rehypePlugins={richRehype} components={{ ...links, ...codeComponents, ...richComponents, ...tableCells }} urlTransform={keepJarvisLinks}>
        {text}
      </Markdown>
    </div>
  )
})

/** What I said: bare, full width, « Copier » and when on hover. An agent's words, under its line, smaller and grey. */
function Said({ text, at, ctx }: { text: string; at?: string; ctx: Ctx }): React.JSX.Element {
  const agent = useContext(AgentVoice)
  return (
    <div className="group/msg flex min-w-0 flex-col">
      <Prose text={text} links={ctx.links} refs={ctx.refs} className={cn(agent && 'text-body text-[var(--bureau-ink-muted)] [&_p]:my-1.5')} />
      {!agent && <MessageActions text={text} at={at} />}
    </div>
  )
}

// Made once: a formatter is slow to build, and the thread draws many times a second while I write.
const HOUR = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' })
const DAY = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' })
const FULL = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'full', timeStyle: 'short' })

/** When a message was said: its hour today, its day before (« 20 oct. 14:32 »). */
function saidAt(iso: string): string {
  const d = new Date(iso)
  const hour = HOUR.format(d)
  return d.toDateString() === new Date().toDateString() ? hour : `${DAY.format(d)} ${hour}`
}

/**
 * What one does with a message, under it, as ChatGPT does: copy, as an icon, and when it was said, in mono grey —
 * a quiet row of 24 px, shown under the pointer only, never at rest (Theo, 2026-10-21: « un timecode sur les
 * messages »). It takes no room of its own: it lives in the 16 px under the message, so two messages of mine in a
 * row read 16 px apart. `end` puts it under your messages, on the right. A sample (`data-hover` above it) shows it as
 * under the pointer.
 */
const MessageActions = memo(function MessageActions({ text, at, end = false }: { text: string; at?: string; end?: boolean }): React.JSX.Element {
  const [copied, setCopied] = useState(false)
  return (
    <div className={cn('flex h-0 items-start gap-1.5 overflow-visible opacity-0 transition-opacity duration-120 group-hover/msg:opacity-100 focus-within:opacity-100 [[data-hover]_&]:opacity-100', end ? 'justify-end' : '-ml-1')}>
      <Button
        variant="ghost"
        size="icon-xs"
        type="button"
        title={copied ? t('chatView.copied') : t('chatView.copy')}
        aria-label={t('chatView.copy')}
        onClick={() => {
          void navigator.clipboard.writeText(text)
          setCopied(true)
          setTimeout(() => setCopied(false), 1200)
        }}
        className="size-5 text-[var(--bureau-ink-faint)]"
      >
        {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
      </Button>
      {at && (
        <time dateTime={at} title={FULL.format(new Date(at))} className={cn('font-mono text-caption leading-5 tabular-nums text-[var(--bureau-ink-faint)]', end && '-order-1')}>
          {saidAt(at)}
        </time>
      )}
    </div>
  )
})

/** What I thought, folded under one grey line; never open by itself. */
/** « A réfléchi 3 s › »: a grey folded line, its time when the records give it (shared/chat.ts, `thinkingSince`). */
function Thinking({ text, seconds }: { text: string; seconds?: number }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <CollapsibleTrigger className={cn(ROW, ROW_HOVER, 'group/row text-[var(--bureau-ink-muted)]')}>
        <span className="size-1.5 shrink-0" aria-hidden />
        <span className="min-w-0 flex-1 truncate font-sans text-body">{seconds ? t('chatView.thoughtFor', { duration: formatDuration(seconds * 1000) }) : t('chatView.thought')}</span>
        <Chevron className="group-data-[state=open]/row:rotate-90" />
      </CollapsibleTrigger>
      <CollapsibleContent className="max-h-[240px] overflow-y-auto pb-1.5 pl-[18px] text-small leading-[18px] whitespace-pre-wrap text-[var(--bureau-ink-muted)]">{text}</CollapsibleContent>
    </Collapsible>
  )
}

// ── Tool calls ─────────────────────────────────────────────────────────────

const shortName = (name: string): string => name.split('__').pop() ?? name

/** A call's verb, in French when we know it: « Lit », « Lance », « Cherche ». */
export function verbOf(name: string): string {
  const key = `chatView.tool.${isJarvis(name) ? shortName(name) : name}` as MessageKey
  const v = t(key)
  if (v !== key) return v
  // Another server's tool: « server · tool ».
  const parts = name.split('__')
  return parts.length >= 3 ? `${parts[1]} · ${parts.slice(2).join('__')}` : name
}

/**
 * A command without the agent's own words, made readable (Theo, 2026-10-23: « ces lignes de commande ne sont pas
 * parlantes »): an agent that names no description sends `cd <its folder> && …`, cut on screen before saying
 * anything. The leading `cd` goes, the folder's paths turn relative, the spaces fold.
 */
export function readableCommand(command: string, cwd: string): string {
  let c = command.replace(/\s+/g, ' ').trim()
  const cd = /^cd\s+("[^"]+"|'[^']+'|\S+)\s*(&&|;)\s*/.exec(c)
  if (cd && cd[0].length < c.length) c = c.slice(cd[0].length)
  if (cwd) c = c.split(`${cwd}/`).join('').split(cwd).join('.')
  return c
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
      return readableCommand(s(i.command), cwd) || s(i.description)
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

/** A search's target reads in quotes: « Cherche "worktree" ». */
function shownTarget(c: ToolCall, cwd: string): string {
  const target = targetOf(c, cwd)
  return target && ['Grep', 'Glob', 'WebSearch', 'ToolSearch'].includes(c.name) ? `"${target}"` : target
}

/** An agent's work shown at a glance (a ticket's card): only its changes stand, the rest folds into one sentence. */
const CompactWork = createContext(false)

/** A burst needs this many calls to fold into one sentence; its last rows stay in sight while they run. */
const BURST = 3

/**
 * Tool calls in a row: each one a line; three or more fold into one sentence — « A lu 4 fichiers, fait 2
 * recherches › » — that opens on the rows; what failed and what still runs stay in sight under it.
 */
function Burst({ calls, ctx }: { calls: ToolCall[]; ctx: Ctx }): React.JSX.Element {
  const compact = useContext(CompactWork)
  const [open, setOpen] = useState(false)
  // At a glance (a ticket's card), what I changed stands on its own; the rest folds, however few.
  const standing = compact ? calls.filter((c) => editStat(c) !== null) : []
  const rest = compact ? calls.filter((c) => editStat(c) === null) : calls
  const running = rest.filter((c) => c.status === 'running')
  const failed = rest.filter((c) => c.status === 'error')
  const done = rest.filter((c) => c.status === 'done')
  const folds = compact ? done.length > 0 : rest.length >= BURST && done.length > 0
  // Under the sentence, one line that stays (Theo, 2026-10-26: « il affiche très rapidement une commande avant de
  // l'enlever, comme un blink »): the call running, else the last one done until the next begins. The next call takes
  // the same line — its words change in place — instead of a row that appears, then folds away a moment later.
  const tail = folds && !compact ? (running[0] ?? done.at(-1)) : undefined
  const folded = tail ? done.filter((c) => c !== tail) : done
  return (
    <div className="flex min-w-0 flex-col">
      {folds ? (
        folded.length > 0 && (
          <Collapsible open={open} onOpenChange={setOpen}>
            <CollapsibleTrigger className={cn(ROW, ROW_HOVER, 'group/row')}>
              <Dot state="neutral" />
              <span className="min-w-0 flex-1 truncate font-sans text-body text-[var(--bureau-ink-muted)]">{burstSentence(folded)}</span>
              <Chevron className="group-data-[state=open]/row:rotate-90" />
            </CollapsibleTrigger>
            <CollapsibleContent className="flex flex-col pl-[18px]">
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

/** « A lu 4 fichiers, fait 2 recherches »: calls in a few words, in the order they came. */
function burstSentence(calls: ToolCall[]): string {
  const counts = new Map<Category, number>()
  for (const c of calls) counts.set(categoryOf(c.name), (counts.get(categoryOf(c.name)) ?? 0) + 1)
  const parts = [...counts.entries()].map(([k, n]) => t(`chatView.burst.${k}` as MessageKey, { count: n }))
  return t('chatView.burst.sentence', { parts: parts.join(', ') })
}

/** A change's count: what a Write adds, what an Edit adds and takes away; null for anything else. */
function editStat(c: ToolCall): { plus: number; minus: number } | null {
  const i = c.input
  const s = (v: unknown): string => (typeof v === 'string' ? v : '')
  if (c.name === 'Write') return { plus: s(i.content).split('\n').length, minus: 0 }
  if (c.name !== 'Edit' && c.name !== 'MultiEdit') return null
  const edits = c.name === 'Edit' ? [i] : Array.isArray(i.edits) ? (i.edits as Record<string, unknown>[]) : []
  const lines = edits.flatMap((e) => editLines(s(e.old_string), s(e.new_string)))
  return { plus: lines.filter((l) => l.sign === '+').length, minus: lines.filter((l) => l.sign === '-').length }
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

/** A command's terminal opens by itself only past this: a quick one never flashes open and shut. */
const LONG_RUN = 3000

/**
 * One call, one line: its dot, its verb in words, its target in mono, its count when it changed a file, how long it
 * has run while it does, a chevron to its raw detail. While it runs, its verb shimmers and its target is in the strong
 * ink; done, both go quiet (Theo, 2026-10-26: « améliore le visuel de ces agents qui tournent »). A command's terminal
 * opens by itself, unfolding, only once it has run three seconds (« s'ouvre quelques ms avant de se réduire, ça
 * saccade »), and folds once it's done, unless you opened it.
 */
function ToolRow({ call, ctx }: { call: ToolCall; ctx: Ctx }): React.JSX.Element {
  const running = call.status === 'running'
  const bash = call.name === 'Bash'
  const [chosen, setChosen] = useState<boolean | null>(null)
  // The burst's last line holds one call after another: what you opened was the one before.
  const [shown, setShown] = useState(call.id)
  if (shown !== call.id) {
    setShown(call.id)
    setChosen(null)
  }
  const stat = editStat(call)
  const elapsed = useElapsed(call.id, running)
  const open = chosen ?? (bash && running && elapsed >= LONG_RUN)
  return (
    <Collapsible open={open} onOpenChange={setChosen} className="flex min-w-0 flex-col">
      <CollapsibleTrigger className={cn(ROW, ROW_HOVER, 'group/row')}>
        <Dot state={running ? 'active' : call.status === 'error' ? 'danger' : 'neutral'} />
        <span className={cn('shrink-0 font-sans text-body', running ? 'bureau-luit' : 'text-[var(--bureau-ink-muted)]')}>{verbOf(call.name)}</span>
        <span className={cn('min-w-0 truncate transition-colors duration-200', running ? 'text-[var(--strong-foreground)]' : call.status === 'error' ? 'text-[var(--reading-foreground)]' : 'text-[var(--bureau-ink-muted)]')} title={(typeof call.input.description === 'string' && call.input.description) || targetOf(call, ctx.cwd)}>
          {shownTarget(call, ctx.cwd)}
        </span>
        {stat && (
          <span className="shrink-0 tabular-nums">
            <span className="text-diff-add-text">+{stat.plus}</span> <span className="text-diff-remove-text">−{stat.minus}</span>
          </span>
        )}
        <span className="flex-1" />
        {running && elapsed >= 1000 && <span className="shrink-0 text-[var(--bureau-ink-faint)] tabular-nums">{formatDuration(elapsed)}</span>}
        <Chevron className="group-data-[state=open]/row:rotate-90" />
      </CollapsibleTrigger>
      <CollapsibleContent className="bureau-ouvre pl-[18px]">
        <div>
          <Output call={call} />
        </div>
      </CollapsibleContent>
    </Collapsible>
  )
}

/** A dark well for what the machine answered: mono, a 1 px rule, scrolled inside, never the window. */
const WELL = 'my-1 max-h-[260px] overflow-auto rounded-[var(--bureau-r-controle)] border border-[var(--bureau-filet)] bg-[var(--bureau-bloc)] px-3 py-2 font-mono text-small leading-[18px] whitespace-pre-wrap break-all'

/** What a call did: a command's terminal, an edit as a diff, else its answer. */
function Output({ call }: { call: ToolCall }): React.JSX.Element {
  const i = call.input
  const s = (v: unknown): string => (typeof v === 'string' ? v : '')
  if (call.name === 'Bash') return <Terminal call={call} />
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
              className={cn('px-3', l.sign === '-' ? 'bg-diff-remove-bg text-diff-remove-text' : l.sign === '+' ? 'bg-diff-add-bg text-diff-add-text' : 'text-[var(--bureau-ink-faint)]')}
            >
              <span className="mr-2 inline-block w-2 select-none">{l.sign === ' ' ? ' ' : l.sign}</span>
              {l.text || ' '}
            </div>
          ))}
        </div>
        {call.status === 'error' && <div className={cn(WELL, 'border-l-2 border-l-[var(--state-danger)] text-[var(--state-danger-text)]')}>{call.result}</div>}
      </div>
    )
  }
  return <div className={cn(WELL, call.status === 'error' && 'border-l-2 border-l-[var(--state-danger)] text-[var(--state-danger-text)]')}>{call.status === 'running' ? '…' : call.result.trim() || t('chatView.noOutput')}</div>
}

/**
 * A command's terminal inside its row: the command on its `$` line, then what it printed; a 2 px red rail when it
 * failed. Its last lines in sight while it runs.
 */
function Terminal({ call }: { call: ToolCall }): React.JSX.Element {
  const box = useRef<HTMLDivElement>(null)
  const running = call.status === 'running'
  useEffect(() => {
    if (running && box.current) box.current.scrollTop = box.current.scrollHeight
  }, [running, call.result])
  const command = typeof call.input.command === 'string' ? call.input.command : ''
  return (
    <div ref={box} className={cn(WELL, 'bg-[var(--bureau-console)] text-[var(--bureau-console-encre)]', call.status === 'error' && 'border-l-2 border-l-[var(--state-danger)]')}>
      <span className="text-[var(--bureau-ink-muted)]">$ {command}</span>
      {'\n'}
      {running ? '…' : call.result.trim() || t('chatView.noOutput')}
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

/**
 * A change to a file, as a mission's files show one (langage.md, « Diff »): a mono row — its dot when it runs or
 * failed, the path, its `+n −m` in the diff's two colours —, then its first lines coloured, all on a click. No icon.
 */
export function ChangeCard({
  file,
  path = '',
  lines,
  state = 'done',
  error = '',
}: {
  /** as shown: relative to the project, or absolute outside it */
  file: string
  /** the real path, for its menu */
  path?: string
  lines: { sign: '+' | '-' | ' '; text: string }[]
  state?: 'running' | 'error' | 'done'
  error?: string
}): React.JSX.Element {
  const [all, setAll] = useState(false)
  const plus = lines.filter((l) => l.sign === '+').length
  const minus = lines.filter((l) => l.sign === '-').length
  // The change with a line of what's around it, not the whole unchanged block it sits in.
  const near = lines.filter((l, k) => l.sign !== ' ' || lines[k - 1]?.sign !== ' ' || lines[k + 1]?.sign !== ' ')
  const SHOWN = 8
  const shown = all ? near : near.slice(0, SHOWN)
  // Coloured as in an editor (Theo, 2026-10-20: « une couleur pour représenter le code »): the lines shown,
  // read together as one piece of their file's language.
  const tokens = useTokens(shown.map((l) => l.text).join('\n'), langOfFile(file))
  const label = file.startsWith('/') ? `…/${file.split('/').slice(-3).join('/')}` : file
  return (
    <div className="flex min-w-0 flex-col">
      <div className={cn(ROW, 'px-0')}>
        {state !== 'done' && <Dot state={state === 'running' ? 'active' : 'danger'} />}
        <FileMenu path={path || file} label={label} className="min-w-0 truncate text-[var(--reading-foreground)] outline-none hover:underline">
          {label}
        </FileMenu>
        <span className="shrink-0 tabular-nums">
          <span className="text-diff-add-text">+{plus}</span> <span className="text-diff-remove-text">−{minus}</span>
        </span>
      </div>
      {shown.length > 0 && (
        <div className={cn(WELL, 'my-0.5 px-0 py-1 whitespace-pre')}>
          {shown.map((l, n) => (
            <div
              key={n}
              className={cn('px-3', l.sign === '-' ? 'bg-diff-remove-bg' : l.sign === '+' ? 'bg-diff-add-bg' : 'opacity-60')}
            >
              <span className={cn('mr-2 inline-block w-2 select-none', l.sign === '-' ? 'text-diff-remove-text' : 'text-diff-add-text')}>{l.sign === ' ' ? ' ' : l.sign}</span>
              {tokens?.[n]
                ? tokens[n].map((x, k) => (
                    <span key={k} className="tok" style={x.style}>
                      {x.content}
                    </span>
                  ))
                : l.text || ' '}
            </div>
          ))}
          {near.length > SHOWN && (
            <button type="button" onClick={() => setAll((x) => !x)} className="px-3 font-sans text-small text-[var(--bureau-ink-muted)] transition-colors duration-120 hover:text-[var(--strong-foreground)]">
              {all ? t('chatView.lessLines') : t('chatView.moreLines', { count: near.length - SHOWN })}
            </button>
          )}
        </div>
      )}
      {state === 'error' && <div className={cn(WELL, 'border-l-2 border-l-[var(--state-danger)] text-[var(--state-danger-text)]')}>{error}</div>}
    </div>
  )
}

// ── Subagents, questions, tasks ────────────────────────────────────────────

/** A subagent's own thread, from its transcript: while it works, every two seconds; once done, when `wanted`. */
function useAgentLog(chatKey: string, project: string, callId: string, running: boolean, wanted: boolean): ChatState | null {
  const [log, setLog] = useState<ChatState | null>(null)
  useEffect(() => {
    // No chat (the System page's sample): nothing to read.
    if (typeof window.atelier.chat.agent !== 'function' || !callId || !chatKey) return
    let alive = true
    const read = (): void =>
      void window.atelier.chat.agent(chatKey, callId, project).then((records) => {
        if (alive && records.length > 0) setLog(chatOf(records))
      })
    if (!running && !wanted) return
    read()
    if (!running) return
    const timer = setInterval(read, 2000)
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [running, wanted, chatKey, callId])
  return log
}

/** What a subagent does right now, in a few words (« Lit activation.service.ts »): its last call, read as it goes. */
export function useAgentNow(chatKey: string, project: string, cwd: string, callId: string, running: boolean): { text: string; id: string; kind: Category | '' } {
  const log = useAgentLog(chatKey, project, callId, running, false)
  const last = [...(log?.calls.values() ?? [])].at(-1)
  return last ? { text: `${verbOf(last.name)} ${targetOf(last, cwd)}`.trim(), id: last.id, kind: categoryOf(last.name) } : { text: '', id: '', kind: '' }
}

/**
 * A subagent's work as it goes — what it read, ran, wrote, said —, the chat's own rows: in a ticket's
 * card, under its phase (Theo, 2026-10-19: « mettre plus en évidence le travail des sous-agents »).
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
  const log = useAgentLog(chatKey, project, callId, running, true)
  if (!log) return <p className="font-mono text-small text-[var(--bureau-ink-muted)]">{t('chatView.agentStarting')}</p>
  return <AgentWorkOf log={log} cwd={cwd} chatKey={chatKey} project={project} onOpenInside={onOpenInside} compact={compact} />
}

/** A subagent's work from its thread as read (`useAgentLog`), or given (the System page's sample). */
export function AgentWorkOf({
  log,
  cwd,
  chatKey = '',
  project = '',
  onOpenInside = () => undefined,
  compact = false,
}: {
  log: ChatState
  cwd: string
  chatKey?: string
  project?: string
  onOpenInside?: (url: string) => void
  compact?: boolean
}): React.JSX.Element {
  const links = useLinks(onOpenInside)
  const ctx: Ctx = { cwd, links, chatKey, project }
  // Its brief, folded: the row already says its task, the work is what's looked at.
  const [brief, setBrief] = useState(false)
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
        <button type="button" onClick={() => setBrief(!brief)} className={cn(ROW, ROW_HOVER, 'group/row text-[var(--bureau-ink-muted)]')} data-state={brief ? 'open' : 'closed'}>
          <span className="size-1.5 shrink-0" aria-hidden />
          <span className="min-w-0 flex-1 truncate">{t('chatView.agentBrief')}</span>
          <Chevron className="group-data-[state=open]/row:rotate-90" />
        </button>
      )}
      {briefed && brief && <Prose text={first.text} links={ctx.links} className="pl-[18px] text-body text-[var(--bureau-ink-muted)]" />}
      {shown.map((x) => (
        <Item key={x.id} item={x} ctx={ctx} />
      ))}
    </div>
    </CompactWork.Provider>
    </AgentVoice.Provider>
  )
}

/**
 * A subagent, one line where it started (Theo, 2026-10-22: « trop de duplication d'affichage d'agent »): its dot, its
 * role, what it does right now — the same phrase as the ticket's card —, for how long; back, « planner a fini · 4 min › ».
 * In a discussion the line opens on its work in place; in a mission it leads to the journal.
 */
function AgentRow({ item, ctx }: { item: Extract<ChatItem, { kind: 'agent' }>; ctx: Ctx }): React.JSX.Element {
  const show = useContext(ShowAgent)
  const c = item.call
  const running = c.status === 'running' || item.working === true
  const s = (v: unknown): string => (typeof v === 'string' ? v : '')
  const doing = useAgentNow(ctx.chatKey, ctx.project, ctx.cwd, c.id, running)
  const tick = useNow(running)
  const outcome = /^\s*Status:\s*(done|failed|asks)\b/im.exec(c.result)?.[1]
  const failed = c.status === 'error' || outcome === 'failed'
  const elapsed = running ? (item.startedAt ? tick - item.startedAt : 0) : (item.progress?.durationMs ?? 0)
  const name = s(c.input.description) || s(c.input.subagent_type) || 'Agent'
  const p = item.progress
  const now = doing.text || p?.summary || (p?.lastTool ? verbOf(p.lastTool) : '') || t('chatView.agentStarting')
  const [open, setOpen] = useState(false)
  const line = (
    <>
      <Dot state={running ? 'active' : failed ? 'danger' : 'neutral'} />
      <span aria-hidden className="shrink-0 font-sans">{agentEmoji(s(c.input.subagent_type))}</span>
      <span className="shrink-0 text-[var(--strong-foreground)]">{running ? name : t(failed ? 'chatView.agentFailedLine' : outcome === 'asks' ? 'chatView.agentAsksLine' : 'chatView.agentDoneLine', { name })}</span>
      {running && <span className="min-w-0 truncate text-[var(--bureau-ink-muted)]">{now}</span>}
      {elapsed > 0 && <span className="shrink-0 text-[var(--bureau-ink-faint)] tabular-nums">· {formatDuration(elapsed)}</span>}
      <span className="flex-1" />
    </>
  )
  const stop = running && item.taskId && (
    <button type="button" onClick={() => void window.atelier.chat.stopTask(ctx.chatKey, item.taskId ?? '')} className="shrink-0 px-1 font-mono text-small text-[var(--bureau-ink-faint)] transition-colors duration-120 hover:text-[var(--strong-foreground)]">
      {t('chatView.agentStop')}
    </button>
  )
  // A mission's: the detail is the journal's.
  if (show)
    return (
      <div className="flex items-center">
        <button type="button" onClick={() => show(c.id)} className={cn(ROW, ROW_HOVER, 'group/row')}>
          {line}
          <Chevron />
        </button>
        {stop}
      </div>
    )
  return (
    <Collapsible open={open} onOpenChange={setOpen} className="flex min-w-0 flex-col">
      <div className="flex items-center">
        <CollapsibleTrigger className={cn(ROW, ROW_HOVER, 'group/row')}>
          {line}
          <Chevron className="group-data-[state=open]/row:rotate-90" />
        </CollapsibleTrigger>
        {stop}
      </div>
      <CollapsibleContent className="flex flex-col gap-1 py-1 pl-[18px]">
        {open && <SubagentWork chatKey={ctx.chatKey} project={ctx.project} cwd={ctx.cwd} callId={c.id} running={running} onOpenInside={ctx.openInside ?? (() => undefined)} />}
        {c.result && !running && (
          <div className="flex flex-col gap-1 border-t border-[var(--bureau-filet)] pt-2">
            <span className="font-mono text-small text-[var(--bureau-ink-muted)]">{t('chatView.agentReport')}</span>
            <Prose text={c.result} links={ctx.links} className="text-body text-[var(--bureau-ink-muted)]" />
          </div>
        )}
      </CollapsibleContent>
    </Collapsible>
  )
}

/** A question asked earlier and what became of it: the folded card. The one that waits is the card with its rail. */
function Asked({ item }: { item: Extract<ChatItem, { kind: 'question' }> }): React.JSX.Element | null {
  if (item.call.status === 'running') return null
  return <AnsweredQuestion item={item} />
}

/** Its list of tasks: a grey heading with the count, one row per step — done, under way, to do. */
function Todos({ item }: { item: Extract<ChatItem, { kind: 'todos' }> }): React.JSX.Element {
  const done = item.todos.filter((x) => x.status === 'completed').length
  return (
    <div className="flex min-w-0 flex-col px-1 font-mono text-small">
      <span className="flex h-[22px] items-center gap-2 text-[var(--bureau-ink-muted)]">
        <span className="size-1.5 shrink-0" aria-hidden />
        <span className="text-[var(--strong-foreground)]">{t('chatView.todos')}</span>
        <span className="tabular-nums">
          {done}/{item.todos.length}
        </span>
      </span>
      {item.todos.map((x, k) => (
        <span key={k} className="flex h-[22px] min-w-0 items-center gap-2">
          <Dot state={x.status === 'completed' ? 'neutral' : x.status === 'in_progress' ? 'active' : 'todo'} />
          <span className={cn('min-w-0 truncate', x.status === 'completed' ? 'text-[var(--bureau-ink-faint)] line-through' : x.status === 'in_progress' ? 'text-[var(--strong-foreground)]' : 'text-[var(--reading-foreground)]')}>
            {x.status === 'in_progress' && x.activeForm ? x.activeForm : x.content}
          </span>
        </span>
      ))}
    </div>
  )
}

/**
 * A run closes: a rule with how long I worked, then the files I changed in it with their counts — git's at the turn's
 * end when the main process counted it (the grey line says « d'après git »), else read from my edits.
 */
function RunEnd({ durationMs, files, source = 'edits', fresh = false }: { durationMs: number; files: ChangedLines[]; source?: 'git' | 'edits'; /** just closed: the rule fades in, the card slides open */ fresh?: boolean }): React.JSX.Element {
  const [all, setAll] = useState(false)
  // A turn that merged a branch changes hundreds of files (Theo, 2026-10-26, 449 rows on screen: « sans limite max ») —
  // its card shows the total and the ones that changed most; the rest opens on demand, in a list that scrolls inside.
  const many = files.length > FILES_SHOWN
  const shown = many && !all ? [...files].sort((a, b) => b.plus + b.minus - (a.plus + a.minus)).slice(0, FILES_SHOWN) : files
  const plus = files.reduce((n, f) => n + f.plus, 0)
  const minus = files.reduce((n, f) => n + f.minus, 0)
  return (
    <div className="flex flex-col gap-2 py-1">
      <div className={cn('flex items-center gap-3 font-mono text-small text-[var(--bureau-ink-faint)]', fresh && 'bureau-fondu')}>
        <span className="h-px flex-1 bg-[var(--bureau-filet)]" aria-hidden />
        <span className="tabular-nums">{t('chatView.worked', { duration: formatDuration(durationMs) })}</span>
        <span className="h-px flex-1 bg-[var(--bureau-filet)]" aria-hidden />
      </div>
      {files.length > 0 && (
        <div className={cn(fresh && 'bureau-deplie')}>
          {/* The files, one row of 28 px each with the icon of its kind, on a card of the panel surface. */}
          <div className="flex w-fit min-w-[280px] max-w-full flex-col rounded-[var(--bureau-r-carte)] border border-[var(--bureau-filet)] bg-[var(--bureau-panneau)] px-3 py-2 font-mono text-small">
            <span className="flex h-7 items-center gap-2 text-[var(--bureau-ink-muted)]">
              {t('chatView.filesChanged', { count: files.length })}
              {many && (
                <span className="tabular-nums">
                  · <span className="text-diff-add-text">+{plus}</span> <span className="text-diff-remove-text">−{minus}</span>
                </span>
              )}
              {source === 'git' && <span className="text-[var(--bureau-ink-faint)]"> · {t('chatView.fromGit')}</span>}
            </span>
            <div className={cn('flex flex-col', all && 'max-h-[336px] overflow-y-auto')}>
              {shown.map((f) => {
                const Icon = fileKindIcon(f.file)
                return (
                  <span key={f.path} className="flex h-7 min-w-0 shrink-0 items-center gap-2.5">
                    <Icon className="size-4 shrink-0 text-[var(--bureau-ink-faint)]" aria-hidden />
                    <span className="min-w-0 truncate text-[var(--reading-foreground)]" title={f.path}>{f.file}</span>
                    <span className="ml-auto shrink-0 pl-3 tabular-nums">
                      <span className="text-diff-add-text">+{f.plus}</span> <span className="text-diff-remove-text">−{f.minus}</span>
                    </span>
                  </span>
                )
              })}
            </div>
            {many && (
              <button type="button" onClick={() => setAll((x) => !x)} className="flex h-7 items-center gap-2 text-left font-sans text-small text-[var(--bureau-ink-muted)] transition-colors duration-120 hover:text-[var(--strong-foreground)]">
                <Chevron className={cn(all && 'rotate-90')} />
                {all ? t('chatView.fewerFiles') : t('chatView.moreFiles', { count: files.length - FILES_SHOWN })}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

/** A turn's card shows this many files at most, the ones that changed most, before « Voir les n autres ». */
const FILES_SHOWN = 8

/** The icon of a file's kind, by its extension: an image, JSON, code, else a document. */
function fileKindIcon(file: string): LucideIcon {
  const ext = file.toLowerCase().split('.').pop() ?? ''
  if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'ico'].includes(ext)) return ImageIcon
  if (['json', 'jsonc', 'yaml', 'yml', 'toml'].includes(ext)) return FileJson
  if (['ts', 'tsx', 'js', 'jsx', 'mjs', 'cjs', 'css', 'html', 'py', 'rs', 'go', 'sh', 'sql', 'swift', 'kt', 'java', 'rb', 'php'].includes(ext)) return Code
  return FileText
}

/**
 * The live line (langage.md, « Les pièces de la conversation »): what I do right now, in the first person, how long
 * since this turn began, the mark breathing. The only thing on screen that says « running ».
 */
export function NowLine({ s, since, cwd, className }: { s: ChatState; since: number | null; cwd: string; className?: string }): React.JSX.Element {
  const now = useNow(true)
  const calls = [...s.calls.values()]
  const last = calls.reverse().find((c) => c.status === 'running' && !['Agent', 'Task'].includes(c.name) && !/(^AskUserQuestion$|__ask$)/.test(c.name))
  const agent = [...s.agents.values()].find((a) => a.call.status === 'running' || a.working === true)
  const s_ = (v: unknown): string => (typeof v === 'string' ? v : '')
  const text = last
    ? nowOf(last, cwd)
    : agent
      ? t('chatView.now.agent', { name: s_(agent.call.input.description) || s_(agent.call.input.subagent_type) || 'Agent' })
      : s.streaming
        ? t('chatView.now.writing')
        : t('chatView.now.thinking')
  return (
    <div className={cn(COLUMN, 'h-8 shrink-0 flex-row items-center gap-2 py-0 font-mono text-small text-[var(--bureau-ink-muted)]', className)} role="status">
      <VoiceMark />
      <span className="min-w-0 truncate">{text}</span>
      {since !== null && <span className="shrink-0 text-[var(--bureau-ink-faint)] tabular-nums">{formatDuration(Math.max(0, now - since))}</span>}
    </div>
  )
}

/** « Je lis apps/atelier/src/Chat.tsx »: a running call in the first person. */
function nowOf(c: ToolCall, cwd: string): string {
  const cat = categoryOf(c.name)
  const target = shownTarget(c, cwd)
  if (cat === 'jarvis' || cat === 'other') return t(`chatView.now.${cat}`, { target: `${verbOf(c.name)} ${target}`.trim().toLowerCase() })
  return t(`chatView.now.${cat}`, { target })
}

/** The Wizz, on the box's toolbar: it asks the brain, right now, where it stands — in two lines, what it does and what it waits for. */
function Wizz({ chatKey }: { chatKey: string }): React.JSX.Element {
  return (
    <Button variant="ghost" size="icon-sm" type="button" className="text-[var(--bureau-ink-muted)]" title={t('chatView.msnWizzTitle')} aria-label={t('chatView.msnWizz')} onClick={() => chatKey && void window.atelier.chat.send(chatKey, t('chatView.msnWizzMessage'))}>
      <Notification />
    </Button>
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
    <div className="anim-apparait fixed inset-0 z-50 flex cursor-zoom-out items-center justify-center bg-[var(--bureau-visionneuse)]/75 p-8" onClick={onClose}>
      <img src={url} alt="" className="max-h-full max-w-full rounded-md ring-1 ring-[var(--bureau-sur-fond)]/25" />
    </div>
  )
}

/**
 * What you started writing in a conversation, kept while you go elsewhere (Theo, 2026-10-21: « je bascule sur un
 * autre écran, je perds mon message »): per conversation, its text and files kept across a reload too, its images
 * (too heavy to store) while Jarvis stays open.
 */
type Draft = { text: string; images: Pasted[]; files: { name: string; path: string }[] }
const DRAFTS = 'jarvis.drafts'
const drafts = new Map<string, Draft>()
const storedDrafts = (): Record<string, Omit<Draft, 'images'>> => {
  try {
    return JSON.parse(localStorage.getItem(DRAFTS) ?? '{}') as Record<string, Omit<Draft, 'images'>>
  } catch {
    return {}
  }
}
const draftOf = (key: string): Draft | null => {
  const stored = storedDrafts()[key]
  return drafts.get(key) ?? (stored ? { ...stored, images: [] } : null)
}
const keepDraft = (key: string, d: Draft): void => {
  const empty = d.text.trim() === '' && d.images.length === 0 && d.files.length === 0
  if (empty) drafts.delete(key)
  else drafts.set(key, d)
  try {
    const all = storedDrafts()
    if (empty || (d.text.trim() === '' && d.files.length === 0)) delete all[key]
    else all[key] = { text: d.text, files: d.files }
    localStorage.setItem(DRAFTS, JSON.stringify(all))
  } catch {
    /* private window: kept while Jarvis stays open */
  }
}

/**
 * The box (langage.md, « Les pièces de la conversation »): a two-row card — what you write, then its toolbar: the
 * quiet buttons on the left (join a file, the Wizz), the square send button on the right —, a 1 px rule that turns
 * blue with the focus; under it, a line of facts (the model, the context, what was consumed).
 */
function Composer({
  draftKey,
  busy,
  onSend,
  onStop,
  asking = false,
  extra,
  tools,
}: {
  /** buttons of its own on the toolbar (the Wizz) */
  extra?: React.ReactNode
  /** what it says of the conversation, at the right of the bar before the send: its context, its model */
  tools?: React.ReactNode
  /** the conversation the draft belongs to: its key and its Claude session (empty before the first message) */
  draftKey: string
  busy: boolean
  onSend: (text: string, images: Pasted[]) => void
  onStop: () => void
  /** a question waits: what you write answers it */
  asking?: boolean
}): React.JSX.Element {
  const [text, setText] = useState(() => draftOf(draftKey)?.text ?? '')
  const [images, setImages] = useState<Pasted[]>(() => draftOf(draftKey)?.images ?? [])
  // The other files joined (a PDF, a CSV, some code): their path goes with the message, the AI reads them.
  const [files, setFiles] = useState<{ name: string; path: string }[]>(() => draftOf(draftKey)?.files ?? [])
  // Another conversation: its own draft. One whose session wasn't known yet (written in the first instants, or a
  // fresh discussion getting its id) brings what was written along.
  const shownKey = useRef(draftKey)
  useEffect(() => {
    if (shownKey.current === draftKey) return
    const from = shownKey.current
    shownKey.current = draftKey
    const d = draftOf(draftKey)
    if (!d && from.endsWith(':')) return keepDraft(draftKey, { text, images, files })
    setText(d?.text ?? '')
    setImages(d?.images ?? [])
    setFiles(d?.files ?? [])
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftKey])
  // Kept as you write; the render that switched conversation still holds the old one's words, so it saves nothing.
  const savedKey = useRef(draftKey)
  useEffect(() => {
    if (savedKey.current !== draftKey) {
      savedKey.current = draftKey
      return
    }
    keepDraft(draftKey, { text, images, files })
  }, [text, images, files, draftKey])
  const picker = useRef<HTMLInputElement>(null)
  const box = useRef<HTMLTextAreaElement>(null)
  useEffect(() => box.current?.focus(), [])
  // The box grows with what you write, up to a third of the screen — measured again when its width changes: measured
  // while its panel was still opening, narrow, it kept a wrapped placeholder's height (Theo, 2026-10-22: « la zone de
  // chat est devenue énorme »).
  useEffect(() => {
    const el = box.current
    if (!el) return
    const fit = (): void => {
      el.style.height = 'auto'
      el.style.height = `${Math.min(el.scrollHeight, 240)}px`
    }
    fit()
    let width = el.clientWidth
    const seen = new ResizeObserver(() => {
      if (el.clientWidth === width) return
      width = el.clientWidth
      fit()
    })
    seen.observe(el)
    return () => seen.disconnect()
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

  const ready = text.trim() !== '' || images.length > 0 || files.length > 0
  const go = (): void => {
    if (!ready) return
    const joined = files.length > 0 ? `\n\n${t('chatView.filesJoined')}\n${files.map((f) => `- ${f.path}`).join('\n')}` : ''
    onSend(`${text.trim()}${joined}`.trim(), images)
    setText('')
    setImages([])
    setFiles([])
  }
  const addFiles = (list: Iterable<File>): void => {
    for (const f of list) {
      if (!/^image\/(png|jpeg|gif|webp)$/.test(f.type)) {
        const path = window.atelier.pathForFile(f)
        if (path) setFiles((x) => (x.some((y) => y.path === path) ? x : [...x, { name: f.name, path }]))
        continue
      }
      const reader = new FileReader()
      reader.onload = () => {
        const url = String(reader.result)
        setImages((x) => [...x, { mediaType: f.type, data: url.split(',')[1] ?? '', url }])
      }
      reader.readAsDataURL(f)
    }
  }

  // What's joined, on one row above the words: the files as labels, the images as thumbnails.
  const attached = (images.length > 0 || files.length > 0) && (
    <div className="flex flex-wrap items-center gap-2 px-3 pt-2.5">
      {files.map((f) => (
        <span key={f.path} title={f.path} className="flex h-6 max-w-[260px] items-center gap-1.5 rounded-[var(--bureau-r-controle)] border border-[var(--bureau-filet-fort)] pr-0.5 pl-2 font-mono text-small text-[var(--reading-foreground)]">
          <FileText className="size-3 shrink-0 text-[var(--bureau-ink-faint)]" />
          <span className="truncate">{f.name}</span>
          <Button variant="ghost" size="icon-xs" type="button" title={t('chatView.removeFile')} onClick={() => setFiles((x) => x.filter((y) => y.path !== f.path))} className="size-5 text-[var(--bureau-ink-faint)]">
            <X className="size-3" />
          </Button>
        </span>
      ))}
      {images.map((img, k) => (
        <div key={k} className="relative">
          <button type="button" onClick={() => setEnlarged(img.url)} title={t('chatView.enlarge')} className="cursor-zoom-in">
            <img src={img.url} alt="" className="size-14 rounded-[var(--bureau-r-controle)] border border-[var(--bureau-filet-fort)] object-cover" />
          </button>
          <Button variant="outline" size="icon-xs" type="button" title={t('chatView.removeImage')} onClick={() => setImages((x) => x.filter((_, n) => n !== k))} className="absolute -top-1.5 -right-1.5 size-4 bg-[var(--bureau-fenetre)] text-[var(--bureau-ink-faint)]">
            <X className="size-2.5" />
          </Button>
        </div>
      ))}
    </div>
  )
  return (
    <div className={cn(COLUMN, 'shrink-0 gap-1 pt-2 pb-2')}>
      {enlarged && <Lightbox url={enlarged} onClose={() => setEnlarged(null)} />}
      {offer && (
        <div className="anim-apparait flex items-center gap-2 rounded-[var(--bureau-r-carte)] border border-state-attention/50 bg-[var(--state-attention-bg)] px-2 py-1.5 text-small">
          <button type="button" onClick={() => setEnlarged(offer.url)} title={t('chatView.enlarge')} className="shrink-0 cursor-zoom-in">
            <img src={offer.url} alt="" className="h-9 w-14 rounded-none border border-[var(--bureau-filet-fort)] object-cover" />
          </button>
          <span className="min-w-0 flex-1">
            <b className="font-medium text-[var(--strong-foreground)]">{t(offer.copied ? 'chatView.copiedTitle' : 'chatView.screenshotTitle')}</b>
            <span className="block text-caption text-[var(--bureau-ink-muted)]">{t(offer.copied ? 'chatView.copiedHint' : 'chatView.screenshotHint')}</span>
          </span>
          <Button variant="outline" size="xs" onClick={takeOffer}>
            {t('chatView.screenshotAdd')}
          </Button>
          <Button variant="ghost" size="icon-xs" onClick={() => setOffer(null)} aria-label={t('common.close')} className="text-[var(--bureau-ink-faint)]">
            <X className="size-3" />
          </Button>
        </div>
      )}
      <div
        className="flex min-w-0 flex-col rounded-[var(--bureau-r-menu)] border border-[var(--bureau-filet-fort)] bg-[var(--bureau-fenetre)] transition-colors duration-120 focus-within:border-[var(--bureau-filet-focus)]"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault()
          addFiles(e.dataTransfer.files)
        }}
      >
        <input
          ref={picker}
          type="file"
          multiple
          hidden
          onChange={(e) => {
            addFiles(e.target.files ?? [])
            e.target.value = ''
            box.current?.focus()
          }}
        />
        {attached}
        <Textarea
          variant="bare"
          ref={box}
          data-composer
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
          placeholder={asking ? t('chatView.placeholderAsk') : busy ? t('chatView.placeholderBusy') : t('chatView.placeholder')}
          className="block max-h-[240px] min-h-[48px] px-4 pt-3 pb-2 text-reading text-[var(--strong-foreground)] placeholder:text-[var(--bureau-ink-faint)]"
        />
        {/* Its bar: joindre and the Wizz at 32 px with 16 px icons at the left, the send at the right — filled blue once there is something to send, a quiet ghost otherwise. */}
        <div className="flex h-11 items-center gap-1 px-2 pb-2">
          <Button variant="ghost" size="icon-sm" type="button" className="text-[var(--bureau-ink-muted)]" title={t('chatView.attach')} aria-label={t('chatView.attach')} onClick={() => picker.current?.click()}>
            <Attachment />
          </Button>
          {extra}
          <span className="flex-1" />
          {tools}
          {busy && !ready ? (
            <button
              type="button"
              title={`${t('chatView.stop')} (Esc)`}
              aria-label={t('chatView.stop')}
              onClick={onStop}
              className="grid size-8 shrink-0 place-items-center rounded-[var(--bureau-r-entree)] border border-[var(--bureau-filet-fort)] text-[var(--strong-foreground)] transition-colors duration-120 hover:border-[var(--bureau-bord-survol)]"
            >
              <Stop className="size-4" />
            </button>
          ) : (
            <button
              type="button"
              title={`${t('chatView.send')} (↵)`}
              aria-label={t('chatView.send')}
              disabled={!ready}
              onClick={go}
              className={cn(
                'grid size-8 shrink-0 place-items-center rounded-[var(--bureau-r-entree)] transition-colors duration-120 disabled:pointer-events-none',
                ready ? 'bg-[image:var(--bureau-bouton-principal)] text-[var(--bureau-bouton-principal-texte)] hover:brightness-90' : 'text-[var(--bureau-ink-faint)]',
              )}
            >
              <ArrowUp className="size-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

/** What you sent, as you saw it (Theo, 2026-10-19: « l'image n'apparaît pas »): its thumbnails. */
function Thumbnails({ images }: { images: string[] }): React.JSX.Element | null {
  if (images.length === 0) return null
  return (
    <div className="flex flex-wrap gap-1.5">
      {images.map((src, k) => (
        <img key={k} src={src} alt={t('chatView.images', { count: 1 })} className="max-h-40 max-w-[240px] rounded-[var(--bureau-r-controle)] border border-[var(--bureau-filet-fort)] object-contain" />
      ))}
    </div>
  )
}

// ── The facts in the chrome, and the sample ────────────────────────────────

/**
 * A discussion's head under the window's title bar (langage.md, « La conversation »): the identity row every window
 * shares — the project's square, its name, « › Discussion » — and on the same line, in mono grey, its facts: the
 * branch the discussion works on. One row, nothing else.
 */
export function ConversationHeader({ project, name, facts = [], crew }: { project: string; name: string; facts?: Fact[]; /** who of the crew works right now, at the row's end */ crew?: React.ReactNode }): React.JSX.Element {
  const any = facts.some((f) => (typeof f === 'string' ? f !== '' : !!f && f.text !== ''))
  return (
    <IdentityBand
      project={project}
      name={name}
      crumb={t('bureau.discussion')}
      inline={
        (any || crew) && (
          <>
            {any && (
              <>
                <span aria-hidden className="shrink-0 font-mono text-small text-[var(--bureau-ink-faint)]">·</span>
                <Facts items={facts} className="min-w-0" />
              </>
            )}
            {crew && (
              <>
                <span className="min-w-0 flex-1" />
                {crew}
              </>
            )}
          </>
        )
      }
    />
  )
}

/**
 * The conversation on a state given to it, nothing live behind: the System page shows every piece on a sample. Its
 * composer sends nowhere, its question answers through `onReply`.
 */
export function ConversationPreview({
  s,
  ask = null,
  answered,
  cwd = '',
  since = null,
  header,
  footer,
  onReply,
  hover = false,
  unseen = false,
  atTop = false,
}: {
  s: ChatState
  ask?: Ask | null
  /** answers already given in the round shown */
  answered?: Record<number, string>
  cwd?: string
  /** when the turn began, for the live line */
  since?: number | null
  header?: React.ReactNode
  footer?: React.ReactNode
  onReply?: (text: string) => void
  /** as under the pointer: the action row of each message shown */
  hover?: boolean
  /** the « new messages » pill shown */
  unseen?: boolean
  /** opened at its top, not its end */
  atTop?: boolean
}): React.JSX.Element {
  const links = useLinks(() => undefined)
  const ctx: Ctx = { cwd, links, chatKey: '', project: '' }
  const scroller = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (scroller.current && !atTop) scroller.current.scrollTop = scroller.current.scrollHeight
  }, [atTop])
  return (
    <ShowAgent.Provider value={null}>
      <div data-thread className="flex h-full min-h-0 flex-col">
        {header}
        <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto">
          <div className={COLUMN} data-hover={hover ? '' : undefined}>
            <Stream s={s} known={new Set(s.items.map((i) => i.id))} ctx={ctx} />
            {ask && <QuestionCard ask={ask} folderId="" onReply={onReply} answered={answered} />}
          </div>
        </div>
        {unseen && <NewMessages onClick={() => scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: 'smooth' })} />}
        {s.busy && !ask && <NowLine s={s} since={since} cwd={cwd} />}
        <Composer draftKey="apercu:" busy={s.busy} onSend={() => undefined} onStop={() => undefined} asking={ask !== null} extra={<Wizz chatKey="" />} tools={footer} />
      </div>
    </ShowAgent.Provider>
  )
}
