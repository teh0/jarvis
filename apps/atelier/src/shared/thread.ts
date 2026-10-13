/**
 * What happens in a session, read from its transcript: who is working, and on
 * what. It's what a session's readable view lays out, and also what says how
 * many subagents are still working (the board state depends on it).
 *
 * Claude Code writes one event per line (JSONL). We don't depend on it: we
 * READ it, and anything we don't recognize is ignored. Nothing here knows a
 * workflow — Claude Code launches the subagents, whatever workflow asks it
 * to (decisions 010 and 011). The workflow sheet can only ENRICH the thread,
 * with optional markers.
 *
 * Read on Claude Code 2.1.287 (real transcripts, 2026-10-10):
 * - a subagent starts through an `Agent` tool call (formerly `Task`);
 * - launched in the background, its result arrives at once
 *   (`toolUseResult.isAsync`, with its `agentId`), and its end arrives later as
 *   a `<task-notification>`, first as a `queue-operation` then as a user
 *   message; it carries its duration and tokens;
 * - launched in the foreground, its end is the tool result itself;
 * - its transcript is separate: `<session>/subagents/agent-<agentId>.jsonl`,
 *   with a `.meta.json` naming the call that launched it (`toolUseId`). Its
 *   lines carry `isSidechain` and `agentId`;
 * - when a session restarts (`SessionStart` hook), earlier subagents died
 *   with the old process, without a notification.
 */

import { t } from './i18n/index.js'
import { countDistinct, stripCodeBlocks } from './progress.js'

/** A marker from the workflow sheet: a line matching `pattern` becomes an event. */
export type Marker = { pattern: string; label: string }

/**
 * A workflow document, per the workflow sheet (the plan, the spec…): a written
 * path matching `pattern` (one `*` per segment) becomes a `document` event.
 * `countPattern`, optional, counts its tasks in what is written (group 1,
 * distinct values, outside code blocks).
 */
export type WorkflowDocument = { pattern: string; label: string; countPattern?: string }

export type EventKind =
  | 'skill'
  | 'launched'
  | 'finished'
  | 'bash'
  | 'wrote'
  | 'commit'
  | 'question'
  | 'text'
  | 'marker'
  /** the answer to a question, when the transcript carries it */
  | 'answer'
  /** the result of a test command (`ok`: no visible failure) */
  | 'test'
  /** a workflow sheet document written (spec, plan…) */
  | 'document'
  /** the demo: its verification plan (`n` = 0, `stepCount`), then each reported step */
  | 'verification'
  /** Jarvis handed the ticket session a step (« Étape : Relecture… », decision 021): `text` is its name */
  | 'stage'
  /** what an agent is doing right now, in words (« lit cart.js », « écrit le plan »): the live view only */
  | 'activity'

/** One line of the thread. */
export type ThreadEvent = {
  /** ISO timestamp, the transcript's */
  at: string
  /** `main` for the session, `implement·1` for a subagent */
  agent: string
  kind: EventKind
  text: string
  /** the marker's or document's label */
  label?: string
  /** the tool call: the one that launches a subagent, or asks a question */
  callId?: string
  /** a launched subagent: its type, its model, its task */
  agentType?: string
  model?: string
  description?: string
  /** a finished subagent: its duration (ms), its tokens, and its outcome if it didn't finish normally */
  duration?: number | null
  tokens?: number | null
  status?: string
  /** a commit: its short hash */
  hash?: string
  /** a test command: no visible failure in its output */
  ok?: boolean
  /** a finished subagent: the first line of its answer (a review's verdict, a demo's outcome) */
  result?: string
  /** a demo step: its number (0 for the plan); its outcome is in `status` */
  n?: number
  /** the verification plan: its number of steps */
  stepCount?: number
  /** a document: its path, and its tasks when the workflow sheet can count them */
  path?: string
  taskCount?: number
}

/** A launched subagent, keyed by the id of the call that launched it. */
export type LaunchedAgent = {
  /** the `Agent` tool call's id */
  callId: string
  /** the id Claude Code gives it (`agentId`), known at launch when in the background */
  agent: string | null
  /** its name in the thread */
  name: string
  finished: boolean
}

/** A session's reading state, advancing line by line. */
export type ThreadState = {
  launched: Map<string, LaunchedAgent>
  /** a subagent's name, by `agentId` */
  names: Map<string, string>
  /** how many subagents of each type, to number them */
  counts: Map<string, number>
  /** running Bash commands, by call, to read their output */
  bash: Map<string, string>
  /** markers already shown: a rewritten line doesn't come back */
  seen: Set<string>
  /** the root of written paths (the worktree) */
  root: string
  /** the session this one continues in after a compaction (`continued-in`) */
  continuedIn: string | null
  /** questions asked, by call, to recognize their answer */
  questions: Set<string>
  /** the workflow sheet's documents to recognize in what gets written */
  documents: WorkflowDocument[]
}

export const newThreadState = (root = ''): ThreadState => ({
  launched: new Map(),
  names: new Map(),
  counts: new Map(),
  bash: new Map(),
  seen: new Set(),
  root,
  continuedIn: null,
  questions: new Set(),
  documents: [],
})

/** The tools a session launches a subagent with. */
/** A test runner's command line: npm/pnpm/yarn/bun test, vitest, jest, pytest, go test, flutter/dart test, node --test, a project's verify. */
const TEST_RUNNER =
  /\b(?:(?:npm|pnpm|yarn|bun)\s+(?:run\s+)?(?:test|verify)\b|npx\s+(?:vitest|jest)|vitest|jest|pytest|go\s+test|(?:flutter|dart)\s+test|node\s+--test|cargo\s+test|rspec|phpunit)/i

/** Jarvis's own tools, said in words in the live view. */
const ATELIER_ACTIVITIES: Record<string, 'ticketRead' | 'ticketWrite' | 'planWrite' | 'verdict' | 'demoSummary' | 'device' | 'preview'> = {
  ticket_read: 'ticketRead',
  ticket_write: 'ticketWrite',
  plan_write: 'planWrite',
  verdict: 'verdict',
  demo_summary: 'demoSummary',
  device: 'device',
  preview: 'preview',
}

const AGENT_TOOLS = new Set(['Agent', 'Task'])
const WRITE_TOOLS = new Set(['Write', 'Edit', 'MultiEdit', 'NotebookEdit'])
/** Subagent types that say nothing about what it does. */
const GENERIC_AGENT_TYPES = new Set(['', 'general-purpose', 'claude', 'agent', 'task'])

type JsonLine = Record<string, unknown>

const truncate = (s: string, n: number): string => (s.length > n ? `${s.slice(0, n - 1)}…` : s)
const firstLine = (s: string): string => s.split('\n').map((l) => l.trim()).find(Boolean) ?? ''

/** The text of a message content: a string, or `text` parts. */
function textOf(content: unknown): string {
  if (typeof content === 'string') return content
  if (!Array.isArray(content)) return ''
  return content
    .map((c) => (c && typeof c === 'object' && (c as JsonLine).type === 'text' ? String((c as JsonLine).text ?? '') : ''))
    .join('\n')
}

/** A tag of a task notification: `<status>completed</status>`. */
const tag = (text: string, name: string): string | null =>
  new RegExp(`<${name}>([\\s\\S]*?)</${name}>`).exec(text)?.[1]?.trim() ?? null

type Notification = { callId: string; status: string; duration: number | null; tokens: number | null; result: string }

/** The task-end notifications a text carries. */
export function notifications(text: string): Notification[] {
  if (!text.includes('<task-notification>')) return []
  return [...text.matchAll(/<task-notification>([\s\S]*?)<\/task-notification>/g)].map((m) => {
    const n = (name: string): number | null => {
      const v = Number(tag(m[1], name))
      return Number.isFinite(v) && tag(m[1], name) !== null ? v : null
    }
    return {
      callId: tag(m[1], 'tool-use-id') ?? '',
      status: tag(m[1], 'status') ?? '',
      duration: n('duration_ms'),
      tokens: n('subagent_tokens') ?? n('total_tokens'),
      result: firstLine((tag(m[1], 'result') ?? '').trim()),
    }
  })
}

/** « 53 s · 42 k jetons » */
function formatUsage(duration: number | null, tokens: number | null): string {
  const parts: string[] = []
  if (duration !== null)
    parts.push(
      duration >= 60_000
        ? t('format.minutes', { minutes: Math.round(duration / 60_000) })
        : t('format.seconds', { seconds: Math.max(1, Math.round(duration / 1000)) }),
    )
  if (tokens !== null)
    parts.push(tokens >= 1000 ? t('thread.kiloTokens', { thousands: Math.round(tokens / 1000) }) : t('thread.tokens', { tokens }))
  return parts.join(' · ')
}

/**
 * A subagent's name: its type and a number (`reviewer·1`), or the first word
 * of its description when the type says nothing (`general-purpose` →
 * "Implement Task 1" → `implement·1`).
 */
export function nameSubagent(state: ThreadState, agentType: string, description: string): string {
  const clean = (s: string): string =>
    s
      .toLowerCase()
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9-]+/g, '')
      .slice(0, 16)
  const base = GENERIC_AGENT_TYPES.has(agentType.toLowerCase())
    ? clean(description.split(/\s+/)[0] ?? '') || 'agent'
    : clean(agentType.split(':').pop() ?? agentType) || 'agent'
  const n = (state.counts.get(base) ?? 0) + 1
  state.counts.set(base, n)
  return `${base}·${n}`
}

/**
 * Links a subagent to the call that launched it, from its `.meta.json`. Useful
 * when its transcript arrives before the call's result (a foreground subagent
 * only returns its `agentId` at the end).
 */
export function linkSubagent(state: ThreadState, agentId: string, callId: string): void {
  const l = state.launched.get(callId)
  if (!l) return
  l.agent = agentId
  state.names.set(agentId, l.name)
}

/** A path, relative to the worktree when inside it. */
function relativePath(path: string, roots: string[]): string {
  for (const r of roots) if (r && path.startsWith(`${r.replace(/\/$/, '')}/`)) return path.slice(r.replace(/\/$/, '').length + 1)
  return path
}

/** A commit's hash in the output of a command that makes one. */
export function commitOf(command: string, output: string): { hash: string; subject: string } | null {
  if (!/\bgit\b[^\n]*\bcommit\b/.test(command)) return null
  // "[my-branch a6e2b4d] the subject": git commit's usual output.
  const m = /^\[[^\]\n]*?\s([0-9a-f]{7,40})\]\s*(.*)$/m.exec(output)
  if (m) return { hash: m[1].slice(0, 8), subject: m[2].trim() }
  // `git commit -q … && git rev-parse --short HEAD`: a hash alone on its line.
  const bare = /^([0-9a-f]{7,40})$/m.exec(output)
  return bare ? { hash: bare[1].slice(0, 8), subject: '' } : null
}

/** The markers lines carry, each one only once. */
function findMarkers(state: ThreadState, text: string, markers: Marker[], ev: Omit<ThreadEvent, 'kind' | 'text'>): ThreadEvent[] {
  if (markers.length === 0 || !text) return []
  const out: ThreadEvent[] = []
  const patterns = markers.flatMap((r) => {
    try {
      return [{ re: new RegExp(r.pattern), label: r.label }]
    } catch {
      return []
    }
  })
  for (const rawLine of text.split('\n')) {
    const line = rawLine.trim()
    if (!line || state.seen.has(line)) continue
    const r = patterns.find((m) => m.re.test(line))
    if (!r) continue
    state.seen.add(line)
    out.push({ ...ev, kind: 'marker', text: truncate(line, 200), label: r.label })
  }
  return out
}

/** A subagent's end, only once. Empty `status`: finished normally. */
function finish(
  state: ThreadState,
  callId: string,
  at: string,
  status: string,
  duration: number | null = null,
  tokens: number | null = null,
  result = '',
): ThreadEvent[] {
  const l = state.launched.get(callId)
  if (!l || l.finished) return []
  l.finished = true
  const detail = [status, formatUsage(duration, tokens)].filter(Boolean).join(' · ')
  return [
    {
      at,
      agent: l.name,
      kind: 'finished',
      text: detail ? t('thread.finishedDetail', { detail }) : t('thread.finished'),
      callId,
      duration,
      tokens,
      ...(status ? { status } : {}),
      ...(result ? { result } : {}),
    },
  ]
}

/** A workflow sheet pattern (`docs/specs/*.md`) as a regex, anchored on the end of the path. */
function pathPattern(pattern: string): RegExp {
  const body = pattern
    .replace(/^\.\//, '')
    .split('/')
    .map((seg) => seg.split('*').map((x) => x.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('[^/]*'))
    .join('/')
  return new RegExp(`(^|/)${body}$`)
}

/** The workflow sheet document a written path is, if any. */
function documentOf(state: ThreadState, path: string, written: string, ev: Omit<ThreadEvent, 'kind' | 'text'>): ThreadEvent[] {
  const clean = path.replace(/^(\.\.?\/)+/, '')
  const d = state.documents.find((x) => pathPattern(x.pattern).test(clean))
  if (!d) return []
  let taskCount: number | undefined
  if (d.countPattern && written)
    try {
      taskCount = countDistinct(stripCodeBlocks(written), d.countPattern) || undefined
    } catch {
      /* a bad pattern only costs the count */
    }
  return [{ ...ev, kind: 'document', text: clean, label: d.label, path: clean, ...(taskCount ? { taskCount } : {}) }]
}

/**
 * The files a command writes by redirection (`cat > docs/plan.md <<EOF`).
 * A path going through a variable or to `/dev` can't be read: ignored.
 */
export function redirections(command: string): string[] {
  const out: string[] = []
  for (const m of command.matchAll(/(?:^|[\s;&|(])(?:\d?>>?|&>)\s*(['"]?)([^\s'";&|<>()]+)\1/g)) {
    const c = m[2]
    if (c.includes('$') || c.startsWith('/dev/') || c.startsWith('&')) continue
    out.push(c)
  }
  return out
}

/** A test output with no visible failure. A "0 failed" isn't one. */
export function testOk(output: string, isError: boolean): boolean {
  if (isError) return false
  const t = output.replace(/\b0\s+(failed|failures?|errors?|failing)\b/gi, '')
  return !/\bfail(s|ed|ing|ures?)?\b|\berrors?\b|✗|✘|\s-[1-9]\d*:/i.test(t)
}

/** The answer a question's result carries: its "Réponse : …" lines, or AskUserQuestion's answers. */
function answerOf(r: unknown, content: unknown): string {
  const o = (r ?? {}) as JsonLine
  if (o.answers && typeof o.answers === 'object' && !Array.isArray(o.answers))
    return Object.values(o.answers as Record<string, unknown>).map(String).join(' · ')
  const t = textOf(content) || textOf(r)
  const lines = [...t.matchAll(/^\s*R[ée]ponse\s*:\s*(.+)$/gim)].map((m) => m[1].trim())
  return lines.length > 0 ? lines.join(' · ') : firstLine(t)
}

/**
 * Advances the state by one transcript line, and returns the events it
 * carries. An unreadable line is ignored: an incomplete view beats an empty
 * screen.
 */
export function ingestLine(state: ThreadState, raw: string, markers: Marker[] = []): ThreadEvent[] {
  if (raw.trim() === '') return []
  let d: JsonLine
  try {
    d = JSON.parse(raw) as JsonLine
  } catch {
    return []
  }
  const at = String(d.timestamp ?? '')
  const message = d.message as { content?: unknown } | undefined
  const isSubagent = d.isSidechain === true && typeof d.agentId === 'string'
  const agent = isSubagent
    ? (state.names.get(d.agentId as string) ?? `agent·${String(d.agentId).slice(0, 4)}`)
    : 'main'
  const roots = [state.root, String(d.cwd ?? '')]

  if (d.type === 'continued-in' && typeof d.continuedInSessionId === 'string') {
    state.continuedIn = d.continuedInSessionId
    return []
  }

  // A restart: the old process's subagents died with it.
  // Not a compaction, which continues in the same process.
  const attachment = d.attachment as JsonLine | undefined
  if (
    d.type === 'attachment' &&
    attachment?.hookEvent === 'SessionStart' &&
    !String(attachment.hookName ?? '').endsWith(':compact') &&
    !isSubagent
  ) {
    return [...state.launched.keys()].flatMap((callId) => finish(state, callId, at, t('thread.stoppedWithSession')))
  }

  const out: ThreadEvent[] = []

  if (d.type === 'assistant' && Array.isArray(message?.content)) {
    for (const c of message.content as JsonLine[]) {
      if (c?.type === 'text') {
        const t = String(c.text ?? '')
        const r = findMarkers(state, t, markers, { at, agent })
        out.push(...r)
        // Main session texts only: the subagents' texts are their report,
        // which already arrives with the subagent's end.
        const l = firstLine(t)
        if (!isSubagent && l && r.length === 0) out.push({ at, agent, kind: 'text', text: truncate(l, 140) })
        continue
      }
      if (c?.type !== 'tool_use') continue
      const name = String(c.name ?? '')
      const callId = String(c.id ?? '')
      const e = (c.input ?? {}) as JsonLine
      if (AGENT_TOOLS.has(name)) {
        if (!callId || state.launched.has(callId)) continue
        const description = String(e.description ?? '')
        const l: LaunchedAgent = { callId, agent: null, name: nameSubagent(state, String(e.subagent_type ?? ''), description), finished: false }
        state.launched.set(callId, l)
        const model = typeof e.model === 'string' ? e.model : ''
        out.push({
          at,
          agent: l.name,
          kind: 'launched',
          text: `${t('thread.launched')}${model ? ` (${model})` : ''}${description ? ` — ${truncate(description, 100)}` : ''}`,
          callId,
          agentType: String(e.subagent_type ?? ''),
          model,
          description,
        })
      } else if (name === 'Read' || name === 'Grep' || name === 'Glob') {
        const what =
          name === 'Read'
            ? t('thread.activity.read', { path: relativePath(String(e.file_path ?? ''), roots) })
            : t('thread.activity.search', { pattern: truncate(String(e.pattern ?? ''), 60) })
        out.push({ at, agent, kind: 'activity', text: what })
      } else if (ATELIER_ACTIVITIES[name.split('__').pop() ?? '']) {
        const key = ATELIER_ACTIVITIES[name.split('__').pop() ?? '']
        // `label: write`: it writes (the live view's icon says so), it doesn't read.
        out.push({ at, agent, kind: 'activity', text: t(`thread.activity.${key}`), ...(key === 'ticketRead' ? {} : { label: 'write' }) })
      } else if (name === 'Skill') {
        out.push({ at, agent, kind: 'skill', text: String(e.skill ?? '') })
      } else if (name === 'Bash') {
        const command = String(e.command ?? '')
        state.bash.set(callId, command)
        // A leading `cd <dir> &&` (or `;`) says nothing about what the command does.
        const display = firstLine(command).replace(/^cd\s+("[^"]*"|[^\s;&]+)\s*(&&|;)\s*/, '')
        out.push({ at, agent, kind: 'bash', text: truncate(display, 100) })
        out.push(...findMarkers(state, command, markers, { at, agent }))
        // A document written by redirection: `cat > docs/…/plan.md <<'EOF'`.
        for (const c of redirections(command)) out.push(...documentOf(state, relativePath(c, roots), command, { at, agent }))
      } else if (WRITE_TOOLS.has(name)) {
        const path = String(e.file_path ?? e.notebook_path ?? '')
        const written = [
          e.content,
          e.new_string,
          e.new_source,
          ...(Array.isArray(e.edits) ? (e.edits as JsonLine[]).map((x) => x?.new_string) : []),
        ]
          .filter((x) => typeof x === 'string')
          .join('\n')
        if (path) {
          out.push({ at, agent, kind: 'wrote', text: relativePath(path, roots) })
          // The task count only holds for a file written in full.
          out.push(...documentOf(state, relativePath(path, roots), name === 'Write' ? written : '', { at, agent }))
        }
        out.push(...findMarkers(state, written, markers, { at, agent }))
      } else if (name.endsWith('__demo_plan')) {
        // Transcripts from before the English rename carry the French names.
        const steps = e.steps ?? e.etapes
        const n = Array.isArray(steps) ? steps.length : 0
        out.push({ at, agent, kind: 'verification', text: t('thread.verificationPlan'), n: 0, stepCount: n })
      } else if (name.endsWith('__demo_step') || name.endsWith('__demo_etape')) {
        out.push({
          at,
          agent,
          kind: 'verification',
          text: truncate(firstLine(String(e.note ?? '')), 140),
          n: Number(e.n) || 0,
          status: String(e.status ?? e.statut ?? ''),
        })
      } else if (name === 'AskUserQuestion' || name.endsWith('__ask') || name.endsWith('__demander')) {
        const qs = Array.isArray(e.questions) ? (e.questions as JsonLine[]) : []
        const titles = qs.map((q) => String(q?.header || q?.question || '').trim()).filter(Boolean)
        if (callId) state.questions.add(callId)
        out.push({ at, agent, kind: 'question', text: truncate(titles.join(' · ') || t('thread.question'), 140), callId })
      }
    }
    return out
  }

  if (d.type === 'queue-operation' && d.operation === 'enqueue')
    for (const n of notifications(String(d.content ?? '')))
      out.push(...finish(state, n.callId, at, n.status !== 'completed' ? n.status : '', n.duration, n.tokens, truncate(n.result, 140)))

  if (d.type === 'user') {
    // A step Jarvis handed the ticket session: the readable view opens a stage on it.
    const stage = agent === 'main' ? /^Étape : ([^,\n]+)/m.exec(textOf(message?.content))?.[1]?.trim() : undefined
    if (stage) out.push({ at, agent, kind: 'stage', text: stage })
    for (const n of notifications(textOf(message?.content)))
      out.push(...finish(state, n.callId, at, n.status !== 'completed' ? n.status : '', n.duration, n.tokens, truncate(n.result, 140)))
    if (Array.isArray(message?.content))
      for (const c of message.content as JsonLine[]) {
        if (c?.type !== 'tool_result') continue
        const callId = String(c.tool_use_id ?? '')
        const r = (d.toolUseResult ?? {}) as JsonLine
        const l = state.launched.get(callId)
        if (l) {
          // Launched in the background: the result only says it started.
          if (r.isAsync === true || r.status === 'async_launched') {
            if (typeof r.agentId === 'string') linkSubagent(state, r.agentId, callId)
          } else {
            const duration = typeof r.totalDurationMs === 'number' ? r.totalDurationMs : null
            const tokens = typeof r.totalTokens === 'number' ? r.totalTokens : null
            const answer = firstLine(textOf(c.content).trim())
            out.push(...finish(state, callId, at, c.is_error ? t('thread.inError') : '', duration, tokens, truncate(answer, 140)))
          }
          continue
        }
        if (state.questions.has(callId)) {
          state.questions.delete(callId)
          const answer = answerOf(d.toolUseResult, c.content)
          if (answer) out.push({ at, agent, kind: 'answer', text: truncate(answer, 140), callId })
          continue
        }
        const command = state.bash.get(callId)
        if (command !== undefined) {
          state.bash.delete(callId)
          const output = typeof r.stdout === 'string' ? `${r.stdout}\n${String(r.stderr ?? '')}` : textOf(c.content)
          const k = commitOf(command, output)
          if (k)
            out.push({ at, agent, kind: 'commit', text: k.subject ? `${k.hash} ${truncate(k.subject, 100)}` : k.hash, hash: k.hash })
          // A command that RUNS tests, not one that merely names a test file
          // (`cat cart.test.js` passed for « tests passés »).
          if (TEST_RUNNER.test(command))
            out.push({ at, agent, kind: 'test', text: truncate(firstLine(command), 100), ok: testOk(output, c.is_error === true) })
        }
      }
  }
  return out
}

/** The events of transcript lines, in order. */
export function readEvents(lines: string[], markers: Marker[] = [], state: ThreadState = newThreadState()): ThreadEvent[] {
  return lines.flatMap((l) => ingestLine(state, l, markers))
}

/** The number of subagents still working. */
export const activeSubagents = (state: ThreadState): number =>
  [...state.launched.values()].filter((l) => !l.finished).length
