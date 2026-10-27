import { createContext, memo, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import Markdown, { defaultUrlTransform, type Components } from 'react-markdown'
import { codeComponents, langOfFile, useTokens } from '@/components/design/code'
import { richComponents, richRehype, richRemark } from '@/components/design/rich'
import { FileMenu } from '@/components/design/openWith'
import remarkGfm from 'remark-gfm'
import { cn } from 'cn'
import { ArrowDown, ArrowLeft, ArrowUp, Check, ChevronRight, Code, Copy, FileJson, FileText, ImageIcon, Notification, Plus, Quotes, Reply, Stop, X, type LucideIcon } from '@/components/design/icons'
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
import { desktopSurface } from '@/components/bureau/windows'
import { JarvisMark } from '@/components/design/jarvisMark'
import { AuthorAvatar, authorColor, roleName, roleOf, roleThe, useAuthorName, type Author } from '@/components/conversation/members'
import { Embed, ResultCard, resultsOf } from '@/components/conversation/cards'

/**
 * Jarvis in a chat (decision 024), with Discord's codes (GLOSSARY.md, « Message », 2026-10-27): every message on the
 * left under its author — you, Jarvis, each subagent as a member of the team —, a message's lines grouped under one
 * head while the same author goes on, a line between two days, « Nouveau » where you stopped reading. My technical
 * work folds into one sentence inside my message, the call running on one line under it; a subagent is one live line
 * under the message that sent it, its thread in the right panel; what a turn produced, a card. The same session as the
 * terminal, read from its transcript, then live.
 */

export default function ChatThread({
  chatKey,
  project,
  cwd,
  folder,
  ask,
  onOpenInside,
  title = '',
  seenKey = '',
  marks = [],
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
  /** the salon's name, for the composer's « Envoyer un message dans #… » */
  title?: string
  /** where the last message read is kept (its session): none, no « Nouveau » */
  seenKey?: string
  /** what happened beside the words (a mission's tickets), set in the stream at its time */
  marks?: FeedMark[]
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

  // Where you stopped reading (Theo, 2026-10-27: « très important »): the first message of someone else newer than the
  // last one you saw, read once when the conversation opens; the « Nouveau » line stays there until you leave.
  const unread = useRef<string | null>(null)
  if (unread.current === null && loads > 0) {
    const last = seenKey ? readSeen(seenKey) : ''
    unread.current = (last && s.items.find((i) => (i.kind === 'ai' || i.kind === 'agent') && !!i.at && i.at > last)?.id) || ''
  }
  const newest = s.items.reduce((n, i) => ('at' in i && i.at && i.at > n ? i.at : n), '')

  // Stuck to the bottom until you scroll up to read. What arrives pushes the conversation up
  // smoothly (Theo, 2026-10-14, after Factory's chat): each frame covers part of the way left, so a
  // new message slides into place instead of the thread jumping. Opening a conversation goes
  // straight to its end — or to the « Nouveau » line, when there is one.
  const scroller = useRef<HTMLDivElement>(null)
  const stuck = useRef(true)
  const jumped = useRef(false)
  // A fresh reading opens at its end.
  useEffect(() => {
    jumped.current = false
  }, [loads])
  const following = useRef(0)
  // Scrolled up to read while the stream grew: a pill says so, and leads back down (Theo, 2026-10-21). Far up, the
  // same pill says « Revenir au présent », as Discord's.
  const [unseen, setUnseen] = useState(false)
  const [far, setFar] = useState(false)
  useEffect(() => {
    if (!stuck.current && jumped.current) setUnseen(true)
  }, [s.items.length, s.streaming.length])
  // Seen while you're at the end: the newest message is read.
  useEffect(() => {
    if (seenKey && newest && loads > 0 && stuck.current) writeSeen(seenKey, newest)
  }, [newest, loads, seenKey])
  const toEnd = (): void => {
    const z = scroller.current
    if (!z) return
    stuck.current = true
    setUnseen(false)
    setFar(false)
    z.scrollTo({ top: z.scrollHeight, behavior: 'smooth' })
  }
  // Before the frame is painted: opening a conversation shows its end at once, never its top then a jump
  // (Theo, 2026-10-21: « à l'ouverture d'un ticket l'affichage est très brut »).
  useLayoutEffect(() => {
    const z = scroller.current
    if (!z || !stuck.current || jumped.current) return
    const mark = unread.current ? z.querySelector<HTMLElement>('[data-unread]') : null
    if (mark) {
      z.scrollTop = Math.max(0, mark.offsetTop - 56)
      stuck.current = z.scrollHeight - z.scrollTop - z.clientHeight < 32
      setFar(z.scrollHeight - z.scrollTop - z.clientHeight > z.clientHeight * 1.5)
    } else z.scrollTop = z.scrollHeight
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

  // A passage quoted (Theo, 2026-10-27): above the box until sent, then a Markdown quote at the head of the message.
  const [quote, setQuote] = useState('')
  // « Citer » over a selection in a message.
  const [cite, setCite] = useState<{ text: string; x: number; y: number } | null>(null)
  const thread = useRef<HTMLDivElement>(null)
  // The selection gone (a click elsewhere, a key), its « Citer » goes with it.
  useEffect(() => {
    const gone = (): void => {
      if (!window.getSelection()?.toString().trim()) setCite(null)
    }
    document.addEventListener('selectionchange', gone)
    return () => document.removeEventListener('selectionchange', gone)
  }, [])
  const onSelect = (): void =>
    void requestAnimationFrame(() => {
      const sel = window.getSelection()
      const text = sel?.toString().trim() ?? ''
      const node = sel && sel.rangeCount > 0 ? sel.getRangeAt(0).commonAncestorContainer : null
      const el = node instanceof Element ? node : node?.parentElement
      if (!sel || !text || !el?.closest('[data-line]') || !scroller.current?.contains(el) || !thread.current) return setCite(null)
      const r = sel.getRangeAt(0).getBoundingClientRect()
      const box = thread.current.getBoundingClientRect()
      setCite({ text, x: r.left + r.width / 2 - box.left, y: r.top - box.top })
    })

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
    setCite(null)
    const z = e.currentTarget
    setFar(z.scrollHeight - z.scrollTop - z.clientHeight > z.clientHeight * 1.5)
    // Our own glide down isn't the person scrolling: only a move away from the end unsticks.
    if (following.current) return
    stuck.current = z.scrollHeight - z.scrollTop - z.clientHeight < 32
    if (stuck.current) {
      setUnseen(false)
      if (seenKey && newest) writeSeen(seenKey, newest)
    }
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
    <QuoteTo.Provider value={setQuote}>
      <div ref={thread} data-thread className="relative flex h-full min-h-0 flex-col">
        <div ref={scroller} onScroll={onScroll} onWheel={onWheel} onMouseUp={onSelect} className="relative min-h-0 flex-1 overflow-y-auto">
          {/* A band across the top with its shadow, never a bubble (Theo, 2026-10-26: « ça prête à confusion car on
              dirait que c'est un message dans le flux »). */}
          {lastYou && youAbove && (
            <div className="sticky top-0 z-20 h-0">
              <button
                type="button"
                onClick={() => scroller.current?.querySelector(`[data-you="${CSS.escape(lastYou.id)}"]`)?.scrollIntoView({ block: 'start', behavior: 'smooth' })}
                title={t('chatView.toYourMessage')}
                className="bureau-arrivee flex h-10 w-full items-center border-b border-shell-hairline bg-shell-main text-left shadow-[0_6px_16px_rgb(0_0_0/0.35)] transition-colors duration-120 hover:bg-shell-raised"
              >
                <span className="flex w-full min-w-0 items-center gap-2.5 px-4">
                  <ArrowUp className="size-3.5 shrink-0 text-muted-foreground" />
                  <span className="shrink-0 text-small font-medium text-muted-foreground">{t('chatView.youSaid')}</span>
                  <span className="min-w-0 truncate text-body text-[var(--strong-foreground)]">{lastYou.text || t('chatView.anImage')}</span>
                </span>
              </button>
            </div>
          )}
          <div className={COLUMN}>
            {/* A conversation not yet begun: one grey line, before anyone spoke. */}
            {s.items.length === 0 && !s.streaming && !ask && <p className="px-4 text-row text-muted-foreground">{t('chatView.msnIntro')}</p>}
            <Stream s={s} known={known} ctx={ctx} streamed={streamed.current} unread={unread.current ?? ''} marks={marks} />
            {ask && (
              <div className={INDENT}>
                <QuestionCard key={ask.qid} ask={ask} folderId={folder} from={[project.split('/').pop(), title && `#${title}`].filter(Boolean).join(' · ')} />
              </div>
            )}
          </div>
        </div>
        {cite && (
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              setQuote(cite.text)
              setCite(null)
              window.getSelection()?.removeAllRanges()
            }}
            style={{ left: cite.x, top: cite.y }}
            className="absolute z-30 flex h-8 -translate-x-1/2 -translate-y-[calc(100%+6px)] items-center gap-1.5 rounded-control bg-shell-raised px-2.5 text-body font-medium text-[var(--strong-foreground)] shadow-shell transition-colors duration-120 hover:bg-[color-mix(in_oklab,var(--shell-raised),white_6%)]"
          >
            <Quotes className="size-4" />
            {t('conversation.quote')}
          </button>
        )}
        {(unseen || far) && <BackToPresent onClick={toEnd} fresh={unseen} />}
        {/* Who works right now, above the box as Discord's « … écrit » (GLOSSARY.md): nothing when nobody does. */}
        <TypingLine s={s} hidden={!!ask} />
        <Composer
          draftKey={`${chatKey}:${session}`}
          busy={s.busy}
          onSend={send}
          onStop={() => void window.atelier.chat.stop(chatKey)}
          asking={ask !== null}
          salon={title}
          quote={quote}
          onQuote={setQuote}
          extra={<Wizz chatKey={chatKey} />}
          tools={<ComposerTools chatKey={chatKey} session={session} onExport={exportConversation} />}
        />
      </div>
    </QuoteTo.Provider>
  )
}

/** The last message you saw in each conversation, by its time (ISO), kept in this window's storage. */
const SEEN = 'jarvis.seen'
function readSeen(key: string): string {
  try {
    return (JSON.parse(localStorage.getItem(SEEN) ?? '{}') as Record<string, string>)[key] ?? ''
  } catch {
    return ''
  }
}
function writeSeen(key: string, at: string): void {
  try {
    const all = JSON.parse(localStorage.getItem(SEEN) ?? '{}') as Record<string, string>
    if ((all[key] ?? '') >= at) return
    all[key] = at
    localStorage.setItem(SEEN, JSON.stringify(all))
  } catch {
    /* private window: no « Nouveau » next time */
  }
}

/** A message's text handed to the box as a quote: « Répondre » on a message, « Citer » on a passage. */
const QuoteTo = createContext<((text: string) => void) | null>(null)

/** The thread's column: the whole width, as Discord's, and a short one sits at the bottom; each line keeps its own gutter (`INDENT`). */
const COLUMN = 'flex min-h-full w-full flex-col justify-end pt-4 pb-6'

/**
 * Something that happened beside the words, drawn by the host and set in the stream at its time, between two groups:
 * a mission's ticket written, moved to a step, waiting on you, shipped.
 */
export type FeedMark = { id: string; at: string; node: React.ReactNode }

/** What sits under a message's head: past the 72 px of the avatar's gutter, as Discord's. */
const INDENT = 'pr-4 pl-[72px]'

/** « ↓ Nouveaux messages » or « Revenir au présent », over the box: you're up reading; a click goes back down. */
function BackToPresent({ onClick, fresh }: { onClick: () => void; fresh: boolean }): React.JSX.Element {
  return (
    <div className="pointer-events-none relative z-30 flex justify-center">
      <button
        type="button"
        onClick={onClick}
        className="bureau-arrivee pointer-events-auto absolute -top-11 flex h-8 items-center gap-1.5 rounded-full bg-shell-raised px-3.5 text-body font-medium text-[var(--strong-foreground)] shadow-shell transition-colors duration-120 hover:bg-[color-mix(in_oklab,var(--shell-raised),white_6%)]"
      >
        {t(fresh ? 'conversation.newMessages' : 'conversation.toPresent')}
        <ArrowDown className="size-3.5" />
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

/** What the stream draws, in order: an item, a burst of tool calls, the end of a run, the words being written. */
type Block =
  | { kind: 'item'; id: string; item: ChatItem }
  | { kind: 'burst'; id: string; calls: ToolCall[] }
  /** `source`: where the files' counts come from — git at the turn's end when the main process counted it, else my own edits */
  | { kind: 'run'; id: string; durationMs: number; files: ChangedLines[]; source: 'git' | 'edits' }
  | { kind: 'writing'; id: string; text: string }

type ChangedLines = { path: string; file: string; plus: number; minus: number }

/**
 * The stream's blocks: tool calls in a row (across my messages) make one burst; a run — from one of your messages to
 * the next, or to the end once I'm done — closes with what I changed and how long I worked. Only when I did
 * something: a plain answer needs none. The files by git's count when the turn has it (`s.turns`, by your message's
 * uuid), else by my edits.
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

/** A run of lines by one author: one head (its face, its name, its time), the lines under it. */
type Group = { id: string; author: Author; at: string; blocks: Block[]; unread: boolean; lastAt: string }

/** When a block was said, when the records say it. */
const atOf = (b: Block): string => (b.kind === 'item' && 'at' in b.item ? (b.item.at ?? '') : '')

/** Two lines of the same author further apart than this start a new head, as on Discord. */
const GROUP_GAP = 7 * 60_000

const sameAuthor = (a: Author, b: Author): boolean => a.kind === b.kind && (a.kind !== 'agent' || (b.kind === 'agent' && a.role === b.role))
const dayOf = (iso: string): string => (iso ? new Date(iso).toDateString() : '')

/**
 * The blocks in groups: a new head when the author changes, the day changes, seven minutes passed, or where you
 * stopped reading. `voice`: in a subagent's thread, its words are its and what began it (the brief) is mine.
 */
function groupsOf(blocks: Block[], voice: Author | null, unread: string): Group[] {
  const out: Group[] = []
  for (const b of blocks) {
    const you = b.kind === 'item' && b.item.kind === 'you'
    const author: Author = voice ? (you ? { kind: 'jarvis' } : voice) : you ? { kind: 'you' } : { kind: 'jarvis' }
    const at = atOf(b)
    const g = out.at(-1)
    const split =
      !g ||
      !sameAuthor(g.author, author) ||
      b.id === unread ||
      (at !== '' && g.lastAt !== '' && (dayOf(at) !== dayOf(g.lastAt) || Date.parse(at) - Date.parse(g.lastAt) > GROUP_GAP))
    if (split) out.push({ id: b.id, author, at, blocks: [b], unread: b.id === unread, lastAt: at })
    else {
      g.blocks.push(b)
      if (!g.at) g.at = at
      if (at) g.lastAt = at
    }
  }
  return out
}

/**
 * The conversation as Discord draws it: a line between two days, « Nouveau » where you stopped reading, then each
 * group under its head. What wasn't there when the conversation opened comes in with a short fade.
 */
function Stream({
  s,
  known,
  ctx,
  streamed = '',
  unread = '',
  voice = null,
  marks = [],
}: {
  s: ChatState
  known: Set<string>
  ctx: Ctx
  /** the text just written live: already in, no fade */
  streamed?: string
  /** the first item you haven't seen: the « Nouveau » line before it */
  unread?: string
  /** a subagent's thread: whose words these are */
  voice?: Author | null
  /** what happened beside the words, by time (FeedMark) */
  marks?: FeedMark[]
}): React.JSX.Element {
  const blocks = blocksOf(s, ctx.cwd)
  if (s.streaming) blocks.push({ kind: 'writing', id: 'writing', text: s.streaming })
  const groups = groupsOf(blocks, voice, unread)
  const lastId = s.items.at(-1)?.id ?? ''
  const lastBlock = blocks.at(-1)
  // A mission's ticket is carded once, when first written; later rewrites aren't news.
  const tickets = new Set<number>()
  let day = ''
  const out: React.JSX.Element[] = []
  // The marks in their time's order, each before the first group said after it; the rest at the end.
  const pending = [...marks].sort((a, b) => a.at.localeCompare(b.at))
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
      out.push(<div key={`mark-${m.id}`} className={afterMark ? 'mt-0.5' : 'mt-[17px] first:mt-0'}>{m.node}</div>)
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
    out.push(
      <section key={g.id} className="mt-[17px] flex flex-col first:mt-0">
        {g.blocks.map((b, k) => {
          const live = b.kind === 'item' && b.item.kind === 'ai' && streamed !== '' && b.item.text.trim().startsWith(streamed.trim().slice(0, 200))
          const fresh = b.kind === 'run' ? !known.has(b.id === 'fin' ? lastId : b.id.slice(4)) : b.kind !== 'writing' && !known.has(b.id) && !live
          return (
            <BlockLine
              key={b.id}
              block={b}
              author={g.author}
              head={k === 0 ? g.at || '' : null}
              working={s.busy && g === groups.at(-1)}
              fresh={fresh}
              live={s.busy && b === lastBlock}
              results={b.kind === 'burst' ? resultsOf(b.calls, tickets) : []}
              ctx={ctx}
            />
          )
        })}
      </section>,
    )
  }
  markUntil(null)
  return <>{out}</>
}

// Made once: a formatter is slow to build, and the thread draws many times a second while I write.
const HOUR = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' })
const DATE = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
const SHORT = new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' })
const FULL = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'full', timeStyle: 'short' })

/** A head's time, as Discord says it: « Aujourd'hui à 14:09 », « Hier à 09:12 », else « 23/10/2026 22:11 ». */
function headTime(iso: string): string {
  const d = new Date(iso)
  const hour = HOUR.format(d)
  const today = new Date()
  const yesterday = new Date(today.getTime() - 86_400_000)
  if (d.toDateString() === today.toDateString()) return t('conversation.today', { time: hour })
  if (d.toDateString() === yesterday.toDateString()) return t('conversation.yesterday', { time: hour })
  return `${SHORT.format(d)} ${hour}`
}

/** « 26 octobre 2026 », between two days: a hairline, the date in its middle. */
function DayLine({ iso }: { iso: string }): React.JSX.Element {
  return (
    <div role="separator" className="mx-4 mt-6 mb-2 flex h-0 items-center first:mt-2">
      <span className="h-px flex-1 bg-shell-hairline" aria-hidden />
      <span className="px-2 text-small font-medium text-muted-foreground">{DATE.format(new Date(iso))}</span>
      <span className="h-px flex-1 bg-shell-hairline" aria-hidden />
    </div>
  )
}

/** « Nouveau »: where you stopped reading, a red hairline with its label at the right, as Discord's. */
function UnreadLine(): React.JSX.Element {
  return (
    <div data-unread role="separator" aria-label={t('conversation.unread')} className="relative mt-4 mr-4 ml-4 flex h-0 items-center">
      <span className="h-px flex-1 bg-shell-badge" aria-hidden />
      <span className="rounded-r-[4px] bg-shell-badge py-px pr-1.5 pl-1 text-caption leading-[14px] font-semibold text-[var(--strong-foreground)]">{t('conversation.unread')}</span>
    </div>
  )
}

/** A line of work, not words: no hover of its own, its rows have theirs. */
const WORK: ChatItem['kind'][] = ['thinking', 'tools', 'todos', 'memory', 'note']
const isWork = (b: Block): boolean => b.kind === 'burst' || b.kind === 'run' || (b.kind === 'item' && WORK.includes(b.item.kind))

/**
 * One line of a group, as a Discord message: the first carries the head — the face in the 72 px gutter, the name in
 * its colour, the time —, the others show their time in the gutter under the pointer. A message (your words, mine, an
 * agent's line) lights up under the pointer and shows its actions at its top right: Répondre, Copier, Ouvrir le fil.
 */
function BlockLine({
  block: b,
  author,
  head,
  working,
  fresh,
  live,
  results,
  ctx,
}: {
  block: Block
  author: Author
  /** the group's first line: its time ('' when unknown); null for the others */
  head: string | null
  /** the last group while I work: my face breathes */
  working: boolean
  fresh: boolean
  /** the last block while I work: a burst keeps its running call on its line */
  live: boolean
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
      className={cn('group/line relative min-w-0', INDENT, work ? 'py-px' : 'py-0.5', !work && 'transition-colors duration-75 hover:bg-shell-hover', head !== null && 'mt-0', fresh && 'bureau-arrivee')}
    >
      {head !== null ? (
        <>
          <AuthorAvatar author={author} working={working} className="absolute top-1 left-4" />
          <div className="flex min-w-0 items-baseline gap-2">
            <span className="truncate text-[16px] leading-[22px] font-medium" style={{ color: authorColor(author) }}>
              {name}
            </span>
            {head && (
              <time dateTime={head} title={FULL.format(new Date(head))} className="shrink-0 text-caption text-muted-foreground">
                {headTime(head)}
              </time>
            )}
          </div>
        </>
      ) : (
        at && (
          <time dateTime={at} title={FULL.format(new Date(at))} className="absolute top-1 left-0 w-[64px] text-right text-caption leading-5 text-muted-foreground opacity-0 group-hover/line:opacity-100">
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
                  <ResultCard key={r.id} result={r} openInside={ctx.openInside} />
                ))}
              </div>
            )}
          </>
        ) : b.kind === 'run' ? (
          <RunEnd durationMs={b.durationMs} files={b.files} source={b.source} fresh={fresh} />
        ) : b.kind === 'writing' ? (
          <Prose text={b.text} links={ctx.links} refs={ctx.refs} streaming />
        ) : b.item.kind === 'you' ? (
          <YourWords item={b.item} ctx={ctx} jarvis={author.kind === 'jarvis'} />
        ) : b.item.kind === 'ai' ? (
          <Prose text={b.item.text} links={ctx.links} refs={ctx.refs} />
        ) : (
          <Item item={b.item} ctx={ctx} />
        )}
      </div>
      {!work && (text || agent) && <LineActions text={text} agent={agent} ctx={ctx} />}
    </div>
  )
}

/**
 * A message's actions, floating at its top right under the pointer as Discord's: Répondre (the message quoted in the
 * box), Copier, and on an agent's line Ouvrir le fil.
 */
function LineActions({ text, agent, ctx }: { text: string; agent: Extract<ChatItem, { kind: 'agent' }> | null; ctx: Ctx }): React.JSX.Element {
  const quote = useContext(QuoteTo)
  const [copied, setCopied] = useState(false)
  const button = 'grid size-8 place-items-center rounded-[6px] text-muted-foreground transition-colors duration-75 hover:bg-shell-hover hover:text-[var(--strong-foreground)]'
  return (
    <div className="absolute -top-4 right-4 z-10 hidden items-center rounded-control border border-shell-hairline bg-shell-main p-0.5 shadow-shell group-hover/line:flex focus-within:flex [[data-hover]_&]:flex">
      {quote && text && (
        <button type="button" className={button} title={t('conversation.reply')} aria-label={t('conversation.reply')} onClick={() => quote(text)}>
          <Reply className="size-[18px]" />
        </button>
      )}
      {text && (
        <button
          type="button"
          className={button}
          title={copied ? t('conversation.copied') : t('conversation.copy')}
          aria-label={t('conversation.copy')}
          onClick={() => {
            void navigator.clipboard.writeText(text)
            setCopied(true)
            setTimeout(() => setCopied(false), 1200)
          }}
        >
          {copied ? <Check className="size-[18px]" /> : <Copy className="size-[18px]" />}
        </button>
      )}
      {agent && (
        <button type="button" className={cn(button, 'w-auto gap-1.5 px-2 text-body')} onClick={() => openAgentThread(ctx, agent)}>
          {t('conversation.openThread')}
          <ChevronRight className="size-3.5" />
        </button>
      )}
    </div>
  )
}

/**
 * A subagent's thread, in the right panel (GLOSSARY.md, « Fil »). What its line knows goes with it: an agent sent by
 * another agent isn't in the main conversation, its thread would not know its role or its task.
 */
function openAgentThread(ctx: Ctx, item: Extract<ChatItem, { kind: 'agent' }>): void {
  const str = (v: unknown): string => (typeof v === 'string' ? v : '')
  desktopSurface.current?.openAgent?.({ chatKey: ctx.chatKey, project: ctx.project, cwd: ctx.cwd, callId: item.call.id, type: str(item.call.input.subagent_type), task: str(item.call.input.description), at: item.at ?? '' })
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
        'size-1.5 shrink-0 rounded-full transition-colors duration-120', // a dot, round as the shell's forms (2026-10-27)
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

/**
 * Your words, as any message on Discord: plain text on the left under your name, a quote you sent with them (« > … »,
 * from « Citer » or « Répondre ») as a quote block above. Jarvis's kickoff of a subagent's thread (`jarvis`) is Markdown.
 */
function YourWords({ item, ctx, jarvis = false }: { item: Extract<ChatItem, { kind: 'you' }>; ctx: Ctx; jarvis?: boolean }): React.JSX.Element {
  if (jarvis) return <Brief text={item.text} ctx={ctx} />
  const lines = item.text.split('\n')
  let n = 0
  while (n < lines.length && /^>/.test(lines[n])) n++
  const quoted = lines.slice(0, n).map((l) => l.replace(/^> ?/, '')).join('\n')
  const rest = lines.slice(n).join('\n').trim()
  return (
    <div className={cn('flex min-w-0 flex-col gap-1', item.pending && 'opacity-60')}>
      {quoted && (
        <blockquote className="my-0.5 flex w-fit max-w-full items-start gap-2 rounded-control bg-shell-side px-3 py-1.5 text-body whitespace-pre-wrap text-muted-foreground">
          <Quotes className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          <span className="min-w-0">{quoted}</span>
        </blockquote>
      )}
      {item.images.length > 0 && <Thumbnails images={item.images} />}
      {rest && <p className="text-reading whitespace-pre-wrap text-[var(--strong-foreground)]">{rest}</p>}
      {item.pending && (
        <span className="flex items-center gap-2 text-small text-muted-foreground">
          {t('chatView.pending')}
          <button type="button" onClick={() => void window.atelier.chat.stop(ctx.chatKey)} className="text-[var(--reading-foreground)] hover:underline">
            {t('chatView.interruptToSay')}
          </button>
        </span>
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
        <span className="min-w-0 flex-1 truncate font-sans text-body text-[var(--reading-foreground)]">
          <span className="text-muted-foreground">{t('conversation.agent.brief')} · </span>
          {text.split('\n')[0]}
        </span>
        <Chevron className="group-data-[state=open]/row:rotate-90" />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <Prose text={text} links={ctx.links} refs={ctx.refs} className="text-body text-[var(--reading-foreground)]" />
      </CollapsibleContent>
    </Collapsible>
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
    // Bare, the feed's whole width as Discord's (Theo, 2026-10-27), with a rhythm (index.css `.bureau-prose`): a long
    // answer reads as paragraphs, not as a block (Theo, 2026-10-14, then 2026-10-25: « très brut de décoffrage »).
    <div className={cn('bureau-prose min-w-0', className)} data-streaming={streaming ? '' : undefined}>
      <Markdown remarkPlugins={[remarkGfm, ...richRemark, [refsPlugin, { refs }]]} rehypePlugins={richRehype} components={{ ...links, ...codeComponents, ...richComponents, ...tableCells }} urlTransform={keepJarvisLinks}>
        {text}
      </Markdown>
    </div>
  )
})

/** A subagent's words, under its line in the journal (`SubagentWork`): smaller and grey. */
function Said({ text, ctx }: { text: string; ctx: Ctx }): React.JSX.Element {
  const agent = useContext(AgentVoice)
  return <Prose text={text} links={ctx.links} refs={ctx.refs} className={cn(agent && 'text-body text-[var(--bureau-ink-muted)] [&_p]:my-1.5')} />
}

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

/**
 * Tool calls in a row fold into one sentence inside my message (Theo, 2026-10-27, Discord's codes) — « J'ai lu 6
 * fichiers et lancé 3 commandes › » — that opens on the rows; what failed and what still runs stay in sight under it.
 * `live`: the burst I'm in, whose last call keeps its line under the sentence.
 */
function Burst({ calls, ctx, live = false }: { calls: ToolCall[]; ctx: Ctx; live?: boolean }): React.JSX.Element {
  const compact = useContext(CompactWork)
  const [open, setOpen] = useState(false)
  // At a glance (a ticket's card), what I changed stands on its own; the rest folds, however few.
  const standing = compact ? calls.filter((c) => editStat(c) !== null) : []
  const rest = compact ? calls.filter((c) => editStat(c) === null) : calls
  const running = rest.filter((c) => c.status === 'running')
  const failed = rest.filter((c) => c.status === 'error')
  const done = rest.filter((c) => c.status === 'done')
  const folds = done.length > 0
  // Under the sentence, one line that stays (Theo, 2026-10-26: « il affiche très rapidement une commande avant de
  // l'enlever, comme un blink »): the call running, else the last one done until the next begins. The next call takes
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

/** « J'ai lu 4 fichiers et fait 2 recherches »: calls in a few words, in the order they came. */
function burstSentence(calls: ToolCall[]): string {
  const counts = new Map<Category, number>()
  for (const c of calls) counts.set(categoryOf(c.name), (counts.get(categoryOf(c.name)) ?? 0) + 1)
  const parts = [...counts.entries()].map(([k, n]) => t(`chatView.burst.${k}` as MessageKey, { count: n }))
  const said = parts.length > 1 ? `${parts.slice(0, -1).join(', ')}${t('chatView.burst.and')}${parts.at(-1)}` : (parts[0] ?? '')
  return t('chatView.burst.sentence', { parts: said })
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
const WELL = 'my-1 max-h-[260px] max-w-[800px] overflow-auto rounded-[var(--bureau-r-controle)] bg-[var(--bureau-bloc)] px-3 py-2 font-mono text-small leading-[18px] whitespace-pre-wrap break-all'

/** A well that failed: its whole frame in a soft red, its words red — no rail at its left. */
const FAILED_FRAME = 'border-[color-mix(in_oklab,var(--state-danger),transparent_55%)]'
const FAILED = `${FAILED_FRAME} text-[var(--state-danger-text)]`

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
        {call.status === 'error' && <div className={cn(WELL, FAILED)}>{call.result}</div>}
      </div>
    )
  }
  return <div className={cn(WELL, call.status === 'error' && FAILED)}>{call.status === 'running' ? '…' : call.result.trim() || t('chatView.noOutput')}</div>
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
    <div ref={box} className={cn(WELL, 'bg-[var(--bureau-console)] text-[var(--bureau-console-encre)]', call.status === 'error' && FAILED_FRAME)}>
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
      {state === 'error' && <div className={cn(WELL, FAILED)}>{error}</div>}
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
  const links = useLinks(onOpenInside)
  const log = useAgentLog(chatKey, project, callId, running, true)
  const ctx: Ctx = { cwd, links, chatKey, project }
  // Its brief, folded: the row already says its task, the work is what's looked at.
  const [brief, setBrief] = useState(false)
  if (!log) return <p className="font-mono text-small text-[var(--bureau-ink-muted)]">{t('chatView.agentStarting')}</p>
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

/** A subagent's report, in a few words: past its « Status: » line, without its « Proof: » label, its first line said. */
export function reportExcerpt(report: string): string {
  const line = report
    .split('\n')
    .map((l) => l.trim().replace(/^[-*•]\s+/, ''))
    .find((l) => l && !/^\**Status\**\s*:/i.test(l) && !/^Async agent launched/i.test(l))
  return (line ?? '').replace(/^(Proof|Preuve|Learned|Résultat)\s*:\s*/i, '').replace(/[*#>`]/g, '')
}

/** The three dots of someone at work, as Discord's « … écrit ». */
export function TypingDots({ className }: { className?: string }): React.JSX.Element {
  return (
    <span className={cn('typing-dots', className)} aria-hidden>
      <i />
      <i />
      <i />
    </span>
  )
}

/** An agent's state from its item: at work, how long, what it spent, how it ended. */
function agentState(item: Extract<ChatItem, { kind: 'agent' }>, now: number): { running: boolean; failed: boolean; asks: boolean; elapsed: number } {
  const c = item.call
  const running = c.status === 'running' || item.working === true
  const outcome = /^\s*Status:\s*(done|failed|asks)\b/im.exec(c.result)?.[1]
  const sent = item.at ? Date.parse(item.at) : (item.startedAt ?? 0)
  const elapsed = running ? (sent ? now - sent : 0) : item.progress?.durationMs || (item.endedAt && sent ? item.endedAt - sent : 0)
  return { running, failed: c.status === 'error' || outcome === 'failed', asks: outcome === 'asks', elapsed: Math.max(0, elapsed) }
}

/**
 * A subagent in the conversation (GLOSSARY.md, « Agent dans le fil »): one live line under the message of mine that
 * sent it, as a thread's start on Discord — its face, its role in its colour, its task in words, for how long; while
 * it works the dots and what it does right now, once back the first words of its report, a red mark when it failed;
 * « n actions · Ouvrir le fil › » opens its thread in the right panel.
 */
function AgentLine({ item, ctx }: { item: Extract<ChatItem, { kind: 'agent' }>; ctx: Ctx }): React.JSX.Element {
  const c = item.call
  const s = (v: unknown): string => (typeof v === 'string' ? v : '')
  const tick = useNow(c.status === 'running' || item.working === true)
  const { running, failed, asks, elapsed } = agentState(item, tick)
  const doing = useAgentNow(ctx.chatKey, ctx.project, ctx.cwd, c.id, running)
  // Its count of actions: what Claude Code says it spent, else read from its thread once.
  const log = useAgentLog(ctx.chatKey, ctx.project, c.id, false, !running && !item.progress?.tools)
  const actions = item.progress?.tools || (log ? log.calls.size : 0)
  const role = roleOf(c.input.subagent_type)
  const author: Author = { kind: 'agent', role }
  const p = item.progress
  const now = doing.text || p?.summary || (p?.lastTool ? verbOf(p.lastTool) : '') || t('conversation.agent.starting')
  const said = running ? now : reportExcerpt(c.result)
  return (
    <div className="my-1 flex w-full max-w-[640px] min-w-0 items-stretch">
      <button
        type="button"
        onClick={() => openAgentThread(ctx, item)}
        className="group/agent @container flex min-w-0 flex-1 flex-col gap-1 rounded-card bg-[var(--shell-card)] px-3 py-2.5 text-left transition-colors duration-120 hover:bg-[color-mix(in_oklab,var(--shell-card),white_4%)]"
      >
        <span className="flex min-w-0 items-center gap-2">
          <AuthorAvatar author={author} size={24} />
          <span className="shrink-0 text-row font-medium" style={{ color: authorColor(author) }}>
            {roleName(role)}
          </span>
          <span className="min-w-0 truncate text-row text-[var(--reading-foreground)]">{s(c.input.description)}</span>
          <span className="flex-1" />
          {elapsed >= 1000 && <span className="shrink-0 font-mono text-small text-[var(--shell-card-meta)] tabular-nums">{formatDuration(elapsed)}</span>}
        </span>
        <span className="flex min-w-0 items-center gap-2 pl-8 text-body">
          {running ? <TypingDots className="text-[var(--reading-foreground)]" /> : failed && <Dot state="danger" />}
          <span className={cn('min-w-0 flex-1 truncate', running ? 'text-[var(--reading-foreground)]' : 'text-[var(--shell-card-meta)]')}>
            {failed && <span className="text-[var(--state-danger-text)]">{t('conversation.agent.failed')}{said && ' · '}</span>}
            {!failed && asks && <span className="text-[var(--reading-foreground)]">{t('conversation.agent.asks')}{said && ' · '}</span>}
            {said}
          </span>
          <span className="flex shrink-0 items-center gap-1 text-small text-[var(--shell-card-meta)] transition-colors duration-120 group-hover/agent:text-[var(--strong-foreground)]">
            {actions > 0 && <span className="font-mono tabular-nums @max-[400px]:hidden">{t('conversation.agent.actions', { count: actions })} ·</span>}
            {t('conversation.openThread')}
            <ChevronRight className="size-3.5" />
          </span>
        </span>
      </button>
      {running && item.taskId && (
        <button type="button" onClick={() => void window.atelier.chat.stopTask(ctx.chatKey, item.taskId ?? '')} className="ml-1 shrink-0 self-center rounded-control px-2 py-1 text-small text-muted-foreground transition-colors duration-120 hover:bg-shell-hover hover:text-[var(--strong-foreground)]">
          {t('conversation.agent.stop')}
        </button>
      )}
    </div>
  )
}

/**
 * A subagent's thread (GLOSSARY.md, « Fil »), in the right panel as a Discord thread: its head — its face, its role,
 * its task, « Envoyé par Jarvis à 14:09 · 54 s » —, then its work as messages: my brief, its words, its calls folded,
 * its report; growing while it works. Read from its own transcript; the main conversation stays on the left.
 */
export function AgentThread({
  chatKey,
  project,
  cwd,
  callId,
  known: given = { type: '', task: '', at: '' },
  onClose,
  back = '',
}: {
  chatKey: string
  project: string
  cwd: string
  callId: string
  /** what its line knew: its type, its task, when it was sent — for an agent sent by another one */
  known?: { type: string; task: string; at: string }
  onClose: () => void
  /** where `onClose` goes back to, when it does (a ticket's tab): « ← » before its face instead of × at the right */
  back?: string
}): React.JSX.Element {
  const { s } = useChat(chatKey, project)
  const item = s.agents.get(callId)
  const tick = useNow(!!item && (item.call.status === 'running' || item.working === true))
  const state = item ? agentState(item, tick) : { running: false, failed: false, asks: false, elapsed: 0 }
  const log = useAgentLog(chatKey, project, callId, state.running, true)
  const openInside = (url: string): void => desktopSurface.current?.openUrl(url, project)
  const links = useLinks(openInside)
  const refs = useRefs(project)
  const ctx: Ctx = { cwd, links, chatKey, project, openInside, refs }
  const role = roleOf(item?.call.input.subagent_type ?? given.type)
  const author: Author = { kind: 'agent', role }
  const str = (v: unknown): string => (typeof v === 'string' ? v : '')
  // Its report, at the end, when its own words didn't already end on it.
  const report = item && !state.running && !/^Async agent launched/i.test(item.call.result) ? item.call.result.trim() : ''
  const items: ChatItem[] = [...(log?.items ?? [])]
  const lastSaid = items.findLast((x) => x.kind === 'ai')
  if (report && (lastSaid?.kind !== 'ai' || lastSaid.text.trim() !== report)) items.push({ kind: 'ai', id: 'report', text: report, ...(item?.endedAt ? { at: new Date(item.endedAt).toISOString() } : {}) })
  const thread: ChatState | null = log || report ? { ...(log ?? chatOf([])), items, busy: state.running, streaming: '' } : null
  const known = useRef<Set<string> | null>(null)
  if (known.current === null && thread) known.current = new Set(items.map((x) => x.id))
  // Stuck to its end while it grows, unless you scroll up.
  const scroller = useRef<HTMLDivElement>(null)
  const stuck = useRef(true)
  useLayoutEffect(() => {
    if (scroller.current && stuck.current) scroller.current.scrollTop = scroller.current.scrollHeight
  })
  const sent = item?.at || given.at
  const sentAt = sent ? HOUR.format(new Date(sent)) : ''
  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex shrink-0 flex-col gap-1.5 border-b border-shell-hairline py-3 pr-2 pl-4">
        <div className="flex min-w-0 items-center gap-2.5">
          {back && (
            <button type="button" onClick={onClose} title={back} aria-label={back} className="-ml-2 grid size-8 shrink-0 place-items-center rounded-control text-muted-foreground transition-colors duration-120 hover:bg-shell-hover hover:text-[var(--strong-foreground)]">
              <ArrowLeft className="size-4" />
            </button>
          )}
          <AuthorAvatar author={author} size={32} />
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="flex min-w-0 items-baseline gap-2">
              <span className="truncate text-row font-semibold" style={{ color: authorColor(author) }}>
                {roleName(role)}
              </span>
              <span className="shrink-0 font-mono text-small text-muted-foreground">{str(item?.call.input.subagent_type) || given.type}</span>
            </span>
            <span className="truncate text-body text-[var(--reading-foreground)]">{str(item?.call.input.description) || given.task}</span>
          </div>
          {!back && (
            <button type="button" onClick={onClose} title={t('conversation.agent.close')} aria-label={t('conversation.agent.close')} className="grid size-8 shrink-0 place-items-center self-start rounded-control text-muted-foreground transition-colors duration-120 hover:bg-shell-hover hover:text-[var(--strong-foreground)]">
              <X className="size-4" />
            </button>
          )}
        </div>
        <span className={cn('flex items-center gap-1.5 text-small text-muted-foreground', back ? 'pl-[76px]' : 'pl-[42px]')}>
          {state.failed && <Dot state="danger" />}
          {sentAt && t('conversation.agent.sentBy', { time: sentAt })}
          {state.elapsed >= 1000 && <span className="font-mono tabular-nums">· {formatDuration(state.elapsed)}</span>}
        </span>
      </header>
      <div
        ref={scroller}
        onScroll={(e) => {
          const z = e.currentTarget
          stuck.current = z.scrollHeight - z.scrollTop - z.clientHeight < 32
        }}
        className="relative min-h-0 flex-1 overflow-y-auto"
      >
        <div className={COLUMN}>
          {thread ? (
            <Stream s={thread} known={known.current ?? new Set()} ctx={ctx} voice={author} />
          ) : (
            <p className={cn(INDENT, 'text-body text-muted-foreground')}>{t(state.running ? 'conversation.agent.starting' : 'conversation.agent.noWork')}</p>
          )}
        </div>
      </div>
      <div className="flex h-7 shrink-0 items-center gap-1.5 px-4 text-small text-[var(--reading-foreground)]" role="status">
        {state.running && (
          <>
            <TypingDots />
            <span className="truncate">{capitalize(t('conversation.typing.one', { names: roleThe(role) }))}…</span>
          </>
        )}
      </div>
    </div>
  )
}

const capitalize = (x: string): string => x.charAt(0).toUpperCase() + x.slice(1)

/**
 * Who works right now, just above the box as Discord's « … écrit » (GLOSSARY.md): « Le Chercheur et le Relecteur
 * travaillent… » after their dots while subagents do, « Jarvis écrit… » after my face breathing while I do alone; an empty
 * strip otherwise, so the box never moves.
 */
function TypingLine({ s, hidden = false }: { s: ChatState; hidden?: boolean }): React.JSX.Element {
  const roles = [...new Set([...s.agents.values()].filter((a) => a.call.status === 'running' || a.working === true).map((a) => roleOf(a.call.input.subagent_type)))]
  const names = roles.map(roleThe)
  const joined = names.length > 1 ? `${names.slice(0, -1).join(', ')}${t('conversation.typing.and')}${names.at(-1)}` : (names[0] ?? '')
  const text = hidden ? '' : names.length > 0 ? capitalize(t(names.length > 1 ? 'conversation.typing.many' : 'conversation.typing.one', { names: joined })) : s.busy ? t('conversation.typing.jarvis') : ''
  return (
    <div className="flex h-6 shrink-0 items-center gap-1.5 px-5 text-small text-[var(--reading-foreground)]" role="status">
      {text && (
        <>
          {names.length > 0 ? <TypingDots /> : <JarvisMark size={18} working />}
          <span className="min-w-0 truncate">
            <span className="font-semibold">{text}</span>…
          </span>
        </>
      )}
    </div>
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
 * A run closes: the files I changed in it, as a result card (GLOSSARY.md, « Carte de résultat ») — their count and
 * their lines, how long I worked, « d'après git » when the main process counted them at the turn's end, else read
 * from my edits. A run that changed nothing says only how long I worked, in one quiet line.
 */
function RunEnd({ durationMs, files, source = 'edits', fresh = false }: { durationMs: number; files: ChangedLines[]; source?: 'git' | 'edits'; /** just closed: the card slides open */ fresh?: boolean }): React.JSX.Element {
  const [all, setAll] = useState(false)
  // A turn that merged a branch changes hundreds of files (Theo, 2026-10-26, 449 rows on screen: « sans limite max ») —
  // its card shows the total and the ones that changed most; the rest opens on demand, in a list that scrolls inside.
  const many = files.length > FILES_SHOWN
  const shown = many && !all ? [...files].sort((a, b) => b.plus + b.minus - (a.plus + a.minus)).slice(0, FILES_SHOWN) : files
  const plus = files.reduce((n, f) => n + f.plus, 0)
  const minus = files.reduce((n, f) => n + f.minus, 0)
  const worked = t('chatView.worked', { duration: formatDuration(durationMs) })
  // Files outside the conversation's folder (a mission's worktree) read from their common folder, not from the disk's root.
  const common = files.length > 1 && files.every((f) => f.file.startsWith('/')) ? commonFolder(files.map((f) => f.file)) : ''
  if (files.length === 0) return <p className={cn('py-0.5 text-small text-muted-foreground', fresh && 'bureau-fondu')}>{worked}</p>
  return (
    <div className={cn('my-1', fresh && 'bureau-deplie')}>
      <Embed
        color="var(--reading-foreground)"
        icon={Code}
        title={
          <>
            {t('chatView.filesChanged', { count: files.length })}{' '}
            <span className="font-mono text-small font-normal tabular-nums">
              <span className="text-diff-add-text">+{plus}</span> <span className="text-diff-remove-text">−{minus}</span>
            </span>
          </>
        }
        meta={`${worked}${source === 'git' ? ` · ${t('chatView.fromGit')}` : ''}`}
        className="min-w-[320px]"
      >
        <div className={cn('mt-1 flex flex-col font-mono text-small', all && 'max-h-[336px] overflow-y-auto')}>
          {shown.map((f) => {
            const Icon = fileKindIcon(f.file)
            return (
              <span key={f.path} className="flex h-7 min-w-0 shrink-0 items-center gap-2.5">
                <Icon className="size-4 shrink-0 text-[var(--shell-card-meta)]" aria-hidden />
                <span className="min-w-0 truncate text-[var(--reading-foreground)]" title={f.path}>{f.file.slice(common.length)}</span>
                <span className="ml-auto shrink-0 pl-3 tabular-nums">
                  <span className="text-diff-add-text">+{f.plus}</span> <span className="text-diff-remove-text">−{f.minus}</span>
                </span>
              </span>
            )
          })}
        </div>
        {many && (
          <button type="button" onClick={() => setAll((x) => !x)} className="flex h-7 items-center gap-2 text-left text-small text-[var(--shell-card-meta)] transition-colors duration-120 hover:text-[var(--strong-foreground)]">
            <Chevron className={cn(all && 'rotate-90')} />
            {all ? t('chatView.fewerFiles') : t('chatView.moreFiles', { count: files.length - FILES_SHOWN })}
          </button>
        )}
      </Embed>
    </div>
  )
}

/** The folder some paths share, with its last slash: « /a/b/ » for « /a/b/c.js » and « /a/b/d/e.js ». */
function commonFolder(paths: string[]): string {
  let folder = paths[0].slice(0, paths[0].lastIndexOf('/') + 1)
  for (const p of paths) while (!p.startsWith(folder)) folder = folder.slice(0, folder.lastIndexOf('/', folder.length - 2) + 1)
  return folder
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
    <div className={cn('flex h-8 w-full shrink-0 flex-row items-center gap-2 px-4 font-mono text-small text-[var(--bureau-ink-muted)]', className)} role="status">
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
 * The box, as Discord's (GLOSSARY.md, « Message »): one rounded bar at the bottom — the « + » that joins a file at
 * its left, what you write, « Envoyer un message dans #salon », then the Wizz, the context and the model, the send —;
 * a quote waiting above it, joined to it, until it goes with your next message.
 */
function Composer({
  draftKey,
  busy,
  onSend,
  onStop,
  asking = false,
  extra,
  tools,
  salon = '',
  quote = '',
  onQuote,
}: {
  /** the salon's name, in the placeholder */
  salon?: string
  /** a passage quoted, sent at the head of the next message */
  quote?: string
  onQuote?: (text: string) => void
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
  // A quote chosen: the box takes the focus, to write what goes with it.
  useEffect(() => {
    if (quote) box.current?.focus()
  }, [quote])
  const go = (): void => {
    if (!ready) return
    const joined = files.length > 0 ? `\n\n${t('chatView.filesJoined')}\n${files.map((f) => `- ${f.path}`).join('\n')}` : ''
    const quoted = quote ? `${quote.split('\n').map((l) => `> ${l}`).join('\n')}\n\n` : ''
    onSend(`${quoted}${text.trim()}${joined}`.trim(), images)
    setText('')
    setImages([])
    setFiles([])
    onQuote?.('')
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
    <div className="flex shrink-0 flex-col gap-1 px-4 pb-4">
      {enlarged && <Lightbox url={enlarged} onClose={() => setEnlarged(null)} />}
      {offer && (
        <div className="anim-apparait flex items-center gap-2 rounded-control border border-state-attention/50 bg-[var(--state-attention-bg)] px-2 py-1.5 text-small">
          <button type="button" onClick={() => setEnlarged(offer.url)} title={t('chatView.enlarge')} className="shrink-0 cursor-zoom-in">
            <img src={offer.url} alt="" className="h-9 w-14 rounded-sm border border-[var(--bureau-filet-fort)] object-cover" />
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
        className="flex min-w-0 flex-col"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault()
          addFiles(e.dataTransfer.files)
        }}
      >
        {/* The quote waiting, joined to the top of the bar as Discord's « Réponse à … ». */}
        {quote && (
          <div className="flex min-w-0 items-start gap-2.5 rounded-t-control bg-shell-side py-2 pr-2 pl-2.5">
            <span className="flex h-6 shrink-0 items-center gap-1 rounded-full bg-shell-raised px-2 text-small font-medium text-[var(--reading-foreground)]">
              <Quotes className="size-3.5" />
              {t('conversation.quote')}
            </span>
            <span className="line-clamp-2 min-w-0 flex-1 pt-0.5 text-body whitespace-pre-wrap text-muted-foreground">{quote}</span>
            <button type="button" onClick={() => onQuote?.('')} title={t('conversation.removeQuote')} aria-label={t('conversation.removeQuote')} className="grid size-6 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors duration-120 hover:bg-shell-hover hover:text-[var(--strong-foreground)]">
              <X className="size-3.5" />
            </button>
          </div>
        )}
        <div className={cn('flex min-w-0 flex-col bg-shell-raised', quote ? 'rounded-b-control' : 'rounded-control')}>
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
          <div className="flex min-w-0 items-end gap-1 px-2 py-1.5">
            {/* The « + » at the left, as Discord's: join a file. */}
            <button type="button" title={t('conversation.attach')} aria-label={t('conversation.attach')} onClick={() => picker.current?.click()} className="group/plus grid size-8 shrink-0 place-items-center">
              <span className="grid size-6 place-items-center rounded-full bg-muted-foreground text-shell-raised transition-colors duration-120 group-hover/plus:bg-[var(--strong-foreground)]">
                <Plus className="size-4" />
              </span>
            </button>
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
              placeholder={asking ? t('chatView.placeholderAsk') : salon ? t('conversation.placeholder', { salon: salon.length > 48 ? `${salon.slice(0, 48).trimEnd()}…` : salon }) : t('chatView.placeholder')}
              className="block max-h-[240px] min-h-8 flex-1 px-1 py-[5px] text-reading text-[var(--strong-foreground)] placeholder:truncate placeholder:text-muted-foreground"
            />
            {extra}
            {tools}
            {busy && !ready ? (
              <button
                type="button"
                title={`${t('chatView.stop')} (Esc)`}
                aria-label={t('chatView.stop')}
                onClick={onStop}
                className="grid size-8 shrink-0 place-items-center rounded-control text-[var(--strong-foreground)] transition-colors duration-120 hover:bg-shell-hover"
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
                  'grid size-8 shrink-0 place-items-center rounded-control transition-colors duration-120 disabled:pointer-events-none',
                  ready ? 'bg-[image:var(--bureau-bouton-principal)] text-[var(--bureau-bouton-principal-texte)] hover:brightness-90' : 'text-muted-foreground opacity-50',
                )}
              >
                <ArrowUp className="size-4" />
              </button>
            )}
          </div>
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
export function ConversationHeader({ project, name, facts = [] }: { project: string; name: string; facts?: Fact[] }): React.JSX.Element {
  const any = facts.some((f) => (typeof f === 'string' ? f !== '' : !!f && f.text !== ''))
  return (
    <IdentityBand
      project={project}
      name={name}
      crumb={<span className="font-sans text-body">{t('bureau.discussion')}</span>}
      // 48 px, the height of the shell's heads beside it (GLOSSARY.md, « L'écran »).
      className="h-12 justify-center py-0"
      inline={
        any && (
          <>
            <span aria-hidden className="shrink-0 font-mono text-small text-[var(--bureau-ink-faint)]">·</span>
            <Facts items={facts} className="min-w-0" />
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
  header,
  footer,
  onReply,
  hover = false,
  unseen = false,
  atTop = false,
  marks = [],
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
  /** what happened beside the words (FeedMark) */
  marks?: FeedMark[]
}): React.JSX.Element {
  const links = useLinks(() => undefined)
  const ctx: Ctx = { cwd, links, chatKey: '', project: '' }
  const scroller = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (scroller.current && !atTop) scroller.current.scrollTop = scroller.current.scrollHeight
  }, [atTop])
  return (
    <div data-thread className="relative flex h-full min-h-0 flex-col">
      {header}
      <div ref={scroller} className="relative min-h-0 flex-1 overflow-y-auto">
        <div className={COLUMN} data-hover={hover ? '' : undefined}>
          <Stream s={s} known={new Set(s.items.map((i) => i.id))} ctx={ctx} marks={marks} />
          {ask && (
            <div className={INDENT}>
              <QuestionCard key={ask.qid} ask={ask} folderId="" onReply={onReply} answered={answered} from="Basta" window={false} />
            </div>
          )}
        </div>
      </div>
      {unseen && <BackToPresent fresh onClick={() => scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: 'smooth' })} />}
      <TypingLine s={s} hidden={!!ask} />
      <Composer draftKey="apercu:" busy={s.busy} onSend={() => undefined} onStop={() => undefined} asking={ask !== null} extra={<Wizz chatKey="" />} tools={footer} />
    </div>
  )
}
