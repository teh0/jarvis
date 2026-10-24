import { readFileSync } from 'node:fs'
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
