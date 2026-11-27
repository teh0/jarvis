import { readdirSync, readFileSync, existsSync, statSync, openSync, readSync, closeSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import type { Usage } from '../shared/types.js'
import { lastSaid } from '../shared/lastSaid.js'
import { redact } from '../shared/redact.js'

/**
 * What a session consumed, read from its transcript.
 *
 * Claude Code writes one event per line, in JSONL, and keeps its own count of
 * tokens, durations and tools there. We do not touch it: we READ it.
 *
 * This format is not ours and can change from one version to the next. So
 * anything we do not recognize is IGNORED rather than stopping the read: an
 * incomplete view beats an empty screen.
 */

/**
 * What was already read, kept while its file stays the same (2026-10-24: typing still lagged): the
 * home is read every four seconds, and read again in full, the transcripts of every session — gigabytes on a Mac that
 * has worked for a while — held the main process a second each time, and the keys typed with it. A file is known by
 * its path, its size and its last change: one that hasn't moved gives the same answer without being read again.
 */
export const fileKey = (p: string): string => {
  try {
    const s = statSync(p)
    return `${p}|${s.size}|${s.mtimeMs}`
  } catch {
    return `${p}|-`
  }
}
const memo = new Map<string, unknown>()
export function remembered<T>(key: string, compute: () => T): T {
  if (memo.has(key)) return memo.get(key) as T
  const v = compute()
  memo.set(key, v)
  // A bound: the oldest go first.
  if (memo.size > 4000) memo.delete(memo.keys().next().value as string)
  return v
}

/**
 * A JSONL file read as it grows, into what `name` keeps of it (2026-11-27: typing lagged again, up to 0.85 s a key). A
 * session that works changes its file every few seconds, so `remembered` read it again in full each time: a
 * conversation full of screenshots runs to 250 MB, and every reading of the home held the main process — and the keys
 * typed, which go through it — while it read and let go of gigabytes. Only what was appended since the last reading is
 * read now, each line once, into `s`; a file that shrank or was replaced is read again from its start. A last line
 * without its newline is taken once it parses whole: Claude Code writes one, then the newline.
 */
type Fold = { ino: number; offset: number; rest: Buffer; s: unknown }
const folds = new Map<string, Fold>()
const CHUNK = 8 * 1024 * 1024
export function foldLines<S>(name: string, p: string, init: () => S, step: (s: S, line: string) => void): S {
  const key = `${name}\0${p}`
  const st = statSync(p)
  let f = folds.get(key)
  if (!f || f.ino !== st.ino || st.size < f.offset) f = { ino: st.ino, offset: 0, rest: Buffer.alloc(0), s: init() }
  folds.delete(key)
  folds.set(key, f)
  if (folds.size > 4000) folds.delete(folds.keys().next().value as string)
  const s = f.s as S
  if (st.size === f.offset) return s
  const fd = openSync(p, 'r')
  try {
    const buf = Buffer.allocUnsafe(Math.min(CHUNK, st.size - f.offset))
    while (f.offset < st.size) {
      const n = readSync(fd, buf, 0, Math.min(buf.length, st.size - f.offset), f.offset)
      if (n <= 0) break
      f.offset += n
      const data = f.rest.length > 0 ? Buffer.concat([f.rest, buf.subarray(0, n)]) : buf.subarray(0, n)
      let start = 0
      for (let nl = data.indexOf(10); nl !== -1; nl = data.indexOf(10, start)) {
        if (nl > start) step(s, data.toString('utf8', start, nl))
        start = nl + 1
      }
      f.rest = Buffer.from(data.subarray(start))
    }
  } finally {
    closeSync(fd)
  }
  if (f.rest.length > 0) {
    const last = f.rest.toString('utf8')
    try {
      JSON.parse(last)
      step(s, last)
      f.rest = Buffer.alloc(0)
    } catch {
      /* still being written: taken with its newline */
    }
  }
  return s
}

/**
 * A session's files, in order.
 *
 * A session that compacts does NOT continue in its file: Claude Code writes a
 * `continued-in` line there with a new id, and the rest goes elsewhere. We
 * used to read only the first, so the conversation stopped dead at compaction
 * while the terminal kept going — that is what made messages seem missing.
 */
function sessionChain(session: string): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  let id: string | null = session
  // A bound, because a damaged file must not loop forever.
  while (id && !seen.has(id) && out.length < 50) {
    seen.add(id)
    const p: string | null = transcriptPath(id)
    if (!p) break
    out.push(p)
    id = continuedIn(p)
  }
  return out
}

/** The id of the session this one continued in, if any. */
function continuedIn(p: string): string | null {
  try {
    return foldLines('continued', p, () => ({ id: null as string | null }), (s, line) => {
      if (s.id || !line.includes('continued-in')) return
      try {
        const d = JSON.parse(line) as Record<string, unknown>
        if (d.type === 'continued-in' && typeof d.continuedInSessionId === 'string') s.id = d.continuedInSessionId
      } catch {
        /* an unreadable line says nothing */
      }
    }).id
  } catch {
    /* file gone: the chain stops here */
    return null
  }
}

/**
 * The context window size.
 *
 * The turns' model does not say it: a 1 M session is written there as
 * "claude-opus-5", exactly like a 200 k one. But the `cost-state` lines name
 * the model IN FULL — "claude-opus-5[1m]". So we read it there, and the rest is
 * only a safety net: a turn over 200,000 tokens alone proves the window is
 * larger.
 */
/** Models whose window is 1 M natively, without the "[1m]" suffix in their name. */
const NATIVE_1M = /^claude-(opus|fable)-5/

export const windowSizeOf = (largest: number, models: Iterable<string>): number => {
  for (const m of models) if (m.includes('[1m]') || NATIVE_1M.test(m)) return 1_000_000
  return largest > 200_000 ? 1_000_000 : 200_000
}

/** The folder Claude Code files a working folder's sessions under: every character not a letter or digit becomes "-". */
export const claudeProjectDir = (cwd: string): string => join(homedir(), '.claude', 'projects', cwd.replace(/[^a-zA-Z0-9]/g, '-'))


/**
 * A session's file, wherever it is stored. Where it was found is remembered — looking means going through every
 * folder of ~/.claude/projects —; a session not found yet is looked for again after a few seconds.
 */
const found = new Map<string, string>()
const missing = new Map<string, number>()
export function transcriptPath(session: string): string | null {
  const known = found.get(session)
  if (known && existsSync(known)) return known
  const tried = missing.get(session)
  if (tried && Date.now() - tried < 5000) return null
  const p = findTranscript(session)
  if (p) {
    found.set(session, p)
    missing.delete(session)
  } else missing.set(session, Date.now())
  return p
}
function findTranscript(session: string): string | null {
  const root = join(homedir(), '.claude', 'projects')
  try {
    for (const d of readdirSync(root)) {
      const p = join(root, d, `${session}.jsonl`)
      if (existsSync(p)) return p
    }
  } catch {
    /* no projects folder */
  }
  return null
}

/**
 * Was a conversation cut in the middle of its work (Jarvis quit under it)? Its last turn didn't end: a tool call left
 * without its result (a question waiting, a command running), or a message not answered yet. A turn that ended —
 * the AI's last word said — is a conversation at rest.
 */
export function cutMidTurn(session: string): boolean {
  const p = transcriptPath(session) ?? findTranscript(session)
  if (!p) return false
  try {
    return foldLines('cut', p, () => ({ cut: false }), (s, l) => {
      if (!l.includes('"assistant"') && !l.includes('"user"')) return
      try {
        const r = JSON.parse(l) as { type?: string; isSidechain?: boolean; message?: { stop_reason?: string | null } }
        if (r.isSidechain || (r.type !== 'assistant' && r.type !== 'user')) return
        s.cut = !(r.type === 'assistant' && r.message?.stop_reason === 'end_turn')
      } catch {
        /* an unreadable line says nothing */
      }
    }).cut
  } catch {
    /* unreadable: at rest */
    return false
  }
}

/**
 * Does a session's transcript exist on disk? It is the only way to know
 * whether `--resume` has something to resume: an id minted but never used —
 * a session killed before its first turn — would make the resume fail.
 */
export const transcriptExists = (session: string): boolean => transcriptPath(session) !== null || findTranscript(session) !== null

/** What a main-session turn held in its window: everything it read, cached or not. */
const turnTokens = (d: Record<string, unknown>): number | null => {
  const m = d.message as { usage?: Record<string, number> } | undefined
  if (d.type !== 'assistant' || !m?.usage) return null
  const u = m.usage
  return (
    (u.input_tokens ?? 0) +
    (u.cache_read_input_tokens ?? 0) +
    (u.cache_creation_input_tokens ?? 0)
  )
}

/**
 * What fills a session's window, in three parts.
 *
 * The raw figure "269,084 tokens" does not say what to do. These three do:
 *
 *   the baseline      what was loaded BEFORE talking — system prompt, tool
 *                     definitions, MCP servers, memory. Measured on the first
 *                     turn, where nothing else exists yet. It is paid for every
 *                     session in the chain, and it is the only item a setting
 *                     change can bring down.
 *   the conversation  everything said and read since.
 *   the free space    what is left before compaction, hence before forgetting.
 *
 * The baseline is read from the FIRST file of the chain: after a compaction,
 * the next file's first turn already carries a summary of what came before.
 */
/** What one file of the chain says of the window: its first turn, its last, its largest, its models, its last cost. */
type FileContext = { first: number; filled: number; largest: number; model: string; names: Set<string>; cost: number }
function contextStep(s: FileContext, line: string): void {
  if (!line.includes('"usage"') && !line.includes('cost-state')) return
  let d: Record<string, unknown>
  try {
    d = JSON.parse(line)
  } catch {
    return
  }
  // Each reading accumulates what came before IN ITS FILE: keep the last
  // one, and add the files together.
  if (d.type === 'cost-state') {
    for (const name of Object.keys((d.modelUsage ?? {}) as Record<string, unknown>)) s.names.add(name)
    s.cost = Number(d.totalCostUSD ?? 0)
    return
  }
  // A subagent's turn, when it lands in this file, measures ITS window, not the session's.
  if (d.isSidechain === true) return
  const n = turnTokens(d)
  if (n === null) return
  if (s.first === 0) s.first = n
  s.filled = n
  if (n > s.largest) s.largest = n
  s.model = String((d.message as { model?: string } | undefined)?.model ?? s.model)
  if (s.model) s.names.add(s.model)
}

export function contextUsage(session: string): ReturnType<typeof readContextUsage> {
  const files = sessionChain(session)
  return remembered(`context:${files.map(fileKey).join(',')}`, () => readContextUsage(files))
}
function readContextUsage(chain: string[]): {
  windowSize: number
  baseline: number
  conversation: number
  free: number
  model: string
  /** What the API would have billed. Our sessions go through the subscription:
   *  it is a measure of WEIGHT, not a bill. */
  cost: number
} | null {
  const files = chain
  if (files.length === 0) return null

  let baseline = 0
  let filled = 0
  let largest = 0
  let model = ''
  /** The FULL model names, the ones that carry "[1m]". */
  const fullModelNames = new Set<string>()
  let cost = 0
  for (const [i, p] of files.entries()) {
    let one: FileContext
    try {
      one = foldLines('context', p, (): FileContext => ({ first: 0, filled: 0, largest: 0, model: '', names: new Set(), cost: 0 }), contextStep)
    } catch {
      continue
    }
    if (i === 0) baseline = one.first
    if (one.filled > 0) filled = one.filled
    largest = Math.max(largest, one.largest)
    if (one.model) model = one.model
    for (const name of one.names) fullModelNames.add(name)
    cost += one.cost
  }
  if (filled === 0) return null

  const windowSize = windowSizeOf(largest, fullModelNames)
  // A baseline larger than the current fill makes no sense — it happens after
  // a compaction, when the conversation restarts lighter than its baseline.
  // We then put everything in the baseline rather than show a negative.
  const cappedBaseline = Math.min(baseline, filled)
  return {
    windowSize,
    baseline: cappedBaseline,
    conversation: filled - cappedBaseline,
    free: Math.max(0, windowSize - filled),
    model,
    cost,
  }
}

const EMPTY_USAGE: Usage = { input: 0, cache: 0, cacheRead: 0, output: 0 }

/**
 * The sum of the usages in a JSONL transcript.
 *
 * A single assistant message is written over several lines — one per content
 * block — with the SAME usage: it is counted once, by its id.
 */
export function sumUsage(raw: string): Usage {
  const s = { byMessage: new Map<string, Record<string, number>>() }
  for (const line of raw.split('\n')) usageStep(s, line)
  return usageTotal(s)
}
/** A file's usage, read as it grows (`foldLines`). */
const usageOfFile = (p: string): Usage => usageTotal(foldLines('usage', p, () => ({ byMessage: new Map<string, Record<string, number>>() }), usageStep))

type UsageFold = { byMessage: Map<string, Record<string, number>> }
function usageStep(f: UsageFold, line: string): void {
  if (!line.includes('"usage"')) return
  let d: Record<string, unknown>
  try {
    d = JSON.parse(line)
  } catch {
    return
  }
  const m = d.message as { id?: string; usage?: Record<string, number> } | undefined
  if (d.type !== 'assistant' || !m?.usage) return
  f.byMessage.set(m.id ?? `anonyme-${f.byMessage.size}`, m.usage)
}
function usageTotal(f: UsageFold): Usage {
  const s = { ...EMPTY_USAGE }
  for (const u of f.byMessage.values()) {
    s.input += u.input_tokens ?? 0
    s.cache += u.cache_creation_input_tokens ?? 0
    s.cacheRead += u.cache_read_input_tokens ?? 0
    s.output += u.output_tokens ?? 0
  }
  return s
}

const addUsage = (a: Usage, b: Usage): Usage => ({
  input: a.input + b.input,
  cache: a.cache + b.cache,
  cacheRead: a.cacheRead + b.cacheRead,
  output: a.output + b.output,
})

/**
 * What a session CONSUMED in total, subagents included — distinct from what
 * its window holds right now.
 *
 * The total is fresh input, cache writes and output: what the model read or
 * wrote for the first time. Cache reads are separate: every turn rereads the
 * whole context, and counting them would turn a one-hour session into a total
 * of several million that no longer means anything.
 *
 * Subagents write to `<session>/subagents/*.jsonl`, next to the session's
 * file.
 */
export function consumption(session: string): ReturnType<typeof readConsumption> {
  const files = sessionChain(session)
  const keys = files.flatMap((p) => {
    const dir = join(p.replace(/\.jsonl$/, ''), 'subagents')
    let names: string[] = []
    try {
      names = readdirSync(dir).filter((n) => n.endsWith('.jsonl'))
    } catch {
      /* no subagent */
    }
    return [fileKey(p), ...names.map((n) => fileKey(join(dir, n)))]
  })
  return remembered(`consumption:${keys.join(',')}`, () => readConsumption(files))
}
function readConsumption(chain: string[]): {
  total: number
  main: Usage
  subagents: Usage
  subagentCount: number
  /** each subagent: its role (agent type), what it was sent for, and what it consumed — cache reads aside */
  agents: { role: string; description: string; tokens: number }[]
} | null {
  const files = chain
  if (files.length === 0) return null
  let main = { ...EMPTY_USAGE }
  let subagents = { ...EMPTY_USAGE }
  let subagentCount = 0
  const agents: { role: string; description: string; tokens: number }[] = []
  for (const p of files) {
    try {
      main = addUsage(main, usageOfFile(p))
    } catch {
      continue
    }
    const dir = join(p.replace(/\.jsonl$/, ''), 'subagents')
    let names: string[] = []
    try {
      names = readdirSync(dir).filter((n) => n.endsWith('.jsonl'))
    } catch {
      /* no subagent */
    }
    for (const n of names) {
      try {
        const u = usageOfFile(join(dir, n))
        subagents = addUsage(subagents, u)
        subagentCount += 1
        // Its role and its errand, as Claude Code noted them beside its log.
        let meta: { agentType?: string; description?: string } = {}
        try {
          meta = JSON.parse(readFileSync(join(dir, n.replace(/\.jsonl$/, '.meta.json')), 'utf8'))
        } catch {
          /* an older log, without its note */
        }
        agents.push({ role: (meta.agentType ?? '').replace(/^[^:]+:/, ''), description: meta.description ?? '', tokens: u.input + u.cache + u.output })
      } catch {
        /* file gone */
      }
    }
  }
  const t = addUsage(main, subagents)
  return { total: t.input + t.cache + t.output, main, subagents, subagentCount, agents }
}

/**
 * When a session last wrote anything, its subagents included (ms, 0 if never): a session that sent
 * its subagents in the background ends its turn, and they go on writing to their own files.
 */
export function lastActivity(session: string): number {
  let last = 0
  for (const p of sessionChain(session)) {
    const dir = join(p.replace(/\.jsonl$/, ''), 'subagents')
    let names: string[] = []
    try {
      names = readdirSync(dir).filter((n) => n.endsWith('.jsonl'))
    } catch {
      /* no subagent */
    }
    for (const f of [p, ...names.map((n) => join(dir, n))]) {
      try {
        last = Math.max(last, statSync(f).mtimeMs)
      } catch {
        /* file gone */
      }
    }
  }
  return last
}

/** A file's last words, read as it grows (`foldLines`): its last line that said something. */
function readLastSaid(p: string): string {
  try {
    return foldLines('said', p, () => ({ words: '' }), (s, line) => {
      const words = lastSaid([line])
      if (words) s.words = words
    }).words
  } catch {
    return ''
  }
}

/**
 * A session's last words, as a list shows them under its title (shared/lastSaid.ts): from its last file back, kept
 * while each file stays the same; what `mask` gives (its project's secrets) never comes out of it.
 */
export function lastWords(session: string, mask: () => string[] = () => []): string {
  for (const p of sessionChain(session).reverse()) {
    const said = remembered(`said:${fileKey(p)}`, () => {
      const words = readLastSaid(p)
      return words ? redact(words, mask()) : ''
    })
    if (said) return said
  }
  return ''
}
