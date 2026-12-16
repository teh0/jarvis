import { t, type MessageKey } from './i18n/index.js'
import { keptAnswersIn, keptCardOf } from './keptAsk.js'
import { answersOf, type ElicitAnswer } from './elicitation.js'

/**
 * A Jarvis conversation as the chat shows it (decision 024): what you said, what Jarvis said,
 * what it did — tool calls gathered in one line, a subagent as its own card, its questions, its
 * task list. One reducer for both sources: the Claude Code transcript read back from the disk,
 * and the messages the Agent SDK streams live. They are the same records.
 *
 * Anything not recognized is ignored: an incomplete view beats an empty one.
 */

type Json = Record<string, unknown>

/** A record: a transcript line, an Agent SDK message, or Jarvis's own (`type: 'jarvis'`). */
export type ChatRecord = Json

export type ToolCall = {
  id: string
  name: string
  input: Json
  status: 'running' | 'done' | 'error'
  /** what the tool answered, as text */
  result: string
  /** a kept question's (`ask` with `wait: false`): the person's answer, come back later as a message (shared/keptAsk.ts) */
  answer?: string
}

/** Where a subagent stands while it works (the SDK's task_progress). */
export type AgentProgress = { tools: number; tokens: number; durationMs: number; lastTool: string; summary: string }

export type Todo = { content: string; status: 'pending' | 'in_progress' | 'completed'; activeForm?: string }

export type ChatItem =
  /** `images`: what you sent, as data URLs, shown in your message; `at`: when it was said (ISO) */
  /** `uuid`: the record's, by which a turn's facts (`turns`) find the message that began it */
  /** `joined`: sent while I worked and read between two of my actions: it joined my turn, it began none */
  | { kind: 'you'; id: string; text: string; images: string[]; joined?: boolean; at?: string; uuid?: string }
  | { kind: 'ai'; id: string; text: string; at?: string }
  /** `seconds`: how long it took, when the records say it (`thinkingSince`); none when they don't */
  | { kind: 'thinking'; id: string; text: string; seconds?: number }
  /** tool calls in a row, between two things said */
  | { kind: 'tools'; id: string; calls: ToolCall[] }
  /** a subagent: its call, what it did (live, when it runs in the foreground), and its progress */
  /** `working`: a subagent in the background, from its start to its end (the SDK's task_* events, live only) */
  /** `at`: when it was sent (ISO), `endedAt`: when it came back (ms), both from the records when they say it */
  /** `model`: the one it answers with (`claude-haiku-4-5-…`), when its own messages come through the conversation (live) */
  | { kind: 'agent'; id: string; call: ToolCall; items: ChatItem[]; progress: AgentProgress | null; working?: boolean; /** its task in the SDK, to stop it */ taskId?: string; startedAt?: number; at?: string; endedAt?: number; model?: string; /** ended with its session's process, before it could say its end */ cut?: boolean }
  /** a subagent came back, at the point in time it did: its name and the call to go back to */
  | { kind: 'agentDone'; id: string; callId: string; name: string; summary: string; failed: boolean }
  | { kind: 'question'; id: string; call: ToolCall; questions: { header: string; question: string; box?: string }[] }
  | { kind: 'todos'; id: string; todos: Todo[] }
  | { kind: 'note'; id: string; text: string; tone: 'info' | 'error' }
  /** a remark written to the project's memory: what it says, in one line */
  | { kind: 'memory'; id: string; text: string }
  /** a line noted in the project's « À faire » at the person's word (todo_add): what it says */
  | { kind: 'noted'; id: string; text: string }
  /**
   * an MCP server's request the person answered (shared/elicitation.ts), after the call that made it: `call` its id ('' when
   * unknown), what was asked and what was answered — the form's values when accepted, by their fields' labels
   */
  | { kind: 'elicited'; id: string; call: string; server: string; label: string; title: string; message: string; action: 'accept' | 'decline' | 'cancel'; answers: ElicitAnswer[] }

/** A command a conversation's `/` offers: a skill of its session, what it does, what it takes after it. */
export type ChatCommand = { name: string; description: string; hint: string }

export type ChatState = {
  items: ChatItem[]
  /** every call by id, to land its result */
  calls: Map<string, ToolCall>
  /** the subagents by the id of the call that launched them */
  agents: Map<string, Extract<ChatItem, { kind: 'agent' }>>
  /** the text Jarvis is writing right now, before its message lands */
  streaming: string
  /**
   * The thought Jarvis is having right now, as the stream brings it, before its record lands (Theo, 2026-12-04: « on voit
   * très peu sa réflexion ») — shown live in the thread, then folded into its line once its record lands or its words
   * begin. Main conversation only.
   */
  thinkingLive: string
  /** a turn is running */
  busy: boolean
  /**
   * What it left running in the background and will come back to — a command, a watcher (the CI of a pull request) —,
   * from the SDK's `background_tasks_changed` (Theo, 2026-12-04: « on ne se rend pas compte quand Jarvis attend le
   * résultat d'un process en fond »). Its subagents are not here: they have their own rows. `since`: when it began.
   */
  background: { id: string; description: string; since: number }[]
  /**
   * What you sent while I worked and I haven't read yet, in the order sent: shown above the box, not in the thread,
   * until I read it — then it takes its place in the thread, where I read it (`landWaiting`).
   */
  waiting: Extract<ChatItem, { kind: 'you' }>[]
  /** records already read, by uuid: a message never shows twice */
  seen: Set<string>
  /** Claude Code's task list (TaskCreate, TaskUpdate), shown as one card that updates */
  tasks: (Todo & { id: string })[]
  taskCard: Extract<ChatItem, { kind: 'todos' }> | null
  /** the last item id given (`nextId`) */
  seq: number
  /**
   * When the thinking under way began, in ms since the epoch (0: unknown). Claude Code writes a block when it ends, so a
   * thought lasts from the record before it — your words, a tool's answer, my own words — to its own record; live, the
   * stream says exactly when it began (`content_block_start`). Main conversation only: a subagent's lines interleave.
   */
  thinkingSince: number
  /**
   * What each turn changed as git counted it at its end (main/chat.ts, a `jarvis` record `turn`), by the uuid of the
   * message that began the turn: the run's card prefers these to my own edits' count.
   */
  turns: Map<string, TurnFiles>
  /**
   * Where I took up the work on my own, with no word of yours — what I left running in the background came back (a
   * task notification): by the id of the item after which I woke. My turn begins again there (Theo, 2026-12-04: one
   * folded line per turn, not one for the half hour a production rollout takes).
   */
  wakes: Set<string>
  /** the model the conversation's own messages last came from (`claude-opus-5-5`), '' before the first: its speaker's frame */
  model: string
  /**
   * Each item's and call's revision: a clock tick each time the reducer makes or changes it, and each time it changes
   * something it holds. Items are changed in place (their calls answered, a subagent's work growing): the chat reads this
   * to draw again only the lines that changed, never the hundreds above (Theo, 2026-11-09: « ça freeze de plus en
   * plus »). `revOf` reads it.
   */
  revs: WeakMap<object, number>
  /** what holds what, for a change to reach up: a call its item, a subagent's work (and each item in it) the subagent */
  owners: WeakMap<object, object>
  /** the last revision given */
  clock: number
  /** The conversation goes on from the person's phone, in the Claude app, under this name (main/away.ts); null on the Mac. */
  away: { name: string; url: string } | null
}

/** A file a turn changed, as git counts it: relative to the folder the conversation works in. */
export type TurnFiles = { files: { path: string; additions: number; deletions: number }[]; /** the HEAD it began on: a file's diff reads from it */ head: string }

export const newChat = (): ChatState => ({
  items: [],
  calls: new Map(),
  agents: new Map(),
  streaming: '',
  thinkingLive: '',
  busy: false,
  background: [],
  waiting: [],
  seen: new Set(),
  tasks: [],
  taskCard: null,
  seq: 0,
  thinkingSince: 0,
  turns: new Map(),
  wakes: new Set(),
  model: '',
  revs: new WeakMap(),
  owners: new WeakMap(),
  clock: 0,
  away: null,
})

/** An item's or a call's revision (`ChatState.revs`): the same while nothing in it changed. 0 for one the reducer didn't make. */
export const revOf = (s: Pick<ChatState, 'revs'>, o: object): number => s.revs.get(o) ?? 0

/** Something the reducer changed: it and what holds it, up to the conversation's item, take a new revision. */
function touch(s: ChatState, o: object): void {
  for (let x: object | undefined = o; x; x = s.owners.get(x)) s.revs.set(x, ++s.clock)
}

/** An item into the conversation or a subagent's work (`into`): held by that subagent, given its first revision. */
function put(s: ChatState, into: ChatItem[], item: ChatItem): void {
  into.push(item)
  const holder = s.owners.get(into)
  if (holder) s.owners.set(item, holder)
  touch(s, item)
}

/** A subagent's report, without the frame Claude Code puts around it. */
export function reportOf(result: string): string {
  // Claude Code's trailer: how to reach the agent again, and what it spent.
  const bare = result
    .replace(/<usage>[\s\S]*?<\/usage>/g, '')
    .replace(/\s*agentId: \S+ \(use SendMessage[^)]*\)\s*$/, '')
    .trimEnd()
  const m = /^\[Subagent hand-back\][\s\S]*?The report follows:\n/.exec(bare)
  if (!m) return bare
  return bare
    .slice(m[0].length)
    .split('\n')
    .map((l) => l.replace(/^ {2}/, ''))
    .join('\n')
    .trim()
}

/** Tools that only set Jarvis up: nothing to show. */
const QUIET = ['ToolSearch', 'TaskList', 'TaskGet']

/** Text Claude Code writes as the user without anyone typing it. */
export const NOT_SAID = /^\s*(<command-|<local-command|<task-notification>|<system-reminder>|<bash-|Caveat:|\[Request interrupted)/
/**
 * What Jarvis writes to a session on its own — its kickoff, a resume, the AI demo it's sent to play —
 * begins with this mark (Theo, 2026-10-17: the demo's message showed as his): the chat shows it as
 * Jarvis's, a quiet line, never as the person's. A message that carries the person's words too (a
 * request saved for later, joined to the kickoff) goes without it.
 */
export const FROM_JARVIS = '[Jarvis] '
export const fromJarvis = (text: string): string => (text ? `${FROM_JARVIS}${text}` : text)

/** The words Jarvis opened a session with before the mark (older transcripts): its, not the person's. */
export const KICKOFF = /Load the jarvis:\w+ skill|Lance le skill jarvis:\w+/

const AGENT_TOOLS = ['Agent', 'Task']
const isAsk = (name: string): boolean => name === 'AskUserQuestion' || /__ask$/.test(name)

/**
 * A skill the person called by its `/` (2026-12-10), as Claude Code keeps it in the transcript (`<command-name>/x</…>`,
 * its arguments in `<command-args>`): what they typed, `/x the arguments`. Anything else as it is.
 */
export function commandWritten(said: string): string {
  const name = /<command-name>\s*(\/[^<\s]+)\s*<\/command-name>/.exec(said)?.[1]
  if (!name) return said
  const args = /<command-args>([\s\S]*?)<\/command-args>/.exec(said)?.[1]?.trim() ?? ''
  return args ? `${name} ${args}` : name
}

const textOf = (content: unknown): string => {
  if (typeof content === 'string') return content
  if (!Array.isArray(content)) return ''
  return content
    .map((c) => (c && typeof c === 'object' && (c as Json).type === 'text' ? String((c as Json).text ?? '') : ''))
    .filter(Boolean)
    .join('\n')
}

/**
 * What a message says: its words and its images (data URLs). The line Claude Code adds to name an image it kept
 * (`[Image: source: …]`) is the thumbnail's, not words. Words cut by images placed in them (shared/inlineImages.ts:
 * each image right after its `[Image N]`) join again as they were written; other text blocks, a line apart.
 */
function wordsOf(content: unknown): { said: string; images: string[] } {
  const blocks = Array.isArray(content) ? (content as Json[]) : null
  const said = (blocks
    ? blocks.reduce((acc: { text: string; cut: boolean }, b) => (b.type === 'image' ? { ...acc, cut: true } : b.type === 'text' ? { text: acc.text ? `${acc.text}${acc.cut ? '' : '\n'}${String(b.text ?? '')}` : String(b.text ?? ''), cut: false } : acc), { text: '', cut: false }).text
    : textOf(content))
    .replace(/^\[Image(: source: [^\n]*| #\d+)\]\s*$/gm, '')
    .trim()
  const images = blocks
    ? blocks
        .filter((b) => b.type === 'image')
        .map((b) => (b.source ?? {}) as Json)
        .filter((x) => x.type === 'base64' && x.data)
        .map((x) => `data:${String(x.media_type ?? 'image/png')};base64,${String(x.data)}`)
    : []
  return { said, images }
}

/**
 * A message that waited above the box was read: it leaves the waiting ones and takes its place at the end of the
 * thread — after what I did before reading it. `joined`: read mid-turn, so it began no turn of its own.
 *
 * How I know it was read (tried on 2026-11-12, Claude Code 2.1.287, SDK 0.3.296): a message pushed while a turn runs
 * is queued by the session, which says so on the SDK's stream as a `command_lifecycle` record (`command_uuid`: the uuid
 * Jarvis gave it, `state: 'queued'`), then — when it takes it, right after the answer of the tool under way, or at the
 * next turn's start — the same record with `state: 'started'`; `completed` at the turn's end. (The record isn't in the
 * SDK's types yet.) The transcript keeps no `user` line for a message read mid-turn: an `attachment` of type
 * `queued_command`, at the point it was read, whose `source_uuid` is that uuid. Both are read here; the turn's end
 * (`idle`) lands whatever still waits, should neither come.
 */
function landWaiting(s: ChatState, uuid: string, joined: boolean): void {
  const item = uuid ? s.waiting.find((w) => w.uuid === uuid) : undefined
  if (!item) return
  s.waiting = s.waiting.filter((w) => w !== item)
  if (joined) item.joined = true
  put(s, s.items, item)
}

/** An item's id, counted per conversation: the same transcript read again gives the same ids, so a
 *  thread re-read every two seconds (a subagent's) keeps its rows instead of remounting them — they
 *  blinked, their words' animation replayed (Theo, 2026-10-19). */
const nextId = (s: ChatState): string => `i${++s.seq}`

/** Where an item goes: the conversation, or the subagent that wrote it. */
function target(s: ChatState, parent: unknown): ChatItem[] {
  if (typeof parent === 'string' && parent) return s.agents.get(parent)?.items ?? s.items
  return s.items
}

function addCall(s: ChatState, into: ChatItem[], block: Json, at?: string): void {
  const call: ToolCall = {
    id: String(block.id ?? nextId(s)),
    name: String(block.name ?? ''),
    input: (block.input as Json) ?? {},
    status: 'running',
    result: '',
  }
  s.calls.set(call.id, call)
  if (AGENT_TOOLS.includes(call.name)) {
    const item = { kind: 'agent' as const, id: call.id, call, items: [] as ChatItem[], progress: null, ...(at ? { at } : {}) }
    s.agents.set(call.id, item)
    s.owners.set(call, item)
    s.owners.set(item.items, item)
    put(s, into, item)
    touch(s, call)
    return
  }
  if (isAsk(call.name)) {
    const qs = Array.isArray(call.input.questions) ? (call.input.questions as Json[]) : []
    const item: ChatItem = {
      kind: 'question',
      id: call.id,
      call,
      questions: qs.map((q) => ({ header: String(q.header ?? ''), question: String(q.question ?? ''), ...(q.box ? { box: String(q.box) } : {}) })),
    }
    // Its answer to what the person wrote back instead of choosing (mcp/server.mjs, `reply`): said above the card.
    const reply = typeof call.input.reply === 'string' ? call.input.reply.trim() : ''
    if (reply) put(s, into, { kind: 'ai', id: nextId(s), text: reply, ...(at ? { at } : {}) })
    s.owners.set(call, item)
    put(s, into, item)
    touch(s, call)
    return
  }
  if (QUIET.includes(call.name)) {
    call.status = 'done'
    return
  }
  // A remark Claude Code keeps in the project's memory: said in one line, its index in none.
  const remembered = memoryWrite(call)
  if (remembered !== null) {
    call.status = 'done'
    if (remembered) put(s, into, { kind: 'memory', id: call.id, text: remembered })
    return
  }
  // A line noted in the project's « À faire »: said in one line, as a remark kept.
  const noted = todoNoted(call)
  if (noted !== null) {
    call.status = 'done'
    if (noted) put(s, into, { kind: 'noted', id: call.id, text: noted })
    return
  }
  // Claude Code's task list: one card, updated as tasks are added and done.
  if (call.name === 'TaskCreate' || call.name === 'TaskUpdate') {
    call.status = 'done'
    if (call.name === 'TaskCreate')
      s.tasks.push({
        id: String(s.tasks.length + 1),
        content: String(call.input.subject ?? ''),
        status: 'pending',
        activeForm: String(call.input.activeForm ?? ''),
      })
    else {
      const t = s.tasks.find((x) => x.id === String(call.input.taskId ?? ''))
      const status = call.input.status
      if (t && (status === 'pending' || status === 'in_progress' || status === 'completed')) t.status = status
      if (t && status === 'deleted') s.tasks.splice(s.tasks.indexOf(t), 1)
    }
    if (!s.taskCard) {
      s.taskCard = { kind: 'todos', id: call.id, todos: s.tasks }
      put(s, into, s.taskCard)
    } else touch(s, s.taskCard)
    return
  }
  if (call.name === 'TodoWrite') {
    const todos = Array.isArray(call.input.todos) ? (call.input.todos as Todo[]) : []
    call.status = 'done'
    put(s, into, { kind: 'todos', id: call.id, todos })
    return
  }
  const last = into.at(-1)
  if (last?.kind === 'tools') {
    last.calls.push(call)
    s.owners.set(call, last)
  } else {
    const item: ChatItem = { kind: 'tools', id: nextId(s), calls: [call] }
    s.owners.set(call, item)
    put(s, into, item)
  }
  touch(s, call)
}

/** Claude Code's memory folder: `~/.claude/projects/<folder>/memory/<remark>.md`. */
const MEMORY_FILE = /\/(?:\.jarvis|\.claude\/projects\/[^/]+)\/memory\/([^/]+\.md)$/

/**
 * A write to the project's memory: what the remark says (its description, else its name), '' for
 * its index (MEMORY.md), null for any other call.
 */
export function memoryWrite(call: { name: string; input: Json }): string | null {
  if (call.name !== 'Write' && call.name !== 'Edit') return null
  const m = MEMORY_FILE.exec(String(call.input.file_path ?? ''))
  if (!m) return null
  if (m[1] === 'MEMORY.md') return ''
  const text = String(call.input.content ?? call.input.new_string ?? '')
  const description = /^\s*description:\s*["']?(.*?)["']?\s*$/m.exec(text)?.[1]
  return description || m[1].replace(/\.md$/, '').replace(/[-_]/g, ' ')
}

/** A line noted in the project's « À faire » (todo_add): its text on one line, '' when empty; null for any other call. */
export function todoNoted(call: { name: string; input: Json }): string | null {
  if (!isJarvis(call.name) || !call.name.endsWith('__todo_add')) return null
  return String(call.input.text ?? '').replace(/\s+/g, ' ').trim()
}

/**
 * A kept question's answer on its card: the one with its id, else — asked before the id was in the tool's words —
 * the oldest kept card still unanswered whose question the answer quotes.
 */
function answerKept(s: ChatState, qid: string, answer: string): void {
  const kept = [...s.calls.values()].filter((c) => isAsk(c.name) && c.answer === undefined && keptCardOf(c.result) !== null)
  const call =
    kept.find((c) => keptCardOf(c.result) === qid) ??
    kept.find((c) => {
      if (keptCardOf(c.result) !== '') return false
      const first = Array.isArray(c.input.questions) ? String((c.input.questions as Json[])[0]?.question ?? '') : ''
      return first !== '' && answer.includes(first)
    })
  if (call) {
    call.answer = answer
    touch(s, call)
  }
}

/**
 * An MCP server's request answered (main/chat.ts, a `jarvis` record `elicited`): folded right after the call that made
 * it — live it comes while that call runs, read back after the whole transcript —, else at the end.
 */
function elicited(s: ChatState, r: ChatRecord): void {
  const call = typeof r.call === 'string' ? r.call : ''
  const action = r.action === 'accept' || r.action === 'decline' ? r.action : 'cancel'
  const item: ChatItem = {
    kind: 'elicited',
    id: String(r.uuid || nextId(s)),
    call,
    server: String(r.server ?? ''),
    label: String(r.label ?? r.server ?? ''),
    title: String(r.title ?? ''),
    message: String(r.message ?? ''),
    action,
    answers: Array.isArray(r.answers) ? (r.answers as ElicitAnswer[]) : answersOf(null, typeof r.content === 'object' && r.content !== null ? (r.content as Json) : {}),
  }
  const tool = call ? s.calls.get(call) : undefined
  const holder = tool ? (s.owners.get(tool) as ChatItem | undefined) : undefined
  const agent = holder ? (s.owners.get(holder) as Extract<ChatItem, { kind: 'agent' }> | undefined) : undefined
  const into = agent?.items ?? s.items
  const at = holder ? into.indexOf(holder) : -1
  if (at < 0 || at === into.length - 1) return put(s, into, item)
  into.splice(at + 1, 0, item)
  if (agent) s.owners.set(item, agent)
  touch(s, item)
}

/** One record into the conversation. Mutates and returns `s`. */
export function reduceChat(s: ChatState, r: ChatRecord): ChatState {
  const uuid = typeof r.uuid === 'string' ? r.uuid : ''
  if (uuid && r.type !== 'stream_event') {
    if (s.seen.has(uuid)) return s
    s.seen.add(uuid)
  }
  // The transcript keeps subagents' lines apart, and the summary of a compaction is not said.
  if (r.isSidechain === true || r.isMeta === true || r.isCompactSummary === true || r.isSynthetic === true) return s

  const at = typeof r.timestamp === 'string' && r.timestamp ? { at: r.timestamp } : {}
  const ts = at.at ? Date.parse(at.at) : NaN
  // Whatever isn't a thought ends the thinking that may follow: it begins now.
  if (Number.isFinite(ts) && !r.parent_tool_use_id && r.type !== 'assistant' && r.type !== 'stream_event' && r.queued !== true) s.thinkingSince = ts
  switch (r.type) {
    case 'jarvis': {
      if (r.event === 'busy') s.busy = true
      if (r.event === 'idle') {
        s.busy = false
        s.streaming = ''
        s.thinkingLive = ''
        // The turn is over: what still waits is read next, as the next turn's first words — in the thread now.
        for (const w of s.waiting) landWaiting(s, String(w.uuid ?? ''), false)
      }
      if (r.event === 'error') put(s, s.items, { kind: 'note', id: nextId(s), text: String(r.text ?? ''), tone: 'error' })
      if (r.event === 'note') put(s, s.items, { kind: 'note', id: nextId(s), text: String(r.text ?? ''), tone: 'info' })
      // A turn's end, counted by git: kept by the message that began it.
      if (r.event === 'turn' && typeof r.turn === 'string' && r.turn)
        s.turns.set(r.turn, { files: Array.isArray(r.files) ? (r.files as TurnFiles['files']).filter((f) => f && typeof f.path === 'string') : [], head: typeof r.head === 'string' ? r.head : '' })
      if (r.event === 'elicited') elicited(s, r)
      if (r.event === 'away') s.away = r.on === true ? { name: String(r.name ?? ''), url: String(r.url ?? '') } : null
      return s
    }
    case 'stream_event': {
      if (r.parent_tool_use_id) return s
      const e = (r.event as Json) ?? {}
      if (e.type === 'message_start') {
        s.streaming = ''
        s.thinkingLive = ''
      }
      // The stream says when a thought begins: more exact than the record before it.
      if (e.type === 'content_block_start' && (e.content_block as Json | undefined)?.type === 'thinking') {
        s.thinkingLive = ''
        if (Number.isFinite(ts)) s.thinkingSince = ts
      }
      const d = e.delta as Json | undefined
      if (e.type === 'content_block_delta' && d?.type === 'thinking_delta') s.thinkingLive += String(d.thinking ?? '')
      // My words begin: the thought before them is over.
      if (e.type === 'content_block_delta' && d?.type === 'text_delta') {
        s.streaming += String(d.text ?? '')
        s.thinkingLive = ''
      }
      return s
    }
    case 'assistant': {
      const into = target(s, r.parent_tool_use_id)
      const content = ((r.message as Json)?.content ?? []) as Json[]
      if (!Array.isArray(content)) return s
      const main = into === s.items && !r.parent_tool_use_id
      // Who answered: the conversation's model, or its subagent's. A message Claude Code makes up itself says '<synthetic>'.
      const model = String((r.message as Json)?.model ?? '')
      if (model && !model.startsWith('<')) {
        const agent = r.parent_tool_use_id ? s.agents.get(String(r.parent_tool_use_id)) : undefined
        if (agent) {
          if (agent.model !== model) {
            agent.model = model
            touch(s, agent)
          }
        } else if (!r.parent_tool_use_id) s.model = model
      }
      let thoughtOnly = content.length > 0
      for (const b of content) {
        if (b.type !== 'thinking') thoughtOnly = false
        if (b.type === 'text' && String(b.text ?? '').trim()) {
          put(s, into, { kind: 'ai', id: nextId(s), text: String(b.text), ...at })
          if (into === s.items) {
            s.streaming = ''
            s.thinkingLive = ''
          }
        } else if (b.type === 'thinking') {
          // Its record landed: the thought seen live folds into its line.
          if (main) s.thinkingLive = ''
          if (String(b.thinking ?? '').trim()) put(s, into, { kind: 'thinking', id: nextId(s), text: String(b.thinking), ...thoughtFor(main ? s.thinkingSince : 0, ts) })
        }
        else if (b.type === 'tool_use') addCall(s, into, b, at.at)
      }
      // A record that is only thoughts (a redacted one, then its summary) keeps the thinking's start.
      if (main && !thoughtOnly && Number.isFinite(ts)) s.thinkingSince = ts
      return s
    }
    case 'user': {
      const message = (r.message as Json) ?? {}
      const content = message.content
      // Tool results land on their calls.
      if (Array.isArray(content))
        for (const b of content as Json[]) {
          if (b.type !== 'tool_result') continue
          const call = s.calls.get(String(b.tool_use_id ?? ''))
          if (!call) continue
          call.result = AGENT_TOOLS.includes(call.name) ? reportOf(textOf(b.content)) : textOf(b.content)
          call.status = b.is_error === true ? 'error' : 'done'
          // A subagent that answered its call: what it spent, and when it came back.
          const agent = s.agents.get(call.id)
          if (agent && !/^Async agent launched/i.test(call.result)) landUsage(agent, textOf(b.content), ts)
          touch(s, call)
        }
      const { said: written, images } = wordsOf(content)
      const said = commandWritten(written)
      if (r.parent_tool_use_id) return s
      // A subagent that worked in the background came back: the session gets its report as this message. Its block
      // takes it — the same on a reading of the transcript as live, where the SDK's task_notification said it first.
      if (said.trimStart().startsWith('<task-notification>')) {
        const last = s.items.at(-1)
        if (last) s.wakes.add(last.id)
        const tag = (name: string): string => new RegExp(`<${name}>([\\s\\S]*?)(?:</${name}>|$)`).exec(said)?.[1]?.trim() ?? ''
        agentBack(s, tag('tool-use-id'), tag('status') === 'failed', reportOf(tag('result')), said, ts)
        return s
      }
      if (said.trimStart().startsWith(FROM_JARVIS.trim())) {
        // The answers to kept questions it carries land on their cards.
        for (const a of keptAnswersIn(said)) answerKept(s, a.qid, a.answer)
        put(s, s.items, { kind: 'note', id: nextId(s), text: `jarvis:${said.trim().slice(FROM_JARVIS.trim().length).trim()}`, tone: 'info' })
      }
      else if ((said.trim() && !NOT_SAID.test(said) && !KICKOFF.test(said)) || images.length > 0) {
        const item: ChatItem = { kind: 'you', id: nextId(s), text: said.trim(), images, ...(r.joined === true ? { joined: true } : {}), ...at, ...(uuid ? { uuid } : {}) }
        // Sent while I work: it waits in the session's queue, above the box, until I read it (Theo, 2026-11-12: not in
        // the thread at the wrong place, as if read).
        if (r.queued === true) {
          s.waiting = [...s.waiting, item]
          touch(s, item)
        } else put(s, s.items, item)
      }
      if (/^\s*\[Request interrupted/.test(said)) put(s, s.items, { kind: 'note', id: nextId(s), text: 'interrupted', tone: 'info' })
      return s
    }
    case 'command_lifecycle': {
      // The session took a message you sent from its queue: I read it now (see `landWaiting`).
      if (r.state === 'started' || r.state === 'completed') landWaiting(s, String(r.command_uuid ?? ''), s.busy)
      return s
    }
    case 'attachment': {
      // The transcript's trace of a message read mid-turn, where it was read: the waiting one lands, or, on a reading,
      // it's said here as any message — under the uuid it was sent with, so never twice.
      const a = (r.attachment as Json | undefined) ?? {}
      if (a.type !== 'queued_command') return s
      const sent = typeof a.source_uuid === 'string' ? a.source_uuid : ''
      if (sent && s.waiting.some((w) => w.uuid === sent)) {
        landWaiting(s, sent, true)
        return s
      }
      return reduceChat(s, { type: 'user', uuid: sent || undefined, timestamp: r.timestamp, message: { role: 'user', content: a.prompt }, joined: true })
    }
    case 'system': {
      // What runs in the background, replaced whole at each change; the watchers it keeps for itself and its subagents left out.
      if (r.subtype === 'background_tasks_changed') {
        const was = new Map(s.background.map((b) => [b.id, b.since]))
        const tasks = (Array.isArray(r.tasks) ? r.tasks : []) as Json[]
        s.background = tasks
          .filter((t) => t.ambient !== true && t.task_type !== 'local_agent' && !t.subagent_type)
          .map((t) => ({ id: String(t.task_id ?? ''), description: String(t.description ?? ''), since: was.get(String(t.task_id ?? '')) ?? (Number.isFinite(ts) ? ts : Date.now()) }))
        return s
      }
      // A subagent's progress while it works: its last tool, its tools, its tokens, its time.
      // A subagent's end: one in the background ends long after its call returned.
      if (r.subtype === 'task_notification') {
        // Its run ended, unsaid in the transcript (main/chat.ts, `endedQuietly`): no longer at work, no line in the thread.
        if (r.quiet === true) {
          const agent = s.agents.get(String(r.tool_use_id ?? ''))
          if (agent && (agent.working === true || (agent.working === undefined && /^Async agent launched/i.test(agent.call.result)))) {
            agent.working = false
            // Its run says how it ended: done is done; stopped with its process, it was cut.
            if (r.status === 'stopped') agent.cut = true
            touch(s, agent.call)
          }
          return s
        }
        agentBack(s, String(r.tool_use_id ?? ''), r.status === 'failed', '', '', Number.isFinite(ts) ? ts : Date.now())
        return s
      }
      if (r.subtype === 'task_progress' || r.subtype === 'task_started') {
        const agent = s.agents.get(String(r.tool_use_id ?? ''))
        const u = (r.usage as Json | undefined) ?? {}
        if (agent) agent.working = true
        if (agent && r.task_id) agent.taskId = String(r.task_id)
        if (agent && !agent.startedAt) agent.startedAt = Date.now()
        if (agent)
          agent.progress = {
            tools: Number(u.tool_uses ?? agent.progress?.tools ?? 0),
            tokens: Number(u.total_tokens ?? agent.progress?.tokens ?? 0),
            durationMs: Number(u.duration_ms ?? agent.progress?.durationMs ?? 0),
            lastTool: String(r.last_tool_name ?? agent.progress?.lastTool ?? ''),
            summary: String(r.summary ?? agent.progress?.summary ?? ''),
          }
        if (agent) touch(s, agent)
        return s
      }
      if (r.subtype === 'compact_boundary') put(s, s.items, { kind: 'note', id: nextId(s), text: 'compacted', tone: 'info' })
      return s
    }
    case 'result': {
      s.busy = false
      s.streaming = ''
      s.thinkingLive = ''
      // A turn that ended without its answer: what stopped it — never the interruption itself, already said
      // (« Interrompu. »), nor Claude Code's internal diagnostics (`[ede_diagnostic] result_type=…`, sent when a turn is
      // cut mid-tool: Theo, 2026-11-10, « c'est moche »).
      if (r.subtype !== 'success' && r.subtype !== undefined) {
        const why = ((r.errors as string[] | undefined) ?? []).filter((e) => !/^\s*\[ede_diagnostic\]/.test(String(e))).join(' ')
        const last = s.items[s.items.length - 1]
        const interrupted = last?.kind === 'note' && last.text === 'interrupted'
        const internal = !why && ((r.errors as string[] | undefined) ?? []).length > 0
        if (!(interrupted && r.subtype === 'error_during_execution') && !internal)
          put(s, s.items, { kind: 'note', id: nextId(s), text: why || String(r.subtype), tone: 'error' })
      }
      // Calls left running belong to a turn that is over.
      for (const c of s.calls.values())
        if (c.status === 'running' && !AGENT_TOOLS.includes(c.name) && !isAsk(c.name)) {
          c.status = 'done'
          touch(s, c)
        }
      return s
    }
    default:
      return s
  }
}

/**
 * What a subagent spent, as Claude Code writes it under its report (`<usage>` — its tool uses, its time), and when it
 * came back: the agent's line shows its tool uses and time (`12 actions · 54 s`) once it's done.
 */
function landUsage(agent: Extract<ChatItem, { kind: 'agent' }>, raw: string, at: number): void {
  if (Number.isFinite(at)) agent.endedAt = at
  const usage = /<usage>([\s\S]*?)<\/usage>/.exec(raw)?.[1]
  if (!usage) return
  const n = (name: string): number | null => {
    const m = new RegExp(`${name}>?:?\\s*(\\d+)`).exec(usage)
    return m ? Number(m[1]) : null
  }
  const tools = n('tool_uses')
  const durationMs = n('duration_ms')
  const tokens = n('subagent_tokens') ?? n('total_tokens')
  const p = agent.progress ?? { tools: 0, tokens: 0, durationMs: 0, lastTool: '', summary: '' }
  agent.progress = { ...p, tools: tools ?? p.tools, tokens: tokens ?? p.tokens, durationMs: durationMs ?? p.durationMs }
}

/** How long a thought took, in whole seconds, when both ends are known and a second at least passed. */
function thoughtFor(since: number, until: number): { seconds?: number } {
  if (!since || !Number.isFinite(until) || until < since) return {}
  const seconds = Math.round((until - since) / 1000)
  return seconds >= 1 ? { seconds } : {}
}

/** A whole conversation from its records. */
export function chatOf(records: ChatRecord[]): ChatState {
  const s = newChat()
  for (const r of records) reduceChat(s, r)
  return s
}

/**
 * The thread in steps (Theo, 2026-10-14, after Factory): what Jarvis says, then the work it does
 * for it — tools, subagents, thinking, task list, memory, the questions it asks — hang together as
 * one step, marked by a dot. What it says with no work after it (its answer) stays a plain message,
 * and so does anything else (you, a note).
 */
export type Block =
  | { kind: 'step'; id: string; text: Extract<ChatItem, { kind: 'ai' }> | null; work: ChatItem[] }
  | { kind: 'item'; id: string; item: ChatItem }

const WORK: ChatItem['kind'][] = ['tools', 'agent', 'thinking', 'todos', 'memory', 'question', 'elicited']

export function stepsOf(items: readonly ChatItem[]): Block[] {
  const out: Block[] = []
  let step: Extract<Block, { kind: 'step' }> | null = null
  items.forEach((item, i) => {
    if (WORK.includes(item.kind)) {
      if (!step) {
        step = { kind: 'step', id: item.id, text: null, work: [] }
        out.push(step)
      }
      step.work.push(item)
      return
    }
    step = null
    if (item.kind === 'ai' && items[i + 1] && WORK.includes(items[i + 1].kind)) {
      step = { kind: 'step', id: item.id, text: item, work: [] }
      out.push(step)
      return
    }
    out.push({ kind: 'item', id: item.id, item })
  })
  return out
}

/**
 * The thread as messages, for the desktop's conversation (Theo, 2026-10-24: where one message ends and the next
 * begins must be plain): every word of Jarvis a message of its own, and the work done before it — read, run,
 * thought — set in that message rather than left alone above it, between your words and its answer. Work no word
 * follows yet (Jarvis at it) stays as it is.
 */
export function messagesOf(blocks: readonly Block[]): Block[] {
  const out: Block[] = []
  let before: ChatItem[] = []
  let beforeId = ''
  for (const b of blocks) {
    if (b.kind === 'step' && !b.text) {
      if (!before.length) beforeId = b.id
      before = [...before, ...b.work]
      continue
    }
    const text = b.kind === 'step' ? b.text : b.item.kind === 'ai' ? b.item : null
    if (text) {
      out.push({ kind: 'step', id: before.length ? beforeId : b.id, text, work: [...before, ...(b.kind === 'step' ? b.work : [])] })
      before = []
      continue
    }
    if (before.length) out.push({ kind: 'step', id: beforeId, text: null, work: before })
    before = []
    out.push(b)
  }
  if (before.length) out.push({ kind: 'step', id: beforeId, text: null, work: before })
  return out
}

/**
 * Where a step stands, in Jarvis's state words: waiting on you while its question has no answer, at
 * work while one of its tools or subagents runs, done otherwise.
 */
export function stepState(b: Extract<Block, { kind: 'step' }>): 'waitingOnYou' | 'active' | 'done' {
  if (b.work.some((w) => w.kind === 'question' && w.call.status === 'running')) return 'waitingOnYou'
  if (b.work.some((w) => (w.kind === 'tools' && w.calls.some((c) => c.status === 'running')) || (w.kind === 'agent' && w.call.status === 'running')))
    return 'active'
  return 'done'
}

/**
 * A subagent that worked in the background came back (Theo, 2026-10-21): its block stops working and takes its report
 * — its call answered only a placeholder when it was moved —, and a line says it in the thread at that point, once.
 */
function agentBack(s: ChatState, callId: string, failed: boolean, report: string, raw = '', at = NaN): void {
  const agent = s.agents.get(callId)
  if (!agent) return
  // Only one that went on in the background has something to say here: a foreground one answered its call.
  const moved = agent.working === true || /^Async agent launched/i.test(agent.call.result)
  if (!moved) return
  agent.working = false
  landUsage(agent, raw, at)
  if (report) agent.call.result = report
  if (failed) agent.call.status = 'error'
  touch(s, agent.call)
  const summary = report.split('\n').find((l) => l.trim()) ?? ''
  const said = s.items.find((x): x is Extract<ChatItem, { kind: 'agentDone' }> => x.kind === 'agentDone' && x.callId === callId)
  if (said) {
    if (!said.summary && summary) {
      said.summary = summary
      touch(s, said)
    }
    return
  }
  put(s, s.items, { kind: 'agentDone', id: nextId(s), callId, name: String(agent.call.input.description ?? ''), summary, failed })
}

// ── A step's work, counted ─────────────────────────────────────────────────

/** Each kind of tool call, as the conversation sums them up. */
export type Category = 'read' | 'edit' | 'bash' | 'search' | 'web' | 'jarvis' | 'other'

/** One of Jarvis's own tools (its MCP server). */
/** Jarvis's own tools, as Claude names them: `mcp__jarvis__…`, and `mcp__atelier__…` in the transcripts written before
 *  the server took Jarvis's name (2026-11-03). */
export const isJarvis = (name: string): boolean => /^mcp__(jarvis|atelier)__/.test(name)

export function categoryOf(name: string): Category {
  if (name === 'Read') return 'read'
  if (['Write', 'Edit', 'MultiEdit', 'NotebookEdit'].includes(name)) return 'edit'
  if (['Bash', 'BashOutput', 'KillShell'].includes(name)) return 'bash'
  if (['Grep', 'Glob', 'WebSearch', 'ToolSearch'].includes(name)) return 'search'
  if (name === 'WebFetch') return 'web'
  if (isJarvis(name)) return 'jarvis'
  return 'other'
}

/**
 * "4 files read · 3 commands · 1 agent": work in a few words — a finished step on screen, a turn on the phone.
 * '' when there was none.
 */
/**
 * The step a message sent now waits behind: the turn's own call still running, the last one (Theo, 2026-12-11: « mon
 * message est en attente car il y a un travail en cours » — tests, a build, a wait, read only once they end). Its
 * subagents aren't one: they go on in the background as soon as a message comes.
 */
export function holdingCall(s: Pick<ChatState, 'items'>): ToolCall | null {
  for (let i = s.items.length - 1; i >= 0; i--) {
    const w = s.items[i]
    if (w.kind === 'tools') return w.calls.findLast((c) => c.status === 'running') ?? null
    if (w.kind === 'you' || w.kind === 'ai') return null
  }
  return null
}

export function workSummary(items: readonly ChatItem[]): string {
  const counts = new Map<Category | 'agent', number>()
  for (const w of items) {
    if (w.kind === 'tools') for (const c of w.calls) counts.set(categoryOf(c.name), (counts.get(categoryOf(c.name)) ?? 0) + 1)
    if (w.kind === 'agent') counts.set('agent', (counts.get('agent') ?? 0) + 1)
  }
  const failed = items.reduce((n, w) => n + (w.kind === 'tools' ? w.calls.filter((c) => c.status === 'error').length : 0), 0)
  const said = [...counts.entries()].map(([k, n]) => t(`chatView.summary.${k}` as MessageKey, { count: n }))
  if (failed) said.push(t('chatView.summary.failed', { count: failed }))
  return said.join(' · ')
}

/**
 * A thought's last sentence, the one its folded line shows (Theo, 2026-12-04: the thought, visible while it thinks,
 * folds into one line that says where it ended): its last paragraph's last sentence, without the Markdown marks around
 * it nor the stop at its end. '' when it says nothing.
 */
export function lastSentence(text: string): string {
  const plain = text.replace(/\*\*|__|`/g, '').trim()
  const paragraph = plain.split(/\n\s*\n/).map((p) => p.replace(/\s+/g, ' ').trim()).filter(Boolean).at(-1) ?? ''
  const sentences = paragraph.split(/(?<=[.!?…])\s+(?=\S)/).map((x) => x.trim()).filter((x) => /[\p{L}\p{N}]/u.test(x))
  return (sentences.at(-1) ?? '').replace(/^[-*•]\s+/, '').replace(/(\.{3}|[.…:;])+$/u, '').trim()
}
