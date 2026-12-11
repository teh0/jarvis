// The thread's model: its context, its blocks and their groups by author and day, the read mark, the links it knows.
import { createContext, useMemo, useRef } from 'react'
import type { Components } from 'react-markdown'
import type { ChatItem, ChatState, ToolCall } from '../../../../shared/chat'
import type { MissionView } from '../../../../shared/entities'
import { t } from '../../../../shared/i18n'
import type { Refs } from '@/components/conversation/refs'
import { PrHover, TicketHover } from '@/components/mission/peek'
import { CommandLink } from '@/components/conversation/commandMenu'
import { PR_URL } from '@/components/content/webLink'
import type { Author } from '@/components/conversation/members'
import { targetOf, editDiff, countLines } from '@/components/conversation/tools'
import { callsOf, type WorkItem } from '@/components/conversation/turnModel'
import type { Live } from '@/components/conversation/liveModel'
import { openNamedTicket } from '@/lib/navigation'

/** The last message you saw in each conversation, by its time (ISO), kept in this window's storage. */
const SEEN = 'jarvis.seen'
export function readSeen(key: string): string {
  try {
    return (JSON.parse(localStorage.getItem(SEEN) ?? '{}') as Record<string, string>)[key] ?? ''
  } catch {
    return ''
  }
}
export function writeSeen(key: string, at: string): void {
  try {
    const all = JSON.parse(localStorage.getItem(SEEN) ?? '{}') as Record<string, string>
    if ((all[key] ?? '') >= at) return
    all[key] = at
    localStorage.setItem(SEEN, JSON.stringify(all))
  } catch {
    /* private window: no 'New' line next time */
  }
}

/** A message's text handed to the box as a quote: 'Reply' on a message, 'Quote' on a passage. */
export const QuoteTo = createContext<((text: string) => void) | null>(null)

/** The thread's column: the whole width, as Discord's, and a short one sits at the bottom; each line keeps its own gutter (`INDENT`). */
export const COLUMN = 'flex min-h-full w-full flex-col justify-end pt-4 pb-6'

/**
 * Something that happened beside the words, drawn by the host and set in the stream at its time, between two groups:
 * a mission's ticket written, moved to a step, waiting on you, shipped.
 */
export type FeedMark = { id: string; at: string; node: React.ReactNode }

/** What sits under a message's head: past the avatar's gutter, as Discord's (pl-14 pr-4); a centred column in the classic layout (stream.css). */
export const INDENT = 'line-indent'

/**
 * The team view's gutter: its faces are 40 px, as Discord's, against the thread's 28 — at 16 px from the edge, the text
 * at 72. With the thread's `INDENT` the face sat flush against the window's edge (Theo, 2026-11-09: « il n'y a plus le
 * padding »).
 */
export const TEAM_INDENT = 'pr-4 pl-18'

export type Ctx = {
  cwd: string
  links: Components
  chatKey: string
  project: string
  /** a web link: in Jarvis's browser */
  openInside?: (url: string) => void
  /** the tickets and PRs of the board it names, made links (conversation/refs.ts) */
  refs?: Refs
}

/**
 * The mission a conversation is the brain of: its tickets' cards say where each stands. A context of its own, not the
 * `Ctx`: the mission is read again every few seconds, and only those cards draw again, never every line.
 */
export const MissionOf = createContext<MissionView | null>(null)

/** Inside a subagent's own work (opened under its line): its words are its, set smaller and greyer than mine. */
export const AgentVoice = createContext(false)

/**
 * The links of what Jarvis writes: a ticket opens in Jarvis, a web page in its browser (⌘: outside). The
 * same component across renders: a new one each time would remount the link and replay its words'
 * animation forever — the words of a link stayed invisible (2026-10-17).
 */
export function useLinks(onOpenInside: (url: string) => void): Components {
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
            if (href.startsWith('jarvis://ticket/')) openNamedTicket(href.slice(16))
          }}
          title={href?.startsWith('jarvis://') || PR_URL.test(href ?? '') ? undefined : href}
        >
          {children}
        </a>
      )
      if (href?.startsWith('jarvis://command/')) return <CommandLink name={href.slice(17)} />
      // A ticket or a PR: what it is, on hover (mission/peek.tsx).
      if (href?.startsWith('jarvis://ticket/')) return <TicketHover id={href.slice(16)}>{link}</TicketHover>
      if (href && PR_URL.test(href)) return <PrHover url={href}>{link}</PrHover>
      return link
    },
  }), [])
}

// ── The stream ─────────────────────────────────────────────────────────────

/** What the stream draws, in order: an item, a turn's work folded in one line, the end of a run, the words being written. */
export type Block =
  | { kind: 'item'; id: string; item: ChatItem }
  /**
   * A run of work — thoughts and calls — between two of my messages, set where it came (Theo, 2026-12-09: « on s'y perd
   * dans l'ordre des actions »): each message is followed by what it did, in time. `live`: the run going on now, the
   * last of my turn; `files`: how many files the turn changed.
   */
  | { kind: 'work'; id: string; items: WorkItem[]; durationMs: number; files: number; live: boolean; /** when the turn began (ms), 0 unknown: its time while I work */ since: number }
  /** `source`: where the files' counts come from — git at the turn's end when the main process counted it, else my own edits */
  | { kind: 'run'; id: string; durationMs: number; files: ChangedLines[]; source: 'git' | 'edits'; /** with git's count: the HEAD the turn began on */ head: string }
  | { kind: 'writing'; id: string; text: string }
  /** the live line at the end of my message (live.tsx): what the thread doesn't already show of the work going on */
  | { kind: 'live'; id: string; live: Live }

export type ChangedLines = { path: string; file: string; plus: number; minus: number; /** by my edits: each one's lines, when git can't tell */ edits?: { sign: ' ' | '-' | '+'; text: string }[][] }

/**
 * An edit's lines and their count, worked out once per call: what a call was asked never changes, and the stream reads
 * every edit of the conversation on each frame while I write (a long one's writes, thousands of lines).
 */
const diffs = new WeakMap<ToolCall, { lines: NonNullable<ReturnType<typeof editDiff>>; plus: number; minus: number } | null>()
function diffOf(c: ToolCall): { lines: NonNullable<ReturnType<typeof editDiff>>; plus: number; minus: number } | null {
  let d = diffs.get(c)
  if (d === undefined) {
    const lines = editDiff(c)
    d = lines ? { lines, ...countLines(lines) } : null
    diffs.set(c, d)
  }
  return d
}

const isWorkItem = (x: ChatItem): x is WorkItem => x.kind === 'thinking' || x.kind === 'tools'

/**
 * The stream's blocks, turn by turn — from one of your messages to the next (Theo, 2026-12-04: « ça devient très verbeux
 * visuellement »): my words in full, every thought and call of the turn in one `work` block set where the last of them
 * came, then the files it changed in a card once it's over. A task list redrawn in the turn shows its last state only.
 */
export function blocksOf(s: ChatState, cwd: string): Block[] {
  const items = s.items.filter((x) => x.kind !== 'agentDone')
  const out: Block[] = []
  let start = 0
  while (start < items.length) {
    let end = start + 1
    while (end < items.length && !beginsTurn(s, items[end - 1], items[end])) end++
    const next = items[end]
    out.push(...turnBlocks(s, cwd, items.slice(start, end), next ? `fin-${next.id}` : 'fin', !next && s.busy))
    start = end
  }
  return out
}

/**
 * Where a turn begins: your words — not those read mid-turn (`joined`), the one under way goes on through them —, a word
 * Jarvis wrote to the session, or where I woke on my own (`s.wakes`, what ran in the background came back).
 */
function beginsTurn(s: ChatState, before: ChatItem, x: ChatItem): boolean {
  if (x.kind === 'you') return !x.joined
  return s.wakes.has(before.id) || (x.kind === 'note' && x.text.startsWith('jarvis:'))
}

/** One turn's blocks: your words, mine around the work, the work folded, the files changed. */
function turnBlocks(s: ChatState, cwd: string, turn: ChatItem[], finId: string, live: boolean): Block[] {
  const out: Block[] = []
  const you = turn[0]?.kind === 'you' ? turn[0] : null
  const body = you ? turn.slice(1) : turn
  if (you) out.push({ kind: 'item', id: you.id, item: you })
  const work = body.filter(isWorkItem)
  const lastTodos = body.findLast((x) => x.kind === 'todos')
  // How long: from your words — or, woken on my own, my first ones — to my last ones.
  const first = you ?? body.find((x) => 'at' in x && x.at)
  const began = first && 'at' in first && first.at ? Date.parse(first.at) : NaN
  const ended = body.reduce((n, x) => (x.kind === 'ai' && x.at ? Math.max(n, Date.parse(x.at)) : n), 0)
  const durationMs = ended > began ? ended - began : 0
  const files = changedFiles(s, cwd, you, work)
  const since = Number.isNaN(began) ? 0 : began
  // Each run of work between two of my messages, where it came: a todo list redrawn before its last state doesn't cut it.
  let run: WorkItem[] = []
  const close = (k: number): void => {
    if (run.length === 0) return
    const rest = body.slice(k)
    out.push({ kind: 'work', id: run[0].id, items: run, durationMs, files: files.lines.length, live: live && rest.every((x) => isWorkItem(x) || (x.kind === 'todos' && x !== lastTodos)), since })
    run = []
  }
  body.forEach((x, k) => {
    if (isWorkItem(x)) return void run.push(x)
    if (x.kind === 'todos' && x !== lastTodos) return
    close(k)
    out.push({ kind: 'item', id: x.id, item: x })
  })
  close(body.length)
  if (!live && files.lines.length > 0) out.push({ kind: 'run', id: finId, durationMs, files: files.lines, source: files.source, head: files.head })
  return out
}

/** What a turn changed: by git's count at its end when the main process has it (`s.turns`, by your message's uuid), else by my edits. */
function changedFiles(s: ChatState, cwd: string, you: Extract<ChatItem, { kind: 'you' }> | null, work: WorkItem[]): { lines: ChangedLines[]; source: 'git' | 'edits'; head: string } {
  const git = you?.uuid ? s.turns.get(you.uuid) : undefined
  if (git) return { lines: git.files.map((f) => ({ path: cwd ? `${cwd}/${f.path}` : f.path, file: f.path, plus: f.additions, minus: f.deletions })), source: 'git', head: git.head }
  const files = new Map<string, ChangedLines>()
  for (const c of callsOf(work)) {
    const diff = diffOf(c)
    if (!diff) continue
    const path = String(c.input.file_path ?? '')
    const had = files.get(path) ?? { path, file: targetOf(c, cwd), plus: 0, minus: 0 }
    files.set(path, { ...had, plus: had.plus + diff.plus, minus: had.minus + diff.minus, edits: [...(had.edits ?? []), diff.lines] })
  }
  return { lines: [...files.values()], source: 'edits', head: '' }
}

/** A run of lines by one author: one head (its face, its name, its time), the lines under it. */
type Group = { id: string; author: Author; at: string; blocks: Block[]; unread: boolean; lastAt: string }

/** When a block was said, when the records say it. */
export const atOf = (b: Block): string => (b.kind === 'item' && 'at' in b.item ? (b.item.at ?? '') : '')

/** Two lines of the same author further apart than this start a new head, as on Discord. */
const GROUP_GAP = 7 * 60_000

const sameAuthor = (a: Author, b: Author): boolean => a.kind === b.kind && (a.kind !== 'agent' || (b.kind === 'agent' && a.role === b.role))
export const dayOf = (iso: string): string => (iso ? new Date(iso).toDateString() : '')

/**
 * The blocks in groups: a new head when the author changes, the day changes, seven minutes passed, or where you
 * stopped reading. `voice`: in a subagent's thread, its words are its and what began it (the brief) is mine.
 */
export function groupsOf(blocks: Block[], voice: Author | null, unread: string): Group[] {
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

// Made once: a formatter is slow to build, and the thread draws many times a second while I write.
export const HOUR = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' })
export const DATE = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
const SHORT = new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' })
export const FULL = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'full', timeStyle: 'short' })

/** A head's time, as Discord says it: 'Today at 14:09', 'Yesterday at 09:12', else '23/10/2026 22:11'. */
export function headTime(iso: string): string {
  const d = new Date(iso)
  const hour = HOUR.format(d)
  const today = new Date()
  const yesterday = new Date(today.getTime() - 86_400_000)
  if (d.toDateString() === today.toDateString()) return t('conversation.today', { time: hour })
  if (d.toDateString() === yesterday.toDateString()) return t('conversation.yesterday', { time: hour })
  return `${SHORT.format(d)} ${hour}`
}

/** A line of work, not words: no hover of its own, its rows have theirs. */
const WORK: ChatItem['kind'][] = ['thinking', 'tools', 'todos', 'memory', 'noted', 'note']
export const isWork = (b: Block): boolean => b.kind === 'work' || b.kind === 'run' || b.kind === 'live' || (b.kind === 'item' && WORK.includes(b.item.kind))

