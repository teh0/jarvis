import { query, type ElicitationRequest, type ElicitationResult, type Query, type SDKUserMessage, type Options } from '@anthropic-ai/claude-agent-sdk'
import { interleave } from '../shared/inlineImages.js'
import { accountEnv } from './claudeAccounts.js'
import { markLost } from './claudeLogin.js'
import { alertsAfterRefusal, alertsAtStart, refusedToken, serverOfTool, type McpAlert } from '../shared/mcpAlerts.js'
import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { redactDeep } from '../shared/redact.js'
import type { ChatCommand, ChatRecord } from '../shared/chat.js'
import { thinkingOf, type Effort, type ModelChoice } from '../shared/models.js'
import { transcriptPath } from './transcript.js'
import { agentTranscriptOf } from './handBack.js'
import { closeRunTree, keepTurnFacts, runCallsOf, stopOrphanRuns, turnFactsOf } from './db.js'
import { runEndOf } from './runEnds.js'
import { which } from './tools.js'
import { treeSnapshot, turnChanges, type TreeSnapshot } from './repo.js'
import { elicitations } from './elicitations.js'
import { answersOf, callOf, fieldsOf, labelOf, siteOf, type ElicitAction, type ElicitValues, type Elicitation } from '../shared/elicitation.js'

/**
 * Jarvis in a chat (decision 024): the same Claude Code as the terminal, driven through the
 * Agent SDK. Same role, rights, tools, settings and hooks; the transcript on disk is the same
 * too, so a conversation goes from the chat to the terminal and back.
 *
 * The process starts at the first message, and stays to take the next ones: a message sent
 * while Jarvis works joins its turn.
 */

export type ChatSpec = {
  cwd: string
  session: string
  /** the conversation exists on disk: it continues */
  resuming: boolean
  role: string
  tools: string[]
  model: string
  /** '' for the model's own */
  effort: Effort | ''
  settingsPath: string
  /** the MCP config file Jarvis wrote for the session (`draft.mcpConfig`) */
  mcpConfigPath: string
  plugin: string | null
  addDirs: string[]
  env: Record<string, string>
  /** secret values never shown */
  mask: string[]
}

type Live = {
  spec: ChatSpec
  q: Query | null
  push: ((m: SDKUserMessage) => void) | null
  busy: boolean
  /**
   * Its work in the background — a subagent, a command, moved there or started there: the SDK's
   * `background_tasks_changed`, a level replaced whole at each change (2026-10-21: background work is
   * managed, and the AI can be spoken to while it works). Empty when its process (re)starts.
   */
  background: string[]
  /** The subagents the session itself waits on right now: their Agent calls, not yet answered. */
  waitingOn: Set<string>
  /** Each task of its process, by id: the Agent call that started it (main/runEnds.ts). */
  taskCalls: Map<string, string>
  /**
   * The turn under way, from your message to its result: the uuid of the message that began it, and the folder as git
   * saw it then (taken as the message leaves, in the background: my first edit comes seconds later). Its end is
   * counted against that snapshot and said to the screen as a `jarvis` record `turn` (shared/chat.ts, `turns`).
   */
  turn: { uuid: string; at: string; snapshot: TreeSnapshot | null } | null
  /**
   * What you sent while it worked and it hasn't read yet, by uuid: the records the screen got. A reading of the
   * conversation gives them again — the transcript has nothing of them until they're read (shared/chat.ts, `landWaiting`).
   */
  waiting: Map<string, ChatRecord>
  /** Its MCP servers as last replaced live (`setMcpServers`); null: those of its MCP file, as it started. */
  mcpNow: Record<string, unknown> | null
  /**
   * Its MCP servers' requests the person answered, as the screen got them (a `jarvis` record `elicited`): the transcript
   * has nothing of them, a reading of the conversation gives them again.
   */
  elicited: ChatRecord[]
  onRecord: (r: ChatRecord) => void
  onExit: () => void
}

const live = new Map<string, Live>()

/** The `claude` the terminal runs: the person's own install, with their login. */
let claudeBin = ''
export function claudePath(): string {
  if (claudeBin) return claudeBin
  claudeBin = which('claude')
  return claudeBin
}

/** Messages pushed one by one, read by the SDK as its prompt. */
function inbox(): { push: (m: SDKUserMessage) => void; stream: AsyncIterable<SDKUserMessage> } {
  const queue: SDKUserMessage[] = []
  let wake: (() => void) | null = null
  return {
    push: (m) => {
      queue.push(m)
      wake?.()
      wake = null
    },
    stream: {
      async *[Symbol.asyncIterator]() {
        for (;;) {
          while (queue.length) yield queue.shift() as SDKUserMessage
          await new Promise<void>((r) => (wake = r))
        }
      },
    },
  }
}

const mcpServersOf = (path: string): Options['mcpServers'] => {
  try {
    return JSON.parse(readFileSync(path, 'utf8')).mcpServers ?? {}
  } catch {
    return {}
  }
}

/**
 * One question to a Claude Code that receives no message (it costs nothing), closed once answered —
 * or after 20 s. Without that limit a slow answer (the usage endpoint, 2026-10-20) never closed its
 * process, and each later reading started another: 240 of them in four minutes, the Mac at a crawl.
 */
async function askSilently<T>(account: string | undefined, ask: (q: Query) => Promise<T>, more: Options = {}): Promise<T> {
  const bin = claudePath()
  const silent: AsyncIterable<SDKUserMessage> = { async *[Symbol.asyncIterator]() { await new Promise(() => {}) } }
  const q = query({ prompt: silent, options: { cwd: process.env.HOME, env: { ...(process.env as Record<string, string>), ...accountEnv(account) }, ...(bin ? { pathToClaudeCodeExecutable: bin } : {}), ...more } })
  let timer: NodeJS.Timeout | undefined
  try {
    return await Promise.race([
      ask(q),
      new Promise<never>((_, reject) => (timer = setTimeout(() => reject(new Error('timeout')), 20_000))),
    ])
  } finally {
    clearTimeout(timer)
    q.close()
  }
}

/** The models the account offers: asked once, then kept for the hour (a failure waits a minute). */
let models: { at: number; list: ModelChoice[] } | null = null
let modelsAsked: Promise<ModelChoice[]> | null = null
export function availableModels(): Promise<ModelChoice[]> {
  if (models && Date.now() - models.at < 3_600_000) return Promise.resolve(models.list)
  modelsAsked ??= askSilently(undefined, (q) => q.supportedModels())
    .then((all) => {
      const list = all
        .filter((m) => m.value !== 'default')
        .map((m) => ({ value: m.value, name: m.displayName, description: m.description, efforts: (m.supportedEffortLevels ?? []) as Effort[] }))
      models = { at: Date.now(), list }
      return list
    })
    .catch(() => {
      const list = models?.list ?? []
      models = { at: Date.now() - 3_600_000 + 60_000, list }
      return list
    })
    .finally(() => (modelsAsked = null))
  return modelsAsked
}

/**
 * The commands a conversation's `/` offers (Theo, 2026-12-10: « invoquer les skills avec un /<skill> », as in the
 * terminal): its session's own — the project's skills and Jarvis's —, asked of it when it runs, else of a silent one in
 * its folder with the same skills; kept ten minutes by folder.
 */
const commandsKept = new Map<string, { at: number; list: ChatCommand[] }>()
export async function commandsOf(key: string): Promise<ChatCommand[]> {
  const c = live.get(key)
  if (!c) return []
  const kept = commandsKept.get(c.spec.cwd)
  if (kept && Date.now() - kept.at < 600_000) return kept.list
  const ask = (q: Query): Promise<ChatCommand[]> => q.supportedCommands().then((l) => l.map((x) => ({ name: x.name, description: x.description, hint: x.argumentHint })))
  try {
    const list = await (c.q ? ask(c.q) : askSilently(undefined, ask, { cwd: c.spec.cwd, settingSources: ['project'], plugins: c.spec.plugin ? [{ type: 'local', path: c.spec.plugin }] : [] }))
    commandsKept.set(c.spec.cwd, { at: Date.now(), list })
    return list
  } catch {
    return kept?.list ?? []
  }
}

// ── A session's MCP servers in trouble (shared/mcpAlerts.ts) ─────────────
const mcpAlerts = new Map<string, McpAlert[]>()
let tellMcpAlerts: (key: string) => void = () => undefined
/** Who hears a session's alerts change: the windows. */
export const onMcpAlerts = (f: (key: string) => void): void => void (tellMcpAlerts = f)
export const mcpAlertsOf = (key: string): McpAlert[] => mcpAlerts.get(key) ?? []
function setMcpAlerts(key: string, next: McpAlert[]): void {
  if (JSON.stringify(next) === JSON.stringify(mcpAlertsOf(key))) return
  mcpAlerts.set(key, next)
  tellMcpAlerts(key)
}

/** Register a chat. Nothing runs until its first message. */
export function open(key: string, spec: ChatSpec, onRecord: (r: ChatRecord) => void, onExit: () => void): void {
  const was = live.get(key)
  if (was?.q) was.q.close()
  live.set(key, { spec, q: null, push: null, busy: false, background: [], waitingOn: new Set(), taskCalls: new Map(), turn: null, waiting: new Map(), mcpNow: null, elicited: was?.elicited ?? [], onRecord, onExit })
}

// ── Its MCP servers asking the person (shared/elicitation.ts) ────────────
let tellElicitations: () => void = () => undefined
/** Who hears the requests waiting change: the windows. */
export const onElicitations = (f: () => void): void => void (tellElicitations = f)
const asked = elicitations(() => tellElicitations())
/** The requests waiting on the person, every chat's. */
export const elicitationsNow = (): Elicitation[] => asked.list()
/** The person's answer on a request's card: false when it no longer waits, or its form isn't filled. */
export const answerElicitation = (id: number, action: ElicitAction, values: ElicitValues = {}): boolean => asked.answer(id, action, values)

/**
 * An MCP server asks the person something in its tool (Supabase before a destructive statement): a card in the
 * conversation, and the server waits for its answer — without this Claude Code declined it, silently. `open`: its MCP
 * calls not yet answered, the last of that server's being the one that asks. Answered, it folds in the thread there.
 */
/** An MCP call not yet answered: its server, its tool, what it was given. */
type OpenCall = { server: string; tool: string; input: unknown }

async function elicit(key: string, c: Live, req: ElicitationRequest, signal: AbortSignal, open: Map<string, OpenCall>): Promise<ElicitationResult> {
  // Claude Code names a server's tools by its name, other characters made `_`.
  const tooled = req.serverName.replace(/[^a-zA-Z0-9_-]/g, '_')
  const [call, made] = [...open].filter(([, o]) => o.server === tooled).at(-1) ?? ['', null]
  const conf = mcpServersNow(key)[req.serverName] as { url?: unknown } | undefined
  const shown = made ? callOf(made.tool, made.input) : null
  const result = await asked.ask({ key, session: c.spec.session, site: siteOf(String(conf?.url ?? '')) }, req, signal, shown && redactDeep(shown, c.spec.mask))
  // Withdrawn, or the conversation stopped: nothing was answered.
  if (signal.aborted || result.action === 'cancel') return result
  const r = redactDeep(
    {
      type: 'jarvis',
      event: 'elicited',
      uuid: `elicit-${randomUUID()}`,
      timestamp: new Date().toISOString(),
      call,
      server: req.serverName,
      label: labelOf(req.serverName, req.displayName),
      title: req.title ?? '',
      message: req.message ?? '',
      action: result.action,
      content: result.content ?? {},
      answers: answersOf(req.mode === 'url' ? [] : fieldsOf(req.requestedSchema), result.content ?? {}),
    } as ChatRecord,
    c.spec.mask,
  )
  c.elicited.push(r)
  c.onRecord(r)
  return result
}

function start(key: string, c: Live): void {
  const box = inbox()
  const s = c.spec
  const bin = claudePath()
  // Its MCP tools called, by call: the server a refusal comes from (shared/mcpAlerts.ts); and those not yet answered,
  // the one a server's request comes from.
  const mcpCalls = new Map<string, string>()
  const openMcp = new Map<string, OpenCall>()
  const thinking = thinkingOf(s.model)
  const q = query({
    prompt: box.stream,
    options: {
      cwd: s.cwd,
      ...(s.resuming ? { resume: s.session } : { sessionId: s.session }),
      ...(bin ? { pathToClaudeCodeExecutable: bin } : {}),
      systemPrompt: { type: 'preset', preset: 'claude_code', append: s.role },
      allowedTools: s.tools,
      model: s.model,
      ...(s.effort ? { effort: s.effort } : {}),
      // Its thought in words, seen live in the thread (shared/models.ts, `thinkingOf`).
      ...(thinking ? { thinking } : {}),
      settings: s.settingsPath,
      settingSources: ['project'],
      mcpServers: mcpServersOf(s.mcpConfigPath),
      strictMcpConfig: true,
      plugins: s.plugin ? [{ type: 'local', path: s.plugin }] : [],
      additionalDirectories: s.addDirs,
      permissionMode: 'bypassPermissions',
      allowDangerouslySkipPermissions: true,
      includePartialMessages: true,
      // The person's own Chrome, through the Claude in Chrome extension, when they ask for it (Theo, 2026-11-26:
      // « prends le contrôle de ma fenêtre Chrome directement »): its tools, `mcp__claude-in-chrome__*`.
      extraArgs: { chrome: null },
      onElicitation: (req, { signal }) => elicit(key, c, req, signal, openMcp),
      // The Claude account picked in the footer when the session (re)starts.
      env: { ...(process.env as Record<string, string>), ...accountEnv(), ...s.env },
    },
  })
  c.q = q
  c.push = box.push
  c.mcpNow = null
  // A session resumed in a new process: the agents its old process had running died with it — the screen is told so.
  if (s.resuming) {
    const died = safeCalls(s.session, false)
    stopOrphanRuns(s.session, new Date().toISOString())
    for (const run of died) c.onRecord(endedQuietly(run.id, 'stopped'))
  }
  // From now on the conversation is on disk: a restart of the process resumes it.
  s.resuming = true
  void (async () => {
    try {
      for await (const m of q) {
        // Claude refused the account: Jarvis is down until the person logs back in (main/claudeLogin.ts).
        if (m.type === 'assistant' && m.error === 'authentication_failed') markLost()
        // Its MCP servers: those its start could not plug in, then any whose tool is refused for its token.
        if (m.type === 'system' && m.subtype === 'init') setMcpAlerts(key, alertsAtStart(mcpAlertsOf(key), m.mcp_servers ?? []))
        // A URL request its server says is done: its card leaves, accepted.
        if (m.type === 'system' && m.subtype === 'elicitation_complete') asked.completed(m.mcp_server_name, m.elicitation_id)
        const said = m as { type: string; message?: { content?: unknown } }
        if ((said.type === 'assistant' || said.type === 'user') && Array.isArray(said.message?.content))
          for (const b of said.message.content as { type?: string; id?: string; name?: string; input?: unknown; tool_use_id?: string; is_error?: boolean; content?: unknown }[]) {
            if (b.type === 'tool_use' && b.id && serverOfTool(b.name ?? '')) {
              mcpCalls.set(b.id, serverOfTool(b.name ?? ''))
              openMcp.set(b.id, { server: serverOfTool(b.name ?? ''), tool: b.name ?? '', input: b.input })
            }
            if (b.type === 'tool_result' && b.tool_use_id) openMcp.delete(b.tool_use_id)
            const server = b.type === 'tool_result' && b.is_error && b.tool_use_id ? mcpCalls.get(b.tool_use_id) : undefined
            if (server && refusedToken(typeof b.content === 'string' ? b.content : JSON.stringify(b.content ?? ''))) setMcpAlerts(key, alertsAfterRefusal(mcpAlertsOf(key), server))
          }
        // A message it took from its queue: read, it waits no more (shared/chat.ts, `landWaiting`, says how it's known).
        const life = m as { type: string; command_uuid?: string; state?: string }
        if (life.type === 'command_lifecycle' && life.command_uuid && life.state !== 'queued') c.waiting.delete(life.command_uuid)
        if (m.type === 'result') {
          c.busy = false
          // The screen puts what still waits in the thread at the turn's end: so does a reading.
          c.waiting.clear()
          // The turn ends: what it changed, by git's count.
          const turn = c.turn
          c.turn = null
          if (turn) void closeTurn(c, turn)
        }
        // The session's own subagent calls, opened and answered (theirs inside a subagent are its business).
        const msg = m as { type: string; parent_tool_use_id?: string | null; message?: { content?: unknown } }
        if (!msg.parent_tool_use_id && Array.isArray(msg.message?.content))
          for (const b of msg.message.content as { type?: string; id?: string; name?: string; tool_use_id?: string; is_error?: boolean; content?: unknown }[]) {
            if (msg.type === 'assistant' && b.type === 'tool_use' && (b.name === 'Agent' || b.name === 'Task') && b.id) c.waitingOn.add(b.id)
            if (msg.type === 'user' && b.type === 'tool_result' && b.tool_use_id) {
              // A subagent's answer: it ended — unless it was only moved to the background, which ends later (below).
              if (c.waitingOn.has(b.tool_use_id)) {
                const text = typeof b.content === 'string' ? b.content : JSON.stringify(b.content ?? '')
                if (!/Async agent launched/i.test(text))
                  closeRunTree(b.tool_use_id, new Date().toISOString(), /interrupt/i.test(text) ? 'stopped' : b.is_error ? 'failed' : 'done', text)
              }
              c.waitingOn.delete(b.tool_use_id)
            }
          }
        const sys = m as { type: string; subtype?: string; tasks?: { task_id: string; ambient?: boolean }[]; state?: string }
        // A background subagent's end, as the SDK tells it: stopped (by the person or its brain), failed, or done.
        const ended = runEndOf(m, c.taskCalls)
        if (ended) {
          closeRunTree(ended.call, new Date().toISOString(), ended.outcome)
          for (const [task, call] of c.taskCalls) if (call === ended.call) c.taskCalls.delete(task)
        }
        // What runs in the background, as the SDK says it: not the watchers it keeps for itself.
        if (sys.type === 'system' && sys.subtype === 'background_tasks_changed') c.background = (sys.tasks ?? []).filter((t) => !t.ambient).map((t) => t.task_id)
        // A turn that starts by itself — a background task came back and the session goes on: it works again.
        if (sys.type === 'system' && sys.subtype === 'session_state_changed' && sys.state === 'running' && !c.busy) {
          c.busy = true
          c.onRecord({ type: 'jarvis', event: 'busy' })
        }
        // The SDK's messages carry no time; the transcript's do: stamped as they arrive, a message tells when it was said.
        c.onRecord({ timestamp: new Date().toISOString(), ...redactDeep(m as unknown as ChatRecord, s.mask) })
        if (m.type === 'result') c.onRecord({ type: 'jarvis', event: 'idle' })
      }
    } catch (e) {
      c.onRecord({ type: 'jarvis', event: 'error', text: e instanceof Error ? e.message : String(e) })
    } finally {
      // The process ended (closed, or crashed): what it had running ended with it — unless another process
      // already carries the conversation on.
      if (![...live.values()].some((o) => o.q && o.q !== q && o.spec.session === s.session)) stopOrphanRuns(s.session, new Date().toISOString())
      // The next message starts another, on the same conversation — unless one already did.
      if (live.get(key) === c && c.q === q) {
        stoppedOnScreen(c)
        asked.dropOf(key)
        c.q = null
        c.push = null
        c.busy = false
        c.background = []
        c.waitingOn.clear()
        c.taskCalls.clear()
        c.turn = null
        c.waiting.clear()
        // Its process gone, nothing runs in the background any more: the screen forgets what waited.
        c.onRecord({ type: 'system', subtype: 'background_tasks_changed', tasks: [] })
        c.onRecord({ type: 'jarvis', event: 'idle' })
      }
    }
  })()
}

/**
 * A turn ended: the folder against the HEAD it began on — what I committed meanwhile still counts —, less what the
 * folder already had, kept in the base and said to the screen. Nothing without a snapshot (no repo, or git too slow).
 */
async function closeTurn(c: Live, turn: NonNullable<Live['turn']>): Promise<void> {
  if (!turn.snapshot) return
  const after = await treeSnapshot(c.spec.cwd, turn.snapshot.head)
  if (!after) return
  const files = turnChanges(turn.snapshot.files, after.files)
  const facts = { uuid: turn.uuid, session: c.spec.session, at: turn.at, head: turn.snapshot.head, files }
  try {
    keepTurnFacts(facts)
  } catch {
    /* the screen still gets it */
  }
  c.onRecord(turnRecord(facts))
}

const turnRecord = (f: { uuid: string; at: string; head: string; files: unknown }): ChatRecord => ({ type: 'jarvis', event: 'turn', turn: f.uuid, at: f.at, head: f.head, files: f.files })

/** A conversation's turns as git counted them, as records for the reducer: read with its transcript. */
export function turnRecords(session: string): ChatRecord[] {
  try {
    return turnFactsOf(session).map(turnRecord)
  } catch {
    return []
  }
}

/**
 * Where a message goes instead of the chat's own process, while the conversation runs elsewhere — on the person's
 * phone (main/away.ts): true when it took it.
 */
let divert: (key: string, text: string) => boolean = () => false
export const divertTo = (f: (key: string, text: string) => boolean): void => void (divert = f)

/** Send a message: it starts the process, or joins the running turn. */
export function send(key: string, text: string, images: { mediaType: string; data: string }[] = []): boolean {
  const c = live.get(key)
  if (!c) return false
  if (divert(key, text)) return true
  if (!c.q) start(key, c)
  // Each image right after its tag in the words (`[Image 1]`, shared/inlineImages.ts), the untagged ones at the end:
  // the AI reads the screen where the person points to it.
  const image = (i: { mediaType: string; data: string }) => ({ type: 'image' as const, source: { type: 'base64' as const, media_type: i.mediaType as 'image/png', data: i.data } })
  const content = interleave(text, images.length).map((p) => ('image' in p ? image(images[p.image]) : { type: 'text' as const, text: p.text }))
  // Sent while it works: queued by the session, read at its next step — the screen shows it waiting above the box.
  const queued = c.busy
  const uuid = randomUUID()
  const at = new Date().toISOString()
  // A new turn: the folder as git sees it now, read in the background while the message goes.
  if (!queued) {
    const turn = { uuid, at, snapshot: null as TreeSnapshot | null }
    c.turn = turn
    void treeSnapshot(c.spec.cwd).then((snap) => {
      if (c.turn === turn) turn.snapshot = snap
    })
  }
  // …unless what holds it is a subagent it waits on: that one goes on in the background — the terminal's Ctrl+B,
  // for it alone —, the turn goes on and reads you now (2026-10-21: as in the terminal, the person keeps
  // talking while an agent runs in the background). Only the session's own subagents: never a command, never what a
  // subagent runs inside — moved, a subagent's own command stopped being waited for and its work went wrong.
  if (queued) for (const id of c.waitingOn) void c.q?.backgroundTasks(id).catch(() => undefined)
  c.busy = true
  // The SDK doesn't echo what it's sent: the screen gets the message from here, under the uuid
  // the transcript will keep.
  const said: ChatRecord = { type: 'user', uuid, timestamp: at, message: { role: 'user', content }, ...(queued ? { queued: true } : {}) }
  if (queued) c.waiting.set(uuid, said)
  c.onRecord(said)
  c.onRecord({ type: 'jarvis', event: 'busy' })
  c.push?.({ type: 'user', uuid, message: { role: 'user', content }, parent_tool_use_id: null, origin: { kind: 'human' } } as SDKUserMessage)
  return true
}

/** Stop one subagent or command of the session; its turn and the rest go on. */
export async function stopTask(key: string, taskId: string): Promise<void> {
  const c = live.get(key)
  if (c?.q) await c.q.stopTask(taskId).catch(() => undefined)
}

/**
 * Put in the background what the turn waits on (Claude Code's Ctrl+B): the command or the subagent `toolUseId` started,
 * else all of them. Each returns at once « running in the background », the turn goes on, and the task tells its end
 * later. False when nothing was put there.
 */
export async function toBackground(key: string, toolUseId?: string): Promise<boolean> {
  const c = live.get(key)
  if (!c?.q) return false
  return c.q.backgroundTasks(toolUseId || undefined).catch(() => false)
}

/** Stop the running turn; the conversation stays. */
/** The model a conversation runs on now, and its effort ('' for the model's own). */
export function modelOf(key: string): { model: string; effort: Effort | '' } | null {
  const c = live.get(key)
  return c ? { model: c.spec.model, effort: c.spec.effort } : null
}

/**
 * Another model or effort for a conversation (Theo, 2026-10-26, the composer of ChatGPT and Codex): from its next
 * answer when it runs, and for the process that resumes it.
 */
export async function setModel(key: string, model: string, effort: Effort | ''): Promise<void> {
  const c = live.get(key)
  if (!c) return
  c.spec = { ...c.spec, model, effort }
  if (!c.q) return
  await c.q.setModel(model).catch(() => undefined)
  await c.q.applyFlagSettings({ effortLevel: effort || null }).catch(() => undefined)
  // From Haiku to a model that thinks in words: its thought asked summarized from now on (`thinkingOf`); its budget as it was.
  if (thinkingOf(model)) await c.q.setMaxThinkingTokens(null, 'summarized').catch(() => undefined)
}

/** The key of the chat a Claude session runs in; '' when none runs here. */
export const keyOfSession = (session: string): string => [...live.entries()].find(([, c]) => c.q && c.spec.session === session)?.[0] ?? ''

/** The MCP servers a running chat has now: what was last applied live, else its MCP file. */
export const mcpServersNow = (key: string): Record<string, unknown> => {
  const c = live.get(key)
  return c ? (c.mcpNow ?? (mcpServersOf(c.spec.mcpConfigPath) as Record<string, unknown>)) : {}
}

/**
 * A running chat's MCP servers replaced, whole, while it runs (the SDK's `setMcpServers`: what isn't named is
 * disconnected, what is unchanged stays connected). Kept in memory only: a server filled with a secret never goes to
 * a file. Tried on 2026-11-11 against the SDK 0.3.296: the servers of `mcpServers` are `dynamic`, and a server passed
 * again unchanged is not restarted.
 */
export async function setMcpServers(key: string, servers: Record<string, unknown>): Promise<{ added: string[]; removed: string[]; errors: Record<string, string> }> {
  const c = live.get(key)
  if (!c?.q) throw new Error('the session is not running')
  const r = await c.q.setMcpServers(servers as Parameters<Query['setMcpServers']>[0])
  c.mcpNow = servers
  return r
}

/** A running chat's Claude Code process, for an MCP sign-in in it (main/mcpSignIn.ts); null when it doesn't run. */
export const queryOf = (key: string): Query | null => live.get(key)?.q ?? null

/** A server signed into: its alert leaves the conversation (its state is read again at the next start). */
export const clearMcpAlert = (key: string, server: string): void => setMcpAlerts(key, mcpAlertsOf(key).filter((a) => a.server !== server))

/**
 * A Claude Code with no message and only the given MCP servers, for an MCP sign-in outside any session (the MCP
 * pages): the caller closes it.
 */
export function bareQuery(cwd: string, mcpServers: Record<string, unknown>, env: Record<string, string>): Query {
  const bin = claudePath()
  const silent: AsyncIterable<SDKUserMessage> = { async *[Symbol.asyncIterator]() { await new Promise(() => {}) } }
  return query({
    prompt: silent,
    options: { cwd, env, mcpServers: mcpServers as Options['mcpServers'], strictMcpConfig: true, settingSources: [], ...(bin ? { pathToClaudeCodeExecutable: bin } : {}) },
  })
}

export async function interrupt(key: string): Promise<void> {
  const c = live.get(key)
  if (c?.q) await c.q.interrupt().catch(() => undefined)
}

/**
 * The tasks its process still had, told stopped to the screen as the SDK would have: a process that ends sends no
 * notification, and a subagent's card would show it working forever.
 */
function stoppedOnScreen(c: Live): void {
  for (const call of new Set(c.taskCalls.values()))
    c.onRecord({ type: 'system', subtype: 'task_notification', tool_use_id: call, status: 'stopped', timestamp: new Date().toISOString() })
  c.taskCalls.clear()
}

/**
 * Stop everything (2026-10-24: there was no way to stop the whole conversation):
 * its process ends — its turn, its subagents, their commands and its own in the background with it (see `close`) —,
 * its agents still marked running stop on the mission, and the chat stays open: the next message resumes the
 * conversation in a new process.
 */
export function halt(key: string): void {
  const c = live.get(key)
  if (!c?.q) return
  const q = c.q
  // Ready for the next message at once: the old process's loop, ending later, leaves a new one alone.
  c.q = null
  c.push = null
  c.busy = false
  c.background = []
  c.waitingOn.clear()
  c.turn = null
  c.waiting.clear()
  stoppedOnScreen(c)
  asked.dropOf(key)
  q.close()
  stopOrphanRuns(c.spec.session, new Date().toISOString())
  c.onRecord({ type: 'system', subtype: 'background_tasks_changed', tasks: [] })
  c.onRecord({ type: 'jarvis', event: 'idle' })
}

/**
 * Close the chat: its process stops, and with it everything it had started — its subagents run inside it, its
 * background commands are its children, closed with it (seen: a `sleep` in the background and a subagent's own
 * command gone with the process). Its agents still marked running stop on the mission. Its conversation stays on
 * disk.
 */
export function close(key: string): void {
  const c = live.get(key)
  if (!c) return
  live.delete(key)
  asked.dropOf(key)
  const running = c.q != null
  c.q?.close()
  if (running) stopOrphanRuns(c.spec.session, new Date().toISOString())
  c.onExit()
}

export const isOpen = (key: string): boolean => live.has(key)
/** Its Claude Code process runs (it starts at the first message). */
export const isRunning = (key: string): boolean => live.get(key)?.q != null
/** It answers, or something it started still runs in the background: either way, it works. */
export const isBusy = (key: string): boolean => {
  const c = live.get(key)
  return !!c && (c.busy || c.background.length > 0)
}
export const sessionOf = (key: string): string => live.get(key)?.spec.session ?? ''
/** How a chat's session is started: the same rights, tools and settings for a process outside the chat (main/away.ts). */
export const specOf = (key: string): ChatSpec | null => live.get(key)?.spec ?? null
/** A record to the screen, as its process would say it: for what runs the conversation elsewhere (main/away.ts). */
export const recordTo = (key: string, r: ChatRecord): void => live.get(key)?.onRecord(r)
/** What you sent while it worked and it hasn't read yet, as the screen got it: given again with a reading. */
export const waitingOf = (key: string): ChatRecord[] => [...(live.get(key)?.waiting.values() ?? [])]
/** Its MCP servers' requests answered, as the screen got them: given again with a reading. */
export const elicitedOf = (key: string): ChatRecord[] => live.get(key)?.elicited ?? []
export const keys = (): string[] => [...live.keys()]

const isQueuedCommand = (r: ChatRecord): boolean => r.type === 'attachment' && (r.attachment as { type?: string } | undefined)?.type === 'queued_command'

/** A transcript line, light enough for the screen: the message, a tool's answer cut to its start. */
const RESULT_CHARS = 4000
function slim(r: ChatRecord): ChatRecord {
  const message = r.message as { content?: unknown } | undefined
  const content = Array.isArray(message?.content)
    ? (message.content as Record<string, unknown>[]).map((b) => {
        if (b.type !== 'tool_result') return b
        const text = Array.isArray(b.content)
          ? (b.content as Record<string, unknown>[]).map((x) => (x.type === 'text' ? String(x.text ?? '') : '')).join('\n')
          : String(b.content ?? '')
        return { ...b, content: text.length > RESULT_CHARS ? `${text.slice(0, RESULT_CHARS)}…` : text }
      })
    : message?.content
  return {
    type: r.type,
    subtype: r.subtype,
    uuid: r.uuid,
    isSidechain: r.isSidechain,
    isMeta: r.isMeta,
    isCompactSummary: r.isCompactSummary,
    timestamp: r.timestamp,
    message: message ? { ...message, content } : undefined,
    // A message you sent while I worked, read mid-turn: the transcript keeps it so, where it was read.
    ...(isQueuedCommand(r) ? { attachment: r.attachment } : {}),
  }
}

/**
 * What a subagent did, from its own transcript (`<session>/subagents/agent-<id>.jsonl`, whose
 * `.meta.json` names the call that launched it): the chat shows it inside the subagent's card,
 * as it goes. Its lines are read as the conversation's own (not as a side chain).
 */
export function agentHistory(session: string, callId: string, mask: string[] = []): ChatRecord[] {
  const path = transcriptPath(session)
  if (!path) return []
  const file = agentTranscriptOf(join(path.replace(/\.jsonl$/, ''), 'subagents'), callId)
  if (!file) return []
  try {
    const lines = readFileSync(file, 'utf8').split('\n').filter(Boolean)
    return redactDeep(
      lines
        .map((l) => {
          try {
            return JSON.parse(l) as ChatRecord
          } catch {
            return null
          }
        })
        .filter((r): r is ChatRecord => r !== null && (r.type === 'user' || r.type === 'assistant'))
        .map((r) => ({ ...slim(r), isSidechain: false })),
      mask,
    )
  } catch {
    return []
  }
}

/** Transcript lines as the screen reads them: the conversation's messages, light, its secrets masked. */
export function transcriptRecords(lines: string[], mask: string[] = []): ChatRecord[] {
  return redactDeep(
    lines
      .filter(Boolean)
      .map((l) => {
        try {
          return JSON.parse(l) as ChatRecord
        } catch {
          return null
        }
      })
      .filter((r): r is ChatRecord => r !== null)
      .filter((r) => r.type === 'user' || r.type === 'assistant' || r.type === 'system' || isQueuedCommand(r))
      .map(slim),
    mask,
  )
}

const safeCalls = (session: string, ended: boolean): { id: string; outcome: string }[] => {
  try {
    return runCallsOf(session, ended)
  } catch {
    return []
  }
}

/** An agent that ended with no word in the transcript — its process died with it: off the screen's « at work », no line said. */
const endedQuietly = (call: string, outcome: string): ChatRecord => ({ type: 'system', subtype: 'task_notification', tool_use_id: call, status: outcome, quiet: true })

/**
 * The agents of a conversation whose run ended, for a reading: one launched in the background whose process died never
 * told its end in the transcript, and was shown at work for hours (Theo, 2026-12-15: « ce n'est pas ce que je vois »).
 */
export const endedAgentRecords = (session: string): ChatRecord[] => safeCalls(session, true).map((r) => endedQuietly(r.id, r.outcome))

/** The conversation so far, from its transcript: what the chat shows when it opens. */
export function history(session: string, mask: string[] = []): ChatRecord[] {
  const path = transcriptPath(session)
  if (!path) return []
  try {
    return transcriptRecords(readFileSync(path, 'utf8').split('\n'), mask)
  } catch {
    return []
  }
}
