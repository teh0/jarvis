import { appendFileSync, chmodSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, watch as watchFs, writeFileSync, type FSWatcher } from 'node:fs'
import { execFile } from 'node:child_process'
import { join, relative } from 'node:path'
import { structuredPatch } from 'diff'
import type { TrailEvent, TrailHunk } from '../shared/trail.js'
import { endRun, openRun } from './db.js'

/**
 * WHAT A SESSION READS AND WRITES, AS IT DOES IT.
 *
 * Claude Code calls a hook after each Read, Edit, Write: its command drops what it gets (the tool, the
 * file, the subagent, and for a change its exact patch) in the ticket's `trail/inbox/`, one file per
 * call. Jarvis digests them — keeps the gist in `trail/trail.jsonl`, drops the rest (a Read carries the
 * whole file) — and hands each event to the screen at once. Before (Theo, 2026-10-20: « c'est trop de la
 * bricole ? »), the screen guessed: a `git diff` every 1.5 s for the file being written, each subagent's
 * transcript read again every 2.5 s for what it touched, and nothing of the session's own calls.
 *
 * A file per call rather than one shared file: two subagents writing at once never mix their lines, and
 * the hook needs no JSON tool — `cat` and nothing else, so it starts in a few milliseconds.
 */
const dirOf = (folder: string): string => join(folder, 'trail')
const inboxOf = (folder: string): string => join(dirOf(folder), 'inbox')
const logOf = (folder: string): string => join(dirOf(folder), 'trail.jsonl')

/** The hook's command, written next to the session's settings. */
export function trailHookFile(folder: string): string {
  mkdirSync(inboxOf(folder), { recursive: true })
  const path = join(folder, 'hook-trail.sh')
  writeFileSync(
    path,
    [
      '#!/usr/bin/env bash',
      '# Écrit par Jarvis. Dépose chaque fichier lu ou écrit par la session, pour que Jarvis le montre.',
      'd="$(cd "$(dirname "$0")" && pwd)/trail/inbox"',
      // Written aside then renamed: Jarvis never reads a half-written call.
      'f="$d/$(date +%s)-$$-$RANDOM"',
      'cat > "$f.part" && mv "$f.part" "$f.json"',
      'exit 0',
      '',
    ].join('\n'),
    'utf8',
  )
  chmodSync(path, 0o755)
  return path
}

/** The tools whose calls go on the trail: files once done, commands when they start and when they end. */
export const TRAIL_MATCHER = 'Read|Edit|MultiEdit|Write|NotebookEdit|Bash|mcp__atelier__ask'

type Payload = {
  session_id?: string
  hook_event_name?: string
  tool_name?: string
  tool_use_id?: string
  tool_input?: { file_path?: string; notebook_path?: string; content?: string; command?: string; description?: string; subagent_type?: string; questions?: { question?: string }[] }
  tool_response?: { type?: string; structuredPatch?: TrailHunk[] | null; content?: string; stdout?: string; stderr?: string } | null
  error?: string
  agent_id?: string
  agent_type?: string
  last_assistant_message?: string
  transcript_path?: string
}

/** The `Agent` call that started a subagent, read once from its meta file next to the session's transcript. */
const agentCalls = new Map<string, string>()
function callOf(transcript: string | undefined, agent: string): string {
  if (!agent || !transcript) return ''
  const known = agentCalls.get(agent)
  if (known !== undefined) return known
  try {
    const meta = JSON.parse(readFileSync(join(transcript.replace(/\.jsonl$/, ''), 'subagents', `agent-${agent}.meta.json`), 'utf8')) as { toolUseId?: string }
    agentCalls.set(agent, meta.toolUseId ?? '')
    return meta.toolUseId ?? ''
  } catch {
    return ''
  }
}

/**
 * An agent's start or end, for a mission's runs (db.ts): the Agent call that starts it — from the brain,
 * or from another agent (`agent_id` names that one) —, and the SubagentStop that ends it.
 */
function recordRun(p: Payload, at: string): void {
  const tool = p.tool_name ?? ''
  if (p.hook_event_name === 'PreToolUse' && (tool === 'Agent' || tool === 'Task') && p.tool_use_id && p.session_id)
    openRun({
      id: p.tool_use_id,
      session: p.session_id,
      parent: p.agent_id ? callOf(p.transcript_path, p.agent_id) : '',
      agent: p.tool_input?.subagent_type ?? 'general-purpose',
      description: p.tool_input?.description ?? '',
      at,
    })
  else if (p.hook_event_name === 'PostToolUseFailure' && (tool === 'Agent' || tool === 'Task') && p.tool_use_id) endRun(p.tool_use_id, at, p.error ?? '', true)
  else if (p.hook_event_name === 'SubagentStop' && p.agent_id) {
    const call = callOf(p.transcript_path, p.agent_id)
    if (call) endRun(call, at, p.last_assistant_message ?? '')
  }
}

/** One call, as the screen needs it; null for what it doesn't show. */
export function eventOf(p: Payload, at: number): TrailEvent | null {
  const tool = p.tool_name ?? ''
  // A question to the person, and who asks it: the screen moves the ticket its agent works on to « T'attend » until
  // it's answered (Theo, 2026-10-22: « T'attend » read from facts).
  if (tool === 'mcp__atelier__ask')
    return {
      at,
      kind: 'ask',
      file: '',
      agent: p.agent_id ?? '',
      call: callOf(p.transcript_path, p.agent_id ?? ''),
      ...(p.session_id ? { session: p.session_id } : {}),
      id: p.tool_use_id ?? '',
      description: p.tool_input?.questions?.[0]?.question ?? '',
      state: p.hook_event_name === 'PreToolUse' ? 'running' : 'done',
    }
  if (tool === 'Bash') {
    const r = p.tool_response
    const failed = p.hook_event_name === 'PostToolUseFailure'
    const output = failed ? (p.error ?? '') : [r?.stdout ?? '', r?.stderr ?? ''].filter(Boolean).join('\n')
    return {
      at,
      kind: 'command',
      file: '',
      agent: p.agent_id ?? '',
      call: callOf(p.transcript_path, p.agent_id ?? ''),
      ...(p.session_id ? { session: p.session_id } : {}),
      id: p.tool_use_id ?? '',
      command: (p.tool_input?.command ?? '').slice(0, 2000),
      description: p.tool_input?.description ?? '',
      state: p.hook_event_name === 'PreToolUse' ? 'running' : failed ? 'failed' : 'done',
      // Its end: what one reads of a terminal after the fact.
      output: output.split('\n').slice(-60).join('\n').slice(-6000),
    }
  }
  const file = p.tool_input?.file_path ?? p.tool_input?.notebook_path ?? ''
  if (!file) return null
  const kind = tool === 'Read' ? 'read' : /^(Edit|MultiEdit|Write|NotebookEdit)$/.test(tool) ? 'edit' : null
  if (!kind) return null
  const event: TrailEvent = { at, kind, file, agent: p.agent_id ?? '', call: callOf(p.transcript_path, p.agent_id ?? ''), ...(p.session_id ? { session: p.session_id } : {}) }
  if (kind === 'edit') {
    const r = p.tool_response
    if (r?.type === 'create') {
      // A new file: all its lines come in (capped: a huge file is shown by its start).
      const lines = (p.tool_input?.content ?? r.content ?? '').split('\n').slice(0, 400)
      event.created = true
      event.hunks = [{ oldStart: 0, oldLines: 0, newStart: 1, newLines: lines.length, lines: lines.map((l) => `+${l}`) }]
    } else if (Array.isArray(r?.structuredPatch)) {
      event.hunks = r.structuredPatch.slice(0, 20).map((h) => ({ ...h, lines: h.lines.slice(0, 200) }))
    }
  }
  return event
}

/** The calls dropped since the last time, digested into the log; the new events, oldest first. */
function digest(folder: string): TrailEvent[] {
  const inbox = inboxOf(folder)
  let calls: { path: string; at: number }[]
  try {
    // In the order they were written: the file's time is to the nanosecond, its name to the second.
    calls = readdirSync(inbox)
      .filter((n) => n.endsWith('.json'))
      .map((n) => ({ path: join(inbox, n), at: statSync(join(inbox, n)).mtimeMs }))
      .sort((a, b) => a.at - b.at)
  } catch {
    return []
  }
  const fresh: TrailEvent[] = []
  for (const { path, at } of calls) {
    try {
      const p = JSON.parse(readFileSync(path, 'utf8')) as Payload
      recordRun(p, new Date(at).toISOString())
      const e = eventOf(p, Math.round(at))
      if (e) fresh.push(e)
    } catch {
      /* a call we can't read: dropped */
    }
    rmSync(path, { force: true })
  }
  if (fresh.length) {
    mkdirSync(dirOf(folder), { recursive: true })
    appendFileSync(logOf(folder), fresh.map((e) => `${JSON.stringify(e)}\n`).join(''), 'utf8')
  }
  return fresh
}

/** The whole trail of a ticket so far. */
export function trailOf(folder: string): TrailEvent[] {
  digest(folder)
  return logged(folder)
}

/** What the log holds, without digesting what waits: the inbox stays the watcher's to hand on. */
function logged(folder: string): TrailEvent[] {
  if (!existsSync(logOf(folder))) return []
  return readFileSync(logOf(folder), 'utf8')
    .split('\n')
    .filter(Boolean)
    .flatMap((l) => {
      try {
        return [JSON.parse(l) as TrailEvent]
      } catch {
        return []
      }
    })
}

/** Each new call as it lands, while the ticket's page is open. */
export function watchTrail(folder: string, notify: (events: TrailEvent[]) => void): FSWatcher | null {
  try {
    mkdirSync(inboxOf(folder), { recursive: true })
    let timer: NodeJS.Timeout | null = null
    return watchFs(inboxOf(folder), () => {
      if (timer) return
      timer = setTimeout(() => {
        timer = null
        const fresh = digest(folder)
        if (fresh.length) notify(fresh)
      }, 40)
    })
  } catch {
    return null
  }
}

/**
 * THE SAFETY NET: every file that changes in the ticket's folder, whatever changed it.
 *
 * The hook sees Edit and Write; a session that rewrites a file with a script (`python3 - <<EOF`, `sed -i`)
 * goes unseen there (APP-3, 2026-10-20: 36 such rewrites in one task, an empty code window). The folder
 * itself is watched: a file that changes, unless the hook already told it, becomes an edit with its
 * exact lines — against what it was before, or against the last commit the first time.
 */
const SKIPPED = /(^|\/)(\.git|node_modules|build|dist|\.gradle|\.dart_tool|Pods|DerivedData|\.next|\.turbo|\.expo|coverage|\.build|\.swiftpm|\.idea)(\/|$)/

export function watchWorktree(root: string, folder: string, notify: (events: TrailEvent[]) => void): FSWatcher | null {
  if (!root || !existsSync(root)) return null
  const seen = new Map<string, string>()
  const timers = new Map<string, NodeJS.Timeout>()
  const before = (file: string): Promise<string> =>
    seen.has(file)
      ? Promise.resolve(seen.get(file) ?? '')
      : new Promise((done) => execFile('git', ['-C', root, 'show', `HEAD:${relative(root, file)}`], { maxBuffer: 4 << 20 }, (err, out) => done(err ? '' : String(out))))
  const changed = async (file: string): Promise<void> => {
    let now: string
    try {
      if (statSync(file).size > 512 * 1024) return
      now = readFileSync(file, 'utf8')
    } catch {
      return
    }
    if (now.includes('\0')) return
    const was = await before(file)
    seen.set(file, now)
    if (was === now) return
    // The hook already told this change, with who made it: not twice.
    const told = logged(folder).some((e) => e.kind === 'edit' && !e.watched && e.file === file && Date.now() - e.at < 4000)
    if (told) return
    const patch = structuredPatch(file, file, was, now, '', '', { context: 3 })
    const hunks = patch.hunks.slice(0, 20).map((h) => ({ oldStart: h.oldStart, oldLines: h.oldLines, newStart: h.newStart, newLines: h.newLines, lines: h.lines.slice(0, 200) }))
    if (!hunks.length) return
    const event: TrailEvent = { at: Date.now(), kind: 'edit', file, agent: '', call: '', hunks, watched: true, ...(was === '' ? { created: true } : {}) }
    mkdirSync(dirOf(folder), { recursive: true })
    appendFileSync(logOf(folder), `${JSON.stringify(event)}\n`, 'utf8')
    notify([event])
  }
  try {
    return watchFs(root, { recursive: true }, (_type, name) => {
      if (!name || SKIPPED.test(name)) return
      const file = join(root, name)
      clearTimeout(timers.get(file))
      // Settled first: a write in several steps is one change; the hook, if any, lands meanwhile.
      timers.set(
        file,
        setTimeout(() => {
          timers.delete(file)
          void changed(file)
        }, 1500),
      )
    })
  } catch {
    return null
  }
}
