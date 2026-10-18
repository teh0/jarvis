import { readdirSync, readFileSync, existsSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import type { Usage } from '../shared/types.js'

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
    for (const line of readFileSync(p, 'utf8').split('\n')) {
      if (!line.includes('continued-in')) continue
      const d = JSON.parse(line) as Record<string, unknown>
      if (d.type === 'continued-in' && typeof d.continuedInSessionId === 'string') {
        return d.continuedInSessionId
      }
    }
  } catch {
    /* unreadable line or file gone: the chain stops here */
  }
  return null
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

/** The folder Claude Code files a working folder's sessions under: every character not a letter or digit becomes « - ». */
export const claudeProjectDir = (cwd: string): string => join(homedir(), '.claude', 'projects', cwd.replace(/[^a-zA-Z0-9]/g, '-'))


/** A session's file, wherever it is stored. */
export function transcriptPath(session: string): string | null {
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
 * Does a session's transcript exist on disk? It is the only way to know
 * whether `--resume` has something to resume: an id minted but never used —
 * a session killed before its first turn — would make the resume fail.
 */
export const transcriptExists = (session: string): boolean => transcriptPath(session) !== null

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
 * How the main session's window filled, turn by turn, in a raw transcript: each time the fill
 * changes, when and how much. Subagents' turns (`isSidechain`) measure their own window and are
 * skipped, as in `contextUsage`.
 */
export function fillPoints(raw: string, into: { at: string; filled: number }[] = []): { at: string; filled: number }[] {
  for (const line of raw.split('\n')) {
    if (!line.includes('"usage"')) continue
    let d: Record<string, unknown>
    try {
      d = JSON.parse(line)
    } catch {
      continue
    }
    if (d.isSidechain === true) continue
    const n = turnTokens(d)
    if (n === null || n === into.at(-1)?.filled) continue
    into.push({ at: String(d.timestamp ?? ''), filled: n })
  }
  return into
}

/** A session's window over time, across its compactions: what the gauge splits by phase. */
export function contextTimeline(session: string): { at: string; filled: number }[] {
  const out: { at: string; filled: number }[] = []
  for (const p of sessionChain(session)) {
    try {
      fillPoints(readFileSync(p, 'utf8'), out)
    } catch {
      /* file gone */
    }
  }
  return out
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
export function contextUsage(session: string): {
  windowSize: number
  baseline: number
  conversation: number
  free: number
  model: string
  /** What the API would have billed. Our sessions go through the subscription:
   *  it is a measure of WEIGHT, not a bill. */
  cost: number
} | null {
  const files = sessionChain(session)
  if (files.length === 0) return null

  let baseline = 0
  let filled = 0
  let largest = 0
  let model = ''
  /** The FULL model names, the ones that carry "[1m]". */
  const fullModelNames = new Set<string>()
  let cost = 0
  for (const [i, p] of files.entries()) {
    let raw = ''
    try {
      raw = readFileSync(p, 'utf8')
    } catch {
      continue
    }
    let lastCost = 0
    for (const line of raw.split('\n')) {
      if (line.trim() === '') continue
      let d: Record<string, unknown>
      try {
        d = JSON.parse(line)
      } catch {
        continue
      }
      // Each reading accumulates what came before IN ITS FILE: keep the last
      // one, and add the files together.
      if (d.type === 'cost-state') {
        for (const name of Object.keys((d.modelUsage ?? {}) as Record<string, unknown>)) {
          fullModelNames.add(name)
        }
        lastCost = Number(d.totalCostUSD ?? 0)
        continue
      }
      // A subagent's turn, when it lands in this file, measures ITS window, not the session's.
      if (d.isSidechain === true) continue
      const n = turnTokens(d)
      if (n === null) continue
      if (i === 0 && baseline === 0) baseline = n
      filled = n
      if (n > largest) largest = n
      model = String((d.message as { model?: string } | undefined)?.model ?? model)
      if (model) fullModelNames.add(model)
    }
    cost += lastCost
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
  const byMessage = new Map<string, Record<string, number>>()
  let anonymous = 0
  for (const line of raw.split('\n')) {
    if (!line.includes('"usage"')) continue
    let d: Record<string, unknown>
    try {
      d = JSON.parse(line)
    } catch {
      continue
    }
    const m = d.message as { id?: string; usage?: Record<string, number> } | undefined
    if (d.type !== 'assistant' || !m?.usage) continue
    byMessage.set(m.id ?? `anonyme-${anonymous++}`, m.usage)
  }
  const s = { ...EMPTY_USAGE }
  for (const u of byMessage.values()) {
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
export function consumption(session: string): {
  total: number
  main: Usage
  subagents: Usage
  subagentCount: number
} | null {
  const files = sessionChain(session)
  if (files.length === 0) return null
  let main = { ...EMPTY_USAGE }
  let subagents = { ...EMPTY_USAGE }
  let subagentCount = 0
  for (const p of files) {
    try {
      main = addUsage(main, sumUsage(readFileSync(p, 'utf8')))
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
        subagents = addUsage(subagents, sumUsage(readFileSync(join(dir, n), 'utf8')))
        subagentCount += 1
      } catch {
        /* file gone */
      }
    }
  }
  const t = addUsage(main, subagents)
  return { total: t.input + t.cache + t.output, main, subagents, subagentCount }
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

/**
 * The main session's last text message, in a raw transcript: its final
 * summary, when it stops as the sheet asks it to. Subagents (`isSidechain`)
 * and tool blocks do not count. A message written in several text blocks is
 * returned whole.
 */
export function lastText(raw: string): string | null {
  let last: { id: string; texts: string[] } | null = null
  for (const line of raw.split('\n')) {
    if (!line.includes('"assistant"') || !line.includes('"text"')) continue
    let d: Record<string, unknown>
    try {
      d = JSON.parse(line)
    } catch {
      continue
    }
    if (d.type !== 'assistant' || d.isSidechain === true) continue
    const m = d.message as { id?: string; content?: unknown } | undefined
    if (!Array.isArray(m?.content)) continue
    const texts = (m.content as { type?: string; text?: string }[])
      .filter((b) => b.type === 'text' && typeof b.text === 'string' && b.text.trim() !== '')
      .map((b) => b.text!.trim())
    if (texts.length === 0) continue
    const id = m.id ?? `${Math.random()}`
    if (last && last.id === id) last.texts.push(...texts)
    else last = { id, texts }
  }
  return last ? last.texts.join('\n\n') : null
}

/** A session's last text message, across its compactions. */
export function lastMessage(session: string): string | null {
  let last: string | null = null
  for (const p of sessionChain(session)) {
    try {
      last = lastText(readFileSync(p, 'utf8')) ?? last
    } catch {
      /* file gone */
    }
  }
  return last
}

/** A spell: what a session or its subagents call — a skill, a Jarvis tool, a command, a subagent. */
export type Spell = { count: number; last: string }

/**
 * What a transcript cast, by name: `skill:plan` for a skill, the bare name for a Jarvis tool
 * (`ticket_state`, not `mcp__atelier__ticket_state`), the tool's own name otherwise.
 */
export function spellsIn(raw: string, into: Map<string, Spell> = new Map()): Map<string, Spell> {
  for (const line of raw.split('\n')) {
    if (!line.includes('"tool_use"')) continue
    let d: Record<string, unknown>
    try {
      d = JSON.parse(line) as Record<string, unknown>
    } catch {
      continue
    }
    const content = (d.message as { content?: unknown } | undefined)?.content
    if (d.type !== 'assistant' || !Array.isArray(content)) continue
    const at = String(d.timestamp ?? '')
    for (const c of content as Record<string, unknown>[]) {
      if (c?.type !== 'tool_use') continue
      const raw = String(c.name ?? '')
      const input = (c.input ?? {}) as Record<string, unknown>
      const name = raw === 'Skill' ? `skill:${String(input.skill ?? '').split(':').pop()}` : raw.startsWith('mcp__') ? (raw.split('__').pop() ?? raw) : raw
      const x = into.get(name)
      into.set(name, { count: (x?.count ?? 0) + 1, last: x && x.last > at ? x.last : at })
    }
  }
  return into
}

/** Everything a session cast, its subagents included, across its compactions. */
export function spells(session: string): Record<string, Spell> {
  const out = new Map<string, Spell>()
  for (const p of sessionChain(session)) {
    try {
      spellsIn(readFileSync(p, 'utf8'), out)
    } catch {
      /* gone */
    }
    const dir = join(p.replace(/\.jsonl$/, ''), 'subagents')
    try {
      for (const f of readdirSync(dir)) if (f.endsWith('.jsonl')) spellsIn(readFileSync(join(dir, f), 'utf8'), out)
    } catch {
      /* no subagents */
    }
  }
  return Object.fromEntries(out)
}
