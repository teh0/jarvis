import { closeSync, fstatSync, openSync, readdirSync, readFileSync, readSync } from 'node:fs'
import { join } from 'node:path'
import {
  ingestLine,
  linkSubagent,
  newThreadState,
  activeSubagents as activeSubagentsIn,
  endOrphans as endOrphansIn,
  type ThreadState,
  type ThreadEvent,
} from '../shared/thread.js'
import { transcriptPath } from './transcript.js'
import { t } from '../shared/i18n/index.js'

/**
 * Reading a session as it goes: each file is resumed where we left it. The
 * board asks every second and a half; rereading a multi-megabyte transcript
 * every time would be wasted work. The logic itself is pure and lives in
 * `shared/thread.ts`.
 */

/**
 * The complete lines written since `fromOffset` (in bytes), and where to
 * resume. A half-written line waits for next time. A file shorter than before
 * was rewritten: we start over from the beginning.
 */
export function newLines(p: string, fromOffset: number): { lines: string[]; offset: number; restarted: boolean } {
  let fd: number
  try {
    fd = openSync(p, 'r')
  } catch {
    return { lines: [], offset: fromOffset, restarted: false }
  }
  try {
    const size = fstatSync(fd).size
    const restarted = size < fromOffset
    const start = restarted ? 0 : fromOffset
    if (size === start) return { lines: [], offset: start, restarted }
    const buf = Buffer.alloc(size - start)
    readSync(fd, buf, 0, buf.length, start)
    // Split on the newline byte, not on the decoded string: an accented
    // character cut in two at the end shifts nothing.
    const end = buf.lastIndexOf(10)
    if (end < 0) return { lines: [], offset: start, restarted }
    return {
      lines: buf.subarray(0, end).toString('utf8').split('\n'),
      offset: start + end + 1,
      restarted,
    }
  } finally {
    closeSync(fd)
  }
}

type Tracking = {
  /** changes when tracking starts over: the screen then drops what it had */
  generation: string
  state: ThreadState
  /** the sessions of the chain (compactions), in order */
  sessions: string[]
  /** each session's path, once found */
  paths: Map<string, string>
  offsets: Map<string, number>
  /** the subagents already linked to the call that launched them */
  linked: Set<string>
  /** the whole thread read so far, in reading order */
  events: ThreadEvent[]
}

const trackings = new Map<string, Tracking>()

/**
 * A session's subagent transcripts: next to its own, in
 * `<session>/subagents/agent-<agentId>.jsonl`, each with a `.meta.json` that
 * names the call that launched it. Checked on Claude Code 2.1.287.
 */
function subagentsOf(path: string): { agentId: string; p: string; meta: string }[] {
  const dir = join(path.replace(/\.jsonl$/, ''), 'subagents')
  try {
    return readdirSync(dir)
      .filter((n) => /^agent-.+\.jsonl$/.test(n))
      .sort()
      .map((n) => ({
        agentId: n.slice(6, -6),
        p: join(dir, n),
        meta: join(dir, n.replace(/\.jsonl$/, '.meta.json')),
      }))
  } catch {
    return []
  }
}

/** Read what was written to a file since last time; false if it was rewritten. */
function advance(s: Tracking, p: string): boolean {
  const r = newLines(p, s.offsets.get(p) ?? 0)
  if (r.restarted) return false
  for (const l of r.lines) s.events.push(...ingestLine(s.state, l))
  s.offsets.set(p, r.offset)
  return true
}

/** What the thread needs from the ticket: where its folder is. */
export type ThreadSettings = { root?: string }

/**
 * A session's tracking, updated with what was written since the last read:
 * the session first, then its subagents.
 */
export function track(session: string, d: ThreadSettings = {}): Tracking {
  let s = trackings.get(session)
  if (!s) {
    s = {
      generation: `${session}:${Date.now().toString(36)}`,
      state: newThreadState(d.root ?? ''),
      sessions: [session],
      paths: new Map(),
      offsets: new Map(),
      linked: new Set(),
      events: [],
    }
    trackings.set(session, s)
  }
  if (d.root) s.state.root = d.root
  for (let i = 0; i < s.sessions.length && i < 50; i++) {
    const id = s.sessions[i]
    let p = s.paths.get(id)
    if (!p) {
      const found = transcriptPath(id)
      if (!found) break
      p = found
      s.paths.set(id, p)
    }
    if (!advance(s, p)) {
      // Rewritten: reread everything, from a fresh state.
      trackings.delete(session)
      return track(session, d)
    }
    for (const a of subagentsOf(p)) {
      if (!s.linked.has(a.agentId)) {
        try {
          const m = JSON.parse(readFileSync(a.meta, 'utf8')) as { toolUseId?: string }
          if (m.toolUseId) linkSubagent(s.state, a.agentId, m.toolUseId)
          s.linked.add(a.agentId)
        } catch {
          /* no meta yet: we will retry, and the call's result will link it */
        }
      }
      advance(s, a.p)
    }
    if (s.state.continuedIn && !s.sessions.includes(s.state.continuedIn)) s.sessions.push(s.state.continuedIn)
  }
  return s
}

/**
 * A session whose process is gone: the subagents still marked at work died with it. They end at
 * the last thing the session wrote. A session that comes back writes after that.
 */
export function endOrphans(session: string, d: ThreadSettings = {}): void {
  const s = track(session, d)
  if (activeSubagentsIn(s.state) === 0) return
  const last = s.events.reduce((a, e) => (e.at > a ? e.at : a), '')
  s.events.push(...endOrphansIn(s.state, last, t('thread.stoppedWithSession')))
}

/** The number of subagents still working for a session. */
export const activeSubagents = (session: string, d: ThreadSettings = {}): number =>
  activeSubagentsIn(track(session, d).state)

/**
 * A session's thread from index `from`. `generation` changes when tracking
 * starts over: the screen then starts over too.
 */
export function readThread(
  session: string,
  from: number,
  d: ThreadSettings = {},
): { generation: string; total: number; events: ThreadEvent[] } {
  const s = track(session, d)
  return { generation: s.generation, total: s.events.length, events: s.events.slice(from) }
}
