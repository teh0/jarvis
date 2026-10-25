import { randomInt } from 'node:crypto'
import { newChat, reduceChat, workSummary, type ChatRecord, type ChatState } from '../shared/chat.js'
import { t } from '../shared/i18n/index.js'
import { redact } from '../shared/redact.js'
import { htmlToPlain, telegramChunks, topicName, type TelegramStatus } from '../shared/telegram.js'
import type { Cipher } from './figmaAccounts.js'

/**
 * Jarvis on the phone (Theo, 2026-10-24: « quand je quitte mon Mac, continuer à parler à Jarvis depuis mon
 * téléphone »): a Telegram bot, in a private group with Topics where only the person and the bot are — one topic per
 * mission or discussion.
 *
 * Nothing is exposed: Jarvis asks Telegram for what arrived (long polling, `getUpdates`) over HTTPS, and only while
 * it is switched on. Before pairing, the one thing heard is `/start <code>` with the code the settings show; the
 * first one binds that group and the person who sent it, and from then on every other chat and every other sender
 * is ignored.
 *
 * Both ways:
 *  - what the person writes in a topic goes to its session the way the chat sends it (`send`), marked 👀 once taken;
 *  - back: what the session says at the end of each turn (its last words, not its tools nor its subagents), with one
 *    line counting the work; what the person typed on the Mac, so the topic is the whole thread; and what only the
 *    Mac can do, in one line. Every text goes through the mask of the project's secrets first.
 *
 * Slice 2 (questions as buttons, a notice when a mission waits) plugs in at `post` (any message to a conversation's
 * topic, `replyMarkup` included) and at `handleUpdate` (a `callback_query`, once `UPDATES` asks for it).
 */

// ── The Bot API ─────────────────────────────────────────────────────────────

/** A refusal from Telegram: its code, its words, and how long to wait when it asks to. */
export class TelegramError extends Error {
  constructor(
    readonly code: number,
    message: string,
    readonly retryAfter = 0,
  ) {
    super(message)
  }
}

/** One Bot API method, its answer's `result`; throws a TelegramError (code 0: no answer at all). */
export type BotApi = (method: string, params?: Record<string, unknown>, signal?: AbortSignal) => Promise<unknown>

/** The Bot API over HTTPS. The token is in the address only, never logged. */
export function httpBotApi(token: string, fetchFn: typeof fetch = fetch): BotApi {
  return async (method, params = {}, signal) => {
    let r: Response
    try {
      r = await fetchFn(`https://api.telegram.org/bot${token}/${method}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(params),
        signal,
      })
    } catch (e) {
      if (signal?.aborted) throw e
      throw new TelegramError(0, 'network')
    }
    const body = (await r.json().catch(() => null)) as { ok?: boolean; result?: unknown; error_code?: number; description?: string; parameters?: { retry_after?: number } } | null
    if (body?.ok) return body.result
    throw new TelegramError(body?.error_code ?? r.status, body?.description ?? `HTTP ${r.status}`, body?.parameters?.retry_after ?? 0)
  }
}

// ── What the bridge needs ───────────────────────────────────────────────────

/** A mission or a discussion, as the bridge sees it: its chat's key, and what names it. */
export type Conversation = {
  key: string
  session: string
  project: string
  projectName: string
  title: string
  /** its mission, when it is one */
  mission: { number: number; status: 'discussion' | 'running' | 'paused' | 'done' } | null
  /** its chat is open in Jarvis */
  live: boolean
}

export type Topic = { key: string; session: string; thread: number; name: string; closed: boolean }

/** Where the bridge keeps its state: the settings (key → text) and its topics' table. */
export type BridgeStore = {
  get(key: string): string
  set(key: string, value: string): void
  topics(): Topic[]
  saveTopic(t: Topic): void
  dropTopic(key: string): void
  clearTopics(): void
}

/** Something only the Mac can do for a session (a secret to give, a release to let go, a page to look at). */
export type MacTodo = { id: string; session: string; text: string }

export type BridgeDeps = {
  api: (token: string) => BotApi
  store: BridgeStore
  cipher: Cipher
  /** the missions and the open discussions */
  conversations: () => Conversation[]
  /** the person's words to a session, as the chat sends them; false when it couldn't */
  send: (key: string, text: string) => boolean | Promise<boolean>
  /** a project's secret values, never to leave the Mac */
  mask: (project: string) => string[]
  /** what waits for the person on the Mac right now */
  macTodos?: () => MacTodo[]
  onStatus?: (s: TelegramStatus) => void
  sleep?: (ms: number) => Promise<void>
  /** the time between two messages: Telegram takes about 20 a minute in a group */
  spacingMs?: number
  log?: (line: string) => void
}

/** The settings' keys. */
const K = {
  token: 'telegram.token',
  bot: 'telegram.bot',
  on: 'telegram.on',
  code: 'telegram.code',
  chat: 'telegram.chat',
  user: 'telegram.user',
  group: 'telegram.group',
  forum: 'telegram.forum',
  offset: 'telegram.offset',
  general: 'telegram.general',
  generalText: 'telegram.generalText',
  told: 'telegram.told',
} as const

/** What the bridge asks Telegram for. Slice 2 adds 'callback_query'. */
const UPDATES = ['message']

/** A code nobody guesses and anyone reads back: no 0/O, no 1/I. */
const CODE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export const pairingCode = (): string => Array.from({ length: 8 }, () => CODE_LETTERS[randomInt(CODE_LETTERS.length)]).join('')

/** A message waiting to go: to a conversation's topic, or to the General one (`key` null). */
type Outgoing = { key: string | null; html: string; replyMarkup?: unknown; general?: boolean }

/** Telegram's own update, what the bridge reads of it. */
type Update = {
  update_id: number
  message?: {
    message_id: number
    message_thread_id?: number
    is_topic_message?: boolean
    text?: string
    from?: { id: number; is_bot?: boolean }
    chat: { id: number; type: string; title?: string; is_forum?: boolean }
  }
}

const QUEUE_MAX = 300
const ECHO_MS = 10 * 60_000

export type Bridge = ReturnType<typeof createBridge>

export function createBridge(deps: BridgeDeps) {
  const { store } = deps
  const sleep = deps.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)))
  const spacing = deps.spacingMs ?? 3100
  const log = deps.log ?? (() => undefined)

  let token = ''
  let error: TelegramStatus['error'] = ''
  let stopped = true
  let poll: AbortController | null = null
  let wake: (() => void) | null = null
  const queue: Outgoing[] = []
  let draining: Promise<void> | null = null
  /** each conversation's turn so far, to count its work */
  const turns = new Map<string, ChatState>()
  /** what came from the phone, not to be sent back to it when the chat shows it */
  const fromPhone = new Map<string, { text: string; at: number }[]>()

  const tokenOf = (): string => {
    if (token) return token
    const stored = store.get(K.token)
    if (!stored || !deps.cipher.available()) return ''
    try {
      token = deps.cipher.decrypt(Buffer.from(stored, 'base64'))
    } catch {
      token = ''
    }
    return token
  }
  const paired = (): boolean => store.get(K.chat) !== ''
  const on = (): boolean => store.get(K.on) === '1'
  /** It speaks to the group: switched on, a token, a group. */
  const active = (): boolean => on() && paired() && tokenOf() !== ''
  const api = (): BotApi => deps.api(tokenOf())
  const chatId = (): number => Number(store.get(K.chat))

  function status(): TelegramStatus {
    return {
      hasToken: store.get(K.token) !== '',
      bot: store.get(K.bot),
      on: on(),
      paired: paired(),
      group: store.get(K.group),
      forum: store.get(K.forum) === '1',
      code: paired() ? '' : store.get(K.code),
      error,
    }
  }
  const changed = (): void => deps.onStatus?.(status())
  const setError = (e: TelegramStatus['error']): void => {
    if (e === error) return
    error = e
    changed()
  }

  /** Something changed (switched on, a token, a group): the poll starts over with it. */
  function kick(): void {
    poll?.abort()
    wake?.()
    wake = null
  }

  // ── Settings ──

  async function setToken(raw: string): Promise<{ ok: boolean; reason: '' | 'format' | 'refused' | 'network' | 'encryption' }> {
    const value = raw.trim()
    if (!/^\d+:[\w-]{20,}$/.test(value)) return { ok: false, reason: 'format' }
    if (!deps.cipher.available()) return { ok: false, reason: 'encryption' }
    let me: { username?: string }
    try {
      me = (await deps.api(value)('getMe')) as { username?: string }
    } catch (e) {
      return { ok: false, reason: e instanceof TelegramError && e.code !== 0 ? 'refused' : 'network' }
    }
    store.set(K.token, deps.cipher.encrypt(value).toString('base64'))
    store.set(K.bot, me.username ?? '')
    token = value
    // Another bot: another group to bind, its own updates from the start.
    forgetGroup()
    store.set(K.offset, '')
    store.set(K.on, '1')
    error = ''
    kick()
    changed()
    return { ok: true, reason: '' }
  }

  function setOn(value: boolean): void {
    store.set(K.on, value ? '1' : '0')
    if (value && !paired() && !store.get(K.code)) store.set(K.code, pairingCode())
    error = ''
    kick()
    changed()
    if (value) void drain()
  }

  function forgetGroup(): void {
    for (const k of [K.chat, K.user, K.group, K.forum, K.general, K.generalText, K.told]) store.set(k, '')
    store.clearTopics()
    store.set(K.code, pairingCode())
    queue.length = 0
  }

  /** « Délier »: the group is forgotten — and left —, a new code is shown. */
  function unlink(): void {
    const chat = store.get(K.chat)
    if (chat && tokenOf()) void api()('leaveChat', { chat_id: Number(chat) }).catch(() => undefined)
    forgetGroup()
    kick()
    changed()
  }

  // ── Sending ──

  /** The mask of a conversation's project, on every text that leaves. */
  const masked = (key: string | null, text: string): string => {
    const c = key ? deps.conversations().find((x) => x.key === key) : null
    return c ? redact(text, deps.mask(c.project)) : text
  }

  /**
   * A message to a conversation's topic (`key`), or to the General topic (null): Markdown, masked, cut to size, and
   * queued — two messages in a row to the same topic go as one when they fit. Slice 2 passes `replyMarkup` (buttons).
   */
  function post(key: string | null, markdown: string, opts: { replyMarkup?: unknown } = {}): void {
    if (!active() || !markdown.trim()) return
    const chunks = telegramChunks(masked(key, markdown))
    chunks.forEach((html, i) => queue.push({ key, html, ...(i === chunks.length - 1 && opts.replyMarkup ? { replyMarkup: opts.replyMarkup } : {}) }))
    // Offline for long: the oldest go, never the Mac's memory.
    if (queue.length > QUEUE_MAX) queue.splice(0, queue.length - QUEUE_MAX)
    void drain()
  }

  /** A conversation's topic: the one made before, or made now. */
  async function topicOf(key: string): Promise<Topic | null> {
    const known = store.topics().find((x) => x.key === key)
    if (known) return known
    const c = deps.conversations().find((x) => x.key === key)
    if (!c) return null
    const name = topicName(c.projectName, c.title || t('telegram.untitled'))
    const made = (await api()('createForumTopic', { chat_id: chatId(), name: masked(key, name) })) as { message_thread_id: number }
    const topic = { key, session: c.session, thread: made.message_thread_id, name, closed: false }
    store.saveTopic(topic)
    return topic
  }

  const isParseError = (e: unknown): boolean => e instanceof TelegramError && e.code === 400 && /parse entities|can't find end/i.test(e.message)
  const isGoneTopic = (e: unknown): boolean => e instanceof TelegramError && e.code === 400 && /thread not found|topic_deleted|TOPIC_ID_INVALID/i.test(e.message)
  const isNotForum = (e: unknown): boolean => e instanceof TelegramError && /not a forum|CHAT_NOT_FORUM/i.test(e.message)
  const isNoRights = (e: unknown): boolean => e instanceof TelegramError && /not enough rights|CHAT_ADMIN_REQUIRED|RIGHT_FORBIDDEN/i.test(e.message)

  async function sendOne(m: Outgoing): Promise<void> {
    for (let attempt = 0; ; attempt += 1) {
      try {
        const topic = m.key ? await topicOf(m.key) : null
        if (m.key && !topic) return
        const where = topic ? { message_thread_id: topic.thread } : {}
        // The General topic's list: one message, kept up to date.
        if (m.general && store.get(K.general)) {
          try {
            await api()('editMessageText', { chat_id: chatId(), message_id: Number(store.get(K.general)), text: m.html, parse_mode: 'HTML', link_preview_options: { is_disabled: true } })
            return
          } catch (e) {
            if (e instanceof TelegramError && /not modified/i.test(e.message)) return
            if (!(e instanceof TelegramError) || e.code === 429 || e.code === 0) throw e
            // Deleted, too old: a new one.
          }
        }
        const params = { chat_id: chatId(), ...where, text: m.html, parse_mode: 'HTML', link_preview_options: { is_disabled: true }, ...(m.replyMarkup ? { reply_markup: m.replyMarkup } : {}) }
        let sent: { message_id?: number }
        try {
          sent = (await api()('sendMessage', params)) as { message_id?: number }
        } catch (e) {
          // HTML Telegram won't read (Markdown it misread): the same words, plain.
          if (!isParseError(e)) throw e
          const { parse_mode: _drop, ...plain } = params
          sent = (await api()('sendMessage', { ...plain, text: htmlToPlain(m.html) })) as { message_id?: number }
        }
        if (m.general && sent.message_id) store.set(K.general, String(sent.message_id))
        if (error) setError('')
        return
      } catch (e) {
        if (e instanceof TelegramError && e.code === 429) {
          await sleep(Math.max(1, e.retryAfter) * 1000)
          continue
        }
        // Its topic was deleted in Telegram: made again, once.
        if (m.key && isGoneTopic(e) && attempt === 0) {
          store.dropTopic(m.key)
          continue
        }
        if (isNotForum(e)) return setError('forum')
        if (isNoRights(e)) return setError('rights')
        if (e instanceof TelegramError && (e.code === 401 || e.code === 404)) return setError('token')
        if (e instanceof TelegramError && e.code !== 0) {
          log(`[telegram] ${e.code} ${e.message}`)
          return
        }
        // No network: it waits, longer each time, and goes when it's back.
        setError('network')
        await sleep(Math.min(60_000, 2000 * 2 ** Math.min(attempt, 5)))
        if (!active()) return
      }
    }
  }

  /** Send what waits, one message at a time; while it runs, its promise (resolved once the queue is empty). */
  function drain(): Promise<void> {
    draining ??= sendAll().finally(() => (draining = null))
    return draining
  }

  async function sendAll(): Promise<void> {
    while (queue.length && active()) {
      const m = queue.shift() as Outgoing
      // What waits for the same topic goes with it, while it fits in one message.
      while (!m.general && !m.replyMarkup && queue[0] && queue[0].key === m.key && !queue[0].general && !queue[0].replyMarkup && m.html.length + 2 + queue[0].html.length <= 4096)
        m.html += `\n\n${(queue.shift() as Outgoing).html}`
      try {
        await sendOne(m)
      } catch (e) {
        log(`[telegram] send: ${e instanceof Error ? e.message : String(e)}`)
      }
      await sleep(spacing)
    }
  }

  // ── What the sessions say ──

  /** Words from the phone, so the chat's echo of them isn't sent back. */
  const fromPhoneSeen = (key: string, text: string): boolean => {
    const now = Date.now()
    const list = (fromPhone.get(key) ?? []).filter((x) => now - x.at < ECHO_MS)
    const i = list.findIndex((x) => x.text === text.trim())
    if (i >= 0) list.splice(i, 1)
    fromPhone.set(key, list)
    return i >= 0
  }

  /**
   * A record of a chat (main/chat.ts), as the screen gets it: the person's words on the Mac go to the topic at once;
   * the turn is counted, and at its end what the session said goes, with one line for the work.
   */
  function onRecord(key: string, r: ChatRecord): void {
    if (!active()) return
    // The text streaming in, the subagents' own lines: the chat's business, not the phone's.
    if (r.type === 'stream_event' || r.type === 'jarvis' || r.parent_tool_use_id) return
    if (r.type !== 'user' && r.type !== 'assistant' && r.type !== 'result') return
    const turn = turns.get(key) ?? newChat()
    turns.set(key, turn)
    const before = turn.items.length
    reduceChat(turn, r)
    for (const item of turn.items.slice(before)) {
      if (item.kind !== 'you' || fromPhoneSeen(key, item.text)) continue
      const images = item.images.length ? ` ${t('telegram.images', { count: item.images.length })}` : ''
      post(key, `**${t('telegram.fromMac')}** ${item.text}${images}`)
    }
    if (r.type !== 'result') return
    turns.delete(key)
    const work = workSummary(turn.items)
    const said = r.subtype === 'success' || r.subtype === undefined ? String(r.result ?? '').trim() : t('telegram.turnStopped')
    if (!said && !work) return
    post(key, [work && `_✓ ${work}_`, said].filter(Boolean).join('\n\n'))
  }

  /** Something only the Mac can do, for a session: one line in its topic. */
  function toMac(session: string, what: string): void {
    const c = deps.conversations().find((x) => x.session === session)
    if (c) post(c.key, `**${t('telegram.onMac')}** ${what}`)
  }

  // ── What the phone says ──

  /** A short answer, plain, where the message was written. */
  async function reply(m: NonNullable<Update['message']>, text: string): Promise<void> {
    await api()('sendMessage', { chat_id: m.chat.id, ...(m.is_topic_message && m.message_thread_id ? { message_thread_id: m.message_thread_id } : {}), text }).catch(() => undefined)
  }

  async function handleUpdate(u: Update): Promise<void> {
    // Slice 2: `u.callback_query` (a question's button) lands here, from the bound group and person only.
    const m = u.message
    if (!m || m.from?.is_bot) return
    const from = String(m.from?.id ?? '')
    if (!paired()) {
      // Before pairing, one message only: `/start <code>`, the code the settings show.
      const code = store.get(K.code)
      const asked = /^\/start(?:@\w+)?\s+(\S+)\s*$/.exec(m.text ?? '')?.[1]?.toUpperCase()
      if (!code || asked !== code || !from) return
      if (m.chat.type !== 'supergroup' && m.chat.type !== 'group') {
        await reply(m, t('telegram.needGroup'))
        return
      }
      store.set(K.chat, String(m.chat.id))
      store.set(K.user, from)
      store.set(K.group, m.chat.title ?? '')
      store.set(K.forum, m.chat.is_forum === true ? '1' : '0')
      store.set(K.code, '')
      store.set(K.generalText, '')
      store.set(K.general, '')
      error = m.chat.is_forum ? '' : 'forum'
      changed()
      await reply(m, m.chat.is_forum ? t('telegram.paired') : t('telegram.pairedNoForum'))
      general(true)
      return
    }
    // Paired: only the group, only its person.
    if (String(m.chat.id) !== store.get(K.chat) || from !== store.get(K.user)) return
    // Topics turned on (or off) since: Telegram says it in every message.
    const forum = m.chat.is_forum === true ? '1' : '0'
    if (forum !== store.get(K.forum)) {
      store.set(K.forum, forum)
      error = forum === '1' ? (error === 'forum' ? '' : error) : 'forum'
      changed()
    }
    const thread = m.is_topic_message ? m.message_thread_id : undefined
    const topic = thread ? store.topics().find((x) => x.thread === thread) : undefined
    // The General topic, or one Jarvis didn't make: the help and the missions.
    if (!topic) {
      general(true)
      return
    }
    if (!m.text?.trim()) {
      await reply(m, t('telegram.textOnly'))
      return
    }
    const list = fromPhone.get(topic.key) ?? []
    list.push({ text: m.text.trim(), at: Date.now() })
    fromPhone.set(topic.key, list)
    let ok = false
    try {
      ok = await deps.send(topic.key, m.text)
    } catch (e) {
      log(`[telegram] send: ${e instanceof Error ? e.message : String(e)}`)
    }
    if (ok) await api()('setMessageReaction', { chat_id: chatId(), message_id: m.message_id, reaction: [{ type: 'emoji', emoji: '👀' }] }).catch(() => undefined)
    else {
      fromPhoneSeen(topic.key, m.text)
      await reply(m, t('telegram.notDelivered'))
    }
  }

  /** One round of `getUpdates`: what arrived, read in order, the offset kept after each. */
  async function pollOnce(signal?: AbortSignal): Promise<void> {
    const offset = Number(store.get(K.offset) || 0)
    const updates = (await api()('getUpdates', { ...(offset ? { offset } : {}), timeout: 25, allowed_updates: UPDATES }, signal)) as Update[]
    if (error === 'network' || error === 'token') setError('')
    for (const u of updates) {
      try {
        await handleUpdate(u)
      } catch (e) {
        log(`[telegram] update: ${e instanceof Error ? e.message : String(e)}`)
      }
      store.set(K.offset, String(u.update_id + 1))
    }
  }

  /** It listens while switched on with a token — paired, or waiting for its code. */
  const listening = (): boolean => on() && tokenOf() !== '' && error !== 'token'

  async function loop(): Promise<void> {
    let backoff = 1000
    while (!stopped) {
      if (!listening()) {
        await new Promise<void>((r) => (wake = r))
        continue
      }
      poll = new AbortController()
      try {
        await pollOnce(poll.signal)
        backoff = 1000
      } catch (e) {
        if (poll.signal.aborted) continue
        if (e instanceof TelegramError && (e.code === 401 || e.code === 404)) {
          setError('token')
          continue
        }
        // Another reader of the same bot (a webhook set elsewhere): Telegram says 409, it waits.
        if (!(e instanceof TelegramError) || e.code === 0) setError('network')
        else log(`[telegram] getUpdates: ${e.code} ${e.message}`)
        await sleep(e instanceof TelegramError && e.retryAfter ? e.retryAfter * 1000 : backoff)
        backoff = Math.min(60_000, backoff * 2)
      } finally {
        poll = null
      }
    }
  }

  // ── The topics, kept in step with the missions ──

  /** The General topic: one line of help, and the missions with where they stand. */
  function generalText(): string {
    const missions = deps.conversations().filter((c) => c.mission && c.mission.status !== 'done')
    const lines = missions.map((c) => `• ${c.projectName} · ${c.title} — ${t(`telegram.state.${c.mission?.status ?? 'discussion'}` as 'telegram.state.running')}`)
    return [t('telegram.help'), '', lines.length ? `**${t('telegram.missions')}**` : t('telegram.noMission'), ...lines].join('\n')
  }

  /** Posted when it changed — or anew (`fresh`), when the person writes in General. */
  function general(fresh = false): void {
    if (!active()) return
    const text = generalText()
    if (!fresh && text === store.get(K.generalText)) return
    store.set(K.generalText, text)
    if (fresh) store.set(K.general, '')
    for (const html of telegramChunks(text)) queue.push({ key: null, html, general: true })
    void drain()
  }

  /** What only the Mac can do, told once each (the ids kept, so a restart doesn't tell them again). */
  function tellMacTodos(): void {
    const todos = deps.macTodos?.() ?? []
    if (!todos.length) return
    let told: string[] = []
    try {
      told = JSON.parse(store.get(K.told) || '[]') as string[]
    } catch {
      told = []
    }
    const fresh = todos.filter((x) => !told.includes(x.id))
    if (!fresh.length) return
    for (const x of fresh) toMac(x.session, x.text)
    store.set(K.told, JSON.stringify([...told, ...fresh.map((x) => x.id)].slice(-300)))
  }

  /**
   * Every little while: a topic for each conversation at work (its chat open, or its mission running), a done
   * mission's topic closed, the General list kept current, and what waits on the Mac told.
   */
  async function tick(): Promise<void> {
    if (!active()) return
    try {
      const conversations = deps.conversations()
      for (const c of conversations) {
        const topic = store.topics().find((x) => x.key === c.key)
        if (!topic && (c.live || c.mission?.status === 'running') && c.mission?.status !== 'done') await topicOf(c.key)
        if (topic && !topic.closed && c.mission?.status === 'done') {
          await api()('closeForumTopic', { chat_id: chatId(), message_thread_id: topic.thread }).catch(() => undefined)
          store.saveTopic({ ...topic, closed: true })
        }
      }
      general()
      tellMacTodos()
      if (error === 'forum' || error === 'rights') setError('')
    } catch (e) {
      if (isNotForum(e)) setError('forum')
      else if (isNoRights(e)) setError('rights')
      else if (e instanceof TelegramError && e.code === 0) setError('network')
      else log(`[telegram] tick: ${e instanceof Error ? e.message : String(e)}`)
    }
  }

  function start(): void {
    if (!stopped) return
    stopped = false
    if (on() && !paired() && !store.get(K.code)) store.set(K.code, pairingCode())
    void loop()
  }

  function stop(): void {
    stopped = true
    kick()
  }

  return { status, setToken, setOn, unlink, post, onRecord, toMac, tick, start, stop, pollOnce, handleUpdate, drain, queued: () => queue.length }
}
