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

/** What sits under a message's head: past the 72 px of the avatar's gutter, as Discord's. */
export const INDENT = 'pr-4 pl-14'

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

/** What the stream draws, in order: an item, a burst of tool calls, the end of a run, the thought and the words being written. */
export type Block =
  | { kind: 'item'; id: string; item: ChatItem }
  | { kind: 'burst'; id: string; calls: ToolCall[] }
  /** `source`: where the files' counts come from — git at the turn's end when the main process counted it, else my own edits */
  | { kind: 'run'; id: string; durationMs: number; files: ChangedLines[]; source: 'git' | 'edits'; /** with git's count: the HEAD the turn began on */ head: string }
  | { kind: 'writing'; id: string; text: string }
  /** the thought under way, seen live (shared/chat.ts, `thinkingLive`) */
  | { kind: 'thought'; id: string; text: string }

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

/**
 * The stream's blocks: tool calls in a row (across my messages) make one burst; a run — from one of your messages to
 * the next, or to the end once I'm done — closes with what I changed and how long I worked. Only when I did
 * something: a plain answer needs none. The files by git's count when the turn has it (`s.turns`, by your message's
 * uuid), else by my edits.
 */
export function blocksOf(s: ChatState, cwd: string): Block[] {
  const out: Block[] = []
  let run: { at: number; lastAt: number; tools: number; files: Map<string, ChangedLines>; uuid: string } | null = null
  const close = (id: string): void => {
    if (run && run.tools > 0 && run.lastAt > run.at) {
      const git = run.uuid ? s.turns.get(run.uuid) : undefined
      const files = git
        ? git.files.map((f) => ({ path: cwd ? `${cwd}/${f.path}` : f.path, file: f.path, plus: f.additions, minus: f.deletions }))
        : [...run.files.values()]
      out.push({ kind: 'run', id, durationMs: run.lastAt - run.at, files, source: git ? 'git' : 'edits', head: git?.head ?? '' })
    }
    run = null
  }
  for (const item of s.items) {
    if (item.kind === 'agentDone') continue
    // Words read mid-turn (`joined`) began no run: the one under way goes on through them.
    if (item.kind === 'you' && !item.joined) {
      close(`fin-${item.id}`)
      if (item.at) run = { at: Date.parse(item.at), lastAt: 0, tools: 0, files: new Map(), uuid: item.uuid ?? '' }
    }
    if (item.kind === 'ai' && item.at && run) run.lastAt = Date.parse(item.at)
    if (item.kind === 'tools') {
      if (run) {
        run.tools += item.calls.length
        for (const c of item.calls) {
          const diff = diffOf(c)
          if (!diff) continue
          const { lines, plus, minus } = diff
          const path = String(c.input.file_path ?? '')
          const file = targetOf(c, cwd)
          const had = run.files.get(path) ?? { path, file, plus: 0, minus: 0 }
          run.files.set(path, { ...had, plus: had.plus + plus, minus: had.minus + minus, edits: [...(had.edits ?? []), lines] })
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
export const isWork = (b: Block): boolean => b.kind === 'burst' || b.kind === 'run' || b.kind === 'thought' || (b.kind === 'item' && WORK.includes(b.item.kind))

