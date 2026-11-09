import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { transcriptPath } from './transcript.js'

/**
 * AN AGENT'S HAND-BACK, READ FROM ITS OWN TRANSCRIPT.
 *
 * A mission's agent ends with a few lines (skills/step): `Status: done | failed | asks`, its proof, what it learned.
 * Jarvis used to take those lines from whichever event told it first — the SubagentStop hook's last message, the
 * tool result, the SDK's task notification — and the notification, which carries no text, won every time from the
 * evening of 2026-10-24: thirty runs closed "done" with nothing to show, a review that said "to fix" among
 * them. The transcript Claude Code writes for each subagent (`<session>/subagents/agent-<id>.jsonl`) holds the
 * hand-back whatever the order of the events: it is the source, the events only say when to read it.
 */

export type HandBackStatus = 'done' | 'failed' | 'asks'
export type HandBack = { status: HandBackStatus | null; text: string }

/** A builder's statuses (the per-task agent `implement` sent until 2026-11-09, in older missions' runs), as a step's. */
const BUILDER: Record<string, HandBackStatus> = { done_with_concerns: 'done', blocked: 'failed', needs_context: 'asks' }

/**
 * The `Status:` line a hand-back opens with — a step's (`Status: done`), or a builder's (`- Status: DONE`,
 * `DONE_WITH_CONCERNS`, `BLOCKED`, `NEEDS_CONTEXT`), bold or not, whatever its case; none: null.
 */
export function parseHandBack(text: string): HandBack {
  const m = /^\s*(?:[-*]\s+)?\**Status\**:\**\s*(done_with_concerns|needs_context|blocked|done|failed|asks)\b/im.exec(text)
  const word = m?.[1].toLowerCase()
  return { status: word ? (BUILDER[word] ?? (word as HandBackStatus)) : null, text }
}

/** The transcript of the agent an `Agent` call started, found by the meta file next to it; none: null. */
export function agentTranscriptOf(subagentsDir: string, call: string): string | null {
  try {
    for (const n of readdirSync(subagentsDir)) {
      if (!n.endsWith('.meta.json')) continue
      const meta = JSON.parse(readFileSync(join(subagentsDir, n), 'utf8')) as { toolUseId?: string }
      if (meta.toolUseId !== call) continue
      const p = join(subagentsDir, n.replace(/\.meta\.json$/, '.jsonl'))
      return existsSync(p) ? p : null
    }
  } catch {
    /* no subagents yet */
  }
  return null
}

type Line = { type?: string; message?: { id?: string; content?: unknown } }

/**
 * The last thing an agent said, whole: Claude Code writes a message's blocks on separate lines sharing its id, so
 * the last line alone may hold only the tail of the hand-back.
 */
export function lastAssistantText(jsonl: string): string {
  const lines = jsonl
    .split('\n')
    .filter(Boolean)
    .map((l) => {
      try {
        return JSON.parse(l) as Line
      } catch {
        return null
      }
    })
    .filter((l): l is Line => l?.type === 'assistant' && Array.isArray(l.message?.content))
  const last = lines[lines.length - 1]
  if (!last) return ''
  const id = last.message?.id
  const same = id ? lines.filter((l) => l.message?.id === id) : [last]
  return same
    .flatMap((l) => (l.message?.content as { type?: string; text?: string }[]).filter((b) => b.type === 'text').map((b) => b.text ?? ''))
    .join('\n')
    .trim()
}

/** The hand-back of the agent a session's `Agent` call started, from its transcript; unreadable or not ended: null. */
export function handBackOf(session: string, call: string): HandBack | null {
  const path = transcriptPath(session)
  if (!path) return null
  const file = agentTranscriptOf(join(path.replace(/\.jsonl$/, ''), 'subagents'), call)
  if (!file) return null
  try {
    const text = lastAssistantText(readFileSync(file, 'utf8'))
    return text ? parseHandBack(text) : null
  } catch {
    return null
  }
}

/** When the agent a session's `Agent` call started last wrote to its transcript (ms); none yet: null. */
export function agentLastSeen(session: string, call: string): number | null {
  const path = transcriptPath(session)
  if (!path) return null
  const file = agentTranscriptOf(join(path.replace(/\.jsonl$/, ''), 'subagents'), call)
  if (!file) return null
  try {
    return statSync(file).mtimeMs
  } catch {
    return null
  }
}
