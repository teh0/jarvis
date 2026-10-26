import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileKey, remembered } from './transcript.js'

/**
 * What the home page reads that Jarvis doesn't keep already (Theo, 2026-10-14): when its sessions
 * worked. Each answer Jarvis writes in a transcript has its time; counted by day and hour, they draw
 * the week's activity.
 */

/** « 2026-10-14|9 »: a local day and hour. */
export const slotOf = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}|${d.getHours()}`

/** Jarvis's answers in transcript lines since a date, counted by local day and hour. */
export function activityOf(lines: Iterable<string>, since: Date, into: Map<string, number> = new Map()): Map<string, number> {
  for (const line of lines) {
    if (!line.includes('"type":"assistant"')) continue
    let d: { type?: string; timestamp?: string }
    try {
      d = JSON.parse(line)
    } catch {
      continue
    }
    if (d.type !== 'assistant' || !d.timestamp) continue
    const at = new Date(d.timestamp)
    if (Number.isNaN(at.getTime()) || at < since) continue
    const k = slotOf(at)
    into.set(k, (into.get(k) ?? 0) + 1)
  }
  return into
}

/**
 * The activity of several transcripts, read from disk; a missing one counts for nothing. Each file's count is kept while
 * the file stays the same (transcript.ts, `remembered`): the home asks every four seconds.
 */
export function activityOfFiles(paths: readonly string[], since: Date): Record<string, number> {
  const into = new Map<string, number>()
  for (const p of paths) {
    const one = remembered(`activity:${since.toISOString()}:${fileKey(p)}`, () => {
      try {
        return [...activityOf(readFileSync(p, 'utf8').split('\n'), since)]
      } catch {
        return [] as [string, number][]
      }
    })
    for (const [k, n] of one) into.set(k, (into.get(k) ?? 0) + n)
  }
  return Object.fromEntries(into)
}

/** « 2026-10-14 »: a local day. */
export const dayOf = (d: Date): string => slotOf(d).split('|')[0]

/**
 * What the sessions consumed in transcript lines since a date, by local day — the desktop's graph (Theo, 2026-10-26:
 * « un graph de notre consommation de tokens en fonction du temps »). Counted as a session's total is (transcript.ts,
 * `consumption`): fresh input, cache writes and output, cache reads aside; an answer written over several lines with
 * the same usage counts once, by its id.
 */
export function tokensOf(lines: Iterable<string>, since: Date, into: Map<string, number> = new Map()): Map<string, number> {
  const seen = new Set<string>()
  for (const line of lines) {
    if (!line.includes('"usage"')) continue
    let d: { type?: string; timestamp?: string; message?: { id?: string; usage?: Record<string, number> } }
    try {
      d = JSON.parse(line)
    } catch {
      continue
    }
    const u = d.message?.usage
    if (d.type !== 'assistant' || !u || !d.timestamp) continue
    const id = d.message?.id
    if (id) {
      if (seen.has(id)) continue
      seen.add(id)
    }
    const at = new Date(d.timestamp)
    if (Number.isNaN(at.getTime()) || at < since) continue
    const k = dayOf(at)
    into.set(k, (into.get(k) ?? 0) + (u.input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0) + (u.output_tokens ?? 0))
  }
  return into
}

/** The token use of several transcripts by day, their subagents' included (`<session>/subagents/*.jsonl`). */
export function tokensOfFiles(paths: readonly string[], since: Date): Record<string, number> {
  const into = new Map<string, number>()
  const files = paths.flatMap((p) => {
    const dir = join(p.replace(/\.jsonl$/, ''), 'subagents')
    try {
      return [p, ...readdirSync(dir).filter((n) => n.endsWith('.jsonl')).map((n) => join(dir, n))]
    } catch {
      return [p]
    }
  })
  for (const p of files) {
    const one = remembered(`tokens:${since.toISOString()}:${fileKey(p)}`, () => {
      try {
        return [...tokensOf(readFileSync(p, 'utf8').split('\n'), since)]
      } catch {
        return [] as [string, number][]
      }
    })
    for (const [k, n] of one) into.set(k, (into.get(k) ?? 0) + n)
  }
  return Object.fromEntries(into)
}
