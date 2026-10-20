import { query, type Query, type SDKUserMessage, type Options } from '@anthropic-ai/claude-agent-sdk'
import { accountEnv, activeAccount } from './claudeAccounts.js'
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { redactDeep } from '../shared/redact.js'
import type { ChatRecord } from '../shared/chat.js'
import type { Effort, ModelChoice } from '../shared/models.js'
import { transcriptPath } from './transcript.js'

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
  /** one subagent type per phase (shared/models.ts) */
  agents: Record<string, { description: string; prompt: string; model: string; effort?: Effort }>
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
  onRecord: (r: ChatRecord) => void
  onExit: () => void
}

const live = new Map<string, Live>()

/** The `claude` the terminal runs: the person's own install, with their login. */
let claudeBin = ''
function claudePath(): string {
  if (claudeBin) return claudeBin
  try {
    claudeBin = execFileSync('/usr/bin/which', ['claude'], { encoding: 'utf8', env: process.env }).trim()
  } catch {
    claudeBin = ''
  }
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
async function askSilently<T>(account: string | undefined, ask: (q: Query) => Promise<T>): Promise<T> {
  const bin = claudePath()
  const silent: AsyncIterable<SDKUserMessage> = { async *[Symbol.asyncIterator]() { await new Promise(() => {}) } }
  const q = query({ prompt: silent, options: { cwd: process.env.HOME, env: { ...(process.env as Record<string, string>), ...accountEnv(account) }, ...(bin ? { pathToClaudeCodeExecutable: bin } : {}) } })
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

/** One window of the Claude plan, as the usage endpoint gives it (`/usage`): its share used, when it resets. */
export type PlanWindow = { kind: string; label: string; percent: number; resetsAt: string | null; severity: string }

const plans = new Map<string, { at: number; list: PlanWindow[] }>()

/**
 * The Claude plan's windows — the session's five hours, the week, a model's own week (Fable) — for
 * the footer (Theo, 2026-10-14, after Orca). Read through the SDK, the way `/usage` reads them, without
 * Jarvis touching the account's token; kept a minute. EXPERIMENTAL in the SDK: a failure gives the last
 * reading, or nothing.
 */
// One reading at a time per account: the footer (10 s) and the accounts menu ask meanwhile get the same.
const planAsked = new Map<string, Promise<PlanWindow[]>>()
export function planUsage(account = activeAccount()): Promise<PlanWindow[]> {
  const plan = plans.get(account)
  if (plan && Date.now() - plan.at < 60_000) return Promise.resolve(plan.list)
  const asked = planAsked.get(account)
  if (asked) return asked
  // Its declared type lags what it sends: the server's rows (`limits`) are read as they come.
  type Row = { kind: string; percent: number; resets_at: string | null; severity: string; scope?: { model?: { display_name: string } | null; surface?: { display_name: string } | null } | null }
  const reading = askSilently(account, (q) => q.usage_EXPERIMENTAL_MAY_CHANGE_DO_NOT_RELY_ON_THIS_API_YET({ skipBehaviors: true }))
    .then((answer) => {
      const u = answer as unknown as { rate_limits?: { limits?: Row[] | null } | null }
      return (u.rate_limits?.limits ?? []).map((l) => ({
        kind: l.kind,
        label: l.scope?.model?.display_name ?? l.scope?.surface?.display_name ?? l.kind,
        percent: l.percent,
        resetsAt: l.resets_at,
        severity: l.severity,
      }))
    })
    // A failure keeps the last reading and waits its minute too, rather than asking again at once.
    .catch(() => plans.get(account)?.list ?? [])
    .then((list) => {
      plans.set(account, { at: Date.now(), list })
      return list
    })
    .finally(() => planAsked.delete(account))
  planAsked.set(account, reading)
  return reading
}

/** Register a chat. Nothing runs until its first message. */
export function open(key: string, spec: ChatSpec, onRecord: (r: ChatRecord) => void, onExit: () => void): void {
  const was = live.get(key)
  if (was?.q) was.q.close()
  live.set(key, { spec, q: null, push: null, busy: false, onRecord, onExit })
}

function start(key: string, c: Live): void {
  const box = inbox()
  const s = c.spec
  const bin = claudePath()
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
      settings: s.settingsPath,
      settingSources: ['project'],
      mcpServers: mcpServersOf(s.mcpConfigPath),
      strictMcpConfig: true,
      plugins: s.plugin ? [{ type: 'local', path: s.plugin }] : [],
      agents: s.agents,
      additionalDirectories: s.addDirs,
      permissionMode: 'bypassPermissions',
      allowDangerouslySkipPermissions: true,
      includePartialMessages: true,
      // The Claude account picked in the footer when the session (re)starts.
      env: { ...(process.env as Record<string, string>), ...accountEnv(), ...s.env },
    },
  })
  c.q = q
  c.push = box.push
  // From now on the conversation is on disk: a restart of the process resumes it.
  s.resuming = true
  void (async () => {
    try {
      for await (const m of q) {
        if (m.type === 'result') c.busy = false
        c.onRecord(redactDeep(m as unknown as ChatRecord, s.mask))
        if (m.type === 'result') c.onRecord({ type: 'jarvis', event: 'idle' })
      }
    } catch (e) {
      c.onRecord({ type: 'jarvis', event: 'error', text: e instanceof Error ? e.message : String(e) })
    } finally {
      // The process ended (closed, or crashed): the next message starts another, on the same conversation.
      if (live.get(key) === c) {
        c.q = null
        c.push = null
        c.busy = false
        c.onRecord({ type: 'jarvis', event: 'idle' })
      }
    }
  })()
}

/** Send a message: it starts the process, or joins the running turn. */
export function send(key: string, text: string, images: { mediaType: string; data: string }[] = []): boolean {
  const c = live.get(key)
  if (!c) return false
  if (!c.q) start(key, c)
  const content = [
    ...images.map((i) => ({ type: 'image' as const, source: { type: 'base64' as const, media_type: i.mediaType as 'image/png', data: i.data } })),
    ...(text.trim() ? [{ type: 'text' as const, text }] : []),
  ]
  // Sent while it works: queued by the session, read later — the screen says it waits.
  const queued = c.busy
  c.busy = true
  // The SDK doesn't echo what it's sent: the screen gets the message from here, under the uuid
  // the transcript will keep.
  const uuid = randomUUID()
  c.onRecord({ type: 'user', uuid, message: { role: 'user', content }, ...(queued ? { queued: true } : {}) })
  c.onRecord({ type: 'jarvis', event: 'busy' })
  c.push?.({ type: 'user', uuid, message: { role: 'user', content }, parent_tool_use_id: null, origin: { kind: 'human' } } as SDKUserMessage)
  return true
}

/** Stop the running turn; the conversation stays. */
export async function interrupt(key: string): Promise<void> {
  const c = live.get(key)
  if (c?.q) await c.q.interrupt().catch(() => undefined)
}

/** Close the chat: its process stops, its conversation stays on disk. */
export function close(key: string): void {
  const c = live.get(key)
  if (!c) return
  live.delete(key)
  c.q?.close()
  c.onExit()
}

export const isOpen = (key: string): boolean => live.has(key)
/** Its Claude Code process runs (it starts at the first message). */
export const isRunning = (key: string): boolean => live.get(key)?.q != null
export const isBusy = (key: string): boolean => live.get(key)?.busy ?? false
export const sessionOf = (key: string): string => live.get(key)?.spec.session ?? ''
export const keys = (): string[] => [...live.keys()]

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
    message: message ? { ...message, content } : undefined,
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
  const dir = join(path.replace(/\.jsonl$/, ''), 'subagents')
  try {
    for (const n of readdirSync(dir)) {
      if (!n.endsWith('.meta.json')) continue
      const meta = JSON.parse(readFileSync(join(dir, n), 'utf8')) as { toolUseId?: string }
      if (meta.toolUseId !== callId) continue
      const lines = readFileSync(join(dir, n.replace(/\.meta\.json$/, '.jsonl')), 'utf8').split('\n').filter(Boolean)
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
    }
  } catch {
    /* no subagents yet */
  }
  return []
}

/** The conversation so far, from its transcript: what the chat shows when it opens. */
export function history(session: string, mask: string[] = []): ChatRecord[] {
  const path = transcriptPath(session)
  if (!path) return []
  try {
    return redactDeep(
      readFileSync(path, 'utf8')
        .split('\n')
        .filter(Boolean)
        .map((l) => {
          try {
            return JSON.parse(l) as ChatRecord
          } catch {
            return null
          }
        })
        .filter((r): r is ChatRecord => r !== null)
        .filter((r) => r.type === 'user' || r.type === 'assistant' || r.type === 'system')
        .map(slim),
      mask,
    )
  } catch {
    return []
  }
}
