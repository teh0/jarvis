import {
  mkdirSync,
  readFileSync,
  writeFileSync,
  existsSync,
  readdirSync,
  rmSync,
  chmodSync,
  watch as watchFs,
  type FSWatcher,
} from 'node:fs'
import { join, basename } from 'node:path'

import type { Ask } from '../shared/entities.js'
import { TRAIL_MATCHER, trailHookFile } from './trail.js'
import { splitLiveAsks } from '../shared/questions.js'


/**
 * A ticket's draft is a FILE, not a database row or a piece of UI state. That
 * is what lets the agent write it with `Write` and `Edit` — its native tools —
 * while the atelier watches it change. No protocol, no MCP server, a single
 * source of truth.
 */
let root = ''

export function init(dir: string): void {
  root = join(dir, 'tickets')
  mkdirSync(root, { recursive: true })
}

export const folderOf = (id: string): string => join(root, id)
export const pathOf = (id: string): string => join(root, id, 'ticket.md')

/** A short id, sorted by creation, that doesn't look like a GitHub number. */
export const newId = (): string => `t${Date.now().toString(36)}`

/**
 * A draft is born EMPTY. The template is no longer put in it: it told the agent
 * what to write, and the user read those instructions instead of the ticket.
 * The sections now live in the system prompt.
 */
export function create(id: string): string {
  mkdirSync(folderOf(id), { recursive: true })
  const path = pathOf(id)
  if (!existsSync(path)) writeFileSync(path, '# \n', 'utf8')
  return path
}

export const read = (id: string): string => {
  try {
    return readFileSync(pathOf(id), 'utf8')
  } catch {
    return ''
  }
}

/**
 * Watches the file. `fs.watch` fires several times for a single write — an
 * editor often writes in two steps — so we debounce before notifying.
 */
export function watch(id: string, notify: (text: string) => void): FSWatcher | null {
  try {
    let timer: NodeJS.Timeout | null = null
    const w = watchFs(folderOf(id), () => {
      if (timer) clearTimeout(timer)
      timer = setTimeout(() => notify(read(id)), 60)
    })
    return w
  } catch {
    return null
  }
}

/**
 * A QUESTION WAITS FOR ITS ANSWER, AND THE SESSION WITH IT.
 *
 * `ask` (the atelier's MCP server) waits for the human's answer for up to
 * an hour. Since v2.1.212, Claude Code moves any MCP call lasting more than two
 * minutes to the background: the model gets a task number and CARRIES ON
 * WITHOUT THE ANSWER. Seen on 2026-10-10 during a demo ("is still running after
 * 120s. It was moved to the background as task…").
 *
 * The official variable `CLAUDE_CODE_MCP_AUTO_BACKGROUND_MS=0` turns this off.
 * Checked on 2026-10-10 on Claude Code 2.1.287, with an MCP tool that sleeps
 * 150 s: without it the call goes to the background, with it the call stays
 * blocking and the model gets the result.
 *
 * It goes in the pseudo-terminal's environment, not in the settings: that's the
 * only door that doesn't depend on when the CLI reads its variables.
 */
export const SESSION_ENV: Readonly<Record<string, string>> = {
  CLAUDE_CODE_MCP_AUTO_BACKGROUND_MS: '0',
  // Jarvis's terminal shows a link under its text (OSC 8): Claude Code then
  // writes « TRA-2 · title », clickable, instead of the bare address.
  FORCE_HYPERLINK: '1',
}

/**
 * The timeout given to OUR MCP server, per call: the hour `ask` waits,
 * plus a margin. Without it, a stdio call that stays silent for 30 minutes is
 * cut off with an error (`CLAUDE_CODE_MCP_TOOL_IDLE_TIMEOUT`, the default for
 * stdio servers) — before the wait is over. The docs say so: a per-server
 * `timeout` raises that idle window to at least its value. Checked on
 * 2026-10-10 at small scale (idle 20 s, timeout 200 s, 30 s tool: it succeeds;
 * without the timeout: error).
 */
export const ATELIER_SERVER_TIMEOUT_MS = 65 * 60 * 1000

/**
 * The settings passed to the session: it can only write the draft.
 * The deny rule holds even with --dangerously-skip-permissions — checked on
 * 2026-10-07 — so we can drop every permission prompt without opening the repo
 * to writes.
 */
/**
 * A session never reads a secret's value: it uses `$NAME`, which Jarvis put in
 * its environment from the project's store. These refusals hold even with
 * permissions skipped (checked on 2026-10-12). A determined command gets
 * around them; they stop the ordinary slip, and the transcripts are scanned
 * for what gets through. `.env.example` stays readable: names, no values.
 */
export const SECRET_DENY: readonly string[] = [
  'Read(**/.env)',
  'Read(**/.env.local)',
  'Read(**/.env.*.local)',
  'Read(**/.env.production)',
  'Read(**/.env.development)',
  // The one secret a session just asked for, to source in a command, not to read.
  'Read(**/secrets.env)',
  'Bash(printenv*)',
  'Bash(env)',
  'Bash(cat .env*)',
  'Bash(cat *.env*)',
]

/** A session's `secrets.env` (one secret it asked for): gone with the session. */
export function clearSecretsFile(id: string): void {
  rmSync(join(folderOf(id), 'secrets.env'), { force: true })
}

/** What the ticket session reads right after a compaction: where its memory is. */
export const AFTER_COMPACT = [
  'Your conversation was just summarized. Before going on:',
  '- load the jarvis:ticket skill again;',
  '- read the ticket (ticket_read): the request, then the plan and its ticked boxes, are your memory;',
  '- `git log` says what is committed. A ticked or committed task is done: never redo it.',
  'Trust the ticket and git over the summary.',
].join('\n')

const afterCompactFile = (id: string): string => join(folderOf(id), 'after-compact.md')

export function settingsFile(id: string, writes = false, suffix = '', memory = ''): string {
  if (suffix === 'ticket') writeFileSync(afterCompactFile(id), `${AFTER_COMPACT}\n`, 'utf8')
  // One file per session when needed: the ticket session keeps its own, with
  // its after-compaction note.
  const path = join(folderOf(id), `settingsFile${suffix ? `-${suffix}` : ''}.json`)
  writeFileSync(
    path,
    // A single rule: for files, Claude Code only looks at "Edit(path)", and it
    // already covers Write and NotebookEdit. The other two did nothing, and it
    // said so on every launch.
    //
    // The cleanup doesn't touch the repo: it writes a ticket. The ticket session
    // has nothing else to do — and it works in a worktree that belongs to this
    // ticket alone, so what it breaks only breaks there.
    JSON.stringify({
      permissions: { deny: [...(writes ? [] : ['Edit(./**)']), ...SECRET_DENY] },
      // The client's repo never names the tool: no « Co-Authored-By: Claude », no « Generated with
      // Claude Code », in a commit or a PR (Theo, 2026-10-13).
      attribution: { commit: '', pr: '' },
      // One memory per project (Theo, 2026-10-14): a ticket's worktree, a release's folder and a
      // discussion all read and write the memory of the project's own folder, not one each.
      ...(memory ? { autoMemoryDirectory: memory } : {}),
      // The `AskUserQuestion` call is diverted to the UI. The timeout is long
      // because it waits for a human; past it, the hook hands back control and
      // the question shows in the terminal.
      hooks: {
        PreToolUse: [
          { matcher: 'Bash|mcp__atelier__ask', hooks: [{ type: 'command', command: `"${trailHookFile(folderOf(id))}"`, timeout: 5 }] },
          // An agent starts: a mission's run opens (main/trail.ts, db.ts openRun).
          { matcher: 'Agent|Task', hooks: [{ type: 'command', command: `"${trailHookFile(folderOf(id))}"`, timeout: 5 }] },
          {
            matcher: 'AskUserQuestion',
            // The path is QUOTED: a hook's command goes through a shell, and
            // our data folder is called "Application Support". Unprotected, the
            // space splits the command in two and the hook fails SILENTLY — the
            // question then goes to the terminal as if nothing happened.
            // Measured on 2026-10-08.
            hooks: [{ type: 'command', command: `"${hookFile(id)}"`, timeout: 3600 }],
          },
        ],
        // Each file read or written, by the session or one of its subagents, with a change's exact lines:
        // the ticket's page shows them as they happen (main/trail.ts).
        // A command shows from its start, its output once it ends — or fails.
        PostToolUse: [{ matcher: TRAIL_MATCHER, hooks: [{ type: 'command', command: `"${trailHookFile(folderOf(id))}"`, timeout: 5 }] }],
        // An agent ends: its run closes, with its hand-back.
        SubagentStop: [{ hooks: [{ type: 'command', command: `"${trailHookFile(folderOf(id))}"`, timeout: 5 }] }],
        PostToolUseFailure: [{ matcher: 'Bash|Agent|Task|mcp__atelier__ask', hooks: [{ type: 'command', command: `"${trailHookFile(folderOf(id))}"`, timeout: 5 }] }],
        // Claude Code itself says when it starts answering and when it's done.
        // We no longer guess it from the terminal stream, which also moves when
        // you type and when the TUI redraws.
        UserPromptSubmit: [
          { hooks: [{ type: 'command', command: `"${busyHookFile(id)}" start`, timeout: 5 }] },
        ],
        Stop: [
          { hooks: [{ type: 'command', command: `"${busyHookFile(id)}" stop`, timeout: 5 }] },
        ],
        // A marker can be left behind if the session dies mid-turn. Startup
        // sweeps it, and so does the pseudo-terminal's death: a state is only
        // worth something if something puts it right.
        SessionStart: [
          { hooks: [{ type: 'command', command: `"${busyHookFile(id)}" stop`, timeout: 5 }] },
          // The ticket session lives long (decision 021): after a compaction, its
          // memory is the ticket, not its summary. What the hook prints joins its
          // context — Superpowers does the same with its ledger.
          ...(suffix === 'ticket'
            ? [{ matcher: 'compact', hooks: [{ type: 'command', command: `cat "${afterCompactFile(id)}"`, timeout: 5 }] }]
            : []),
        ],
      },
    }),
    'utf8',
  )
  return path
}

/**
 * The MCP file passed to a session. The repo's if it exists, otherwise an empty
 * file — because with `--strict-mcp-config`, passing nothing means refusing
 * everything, and that's exactly what we want: a project gets what it declares,
 * and nothing from the machine.
 */
export function mcpConfig(
  id: string,
  repo: string,
  d: { phase: string; server: string; dbPath: string; session: string; project?: string; /** where a mission's working folder goes */ worktrees?: string },
  /** servers Jarvis adds itself (Framelink, one per Figma account): their secrets are `${VAR}` only */
  extra: Record<string, unknown> = {},
): string {
  // The repo's servers, as it declares them — the project stays the source of
  // trust.
  let servers: Record<string, unknown> = {}
  try {
    const own = join(repo, '.mcp.json')
    if (existsSync(own)) servers = JSON.parse(readFileSync(own, 'utf8'))?.mcpServers ?? {}
  } catch {
    // An unreadable .mcp.json must not stop the session from starting.
  }

  // And ours, on top. It's through this one that the agent reads and writes the
  // ticket: as long as it was a file, "overwrite nothing, append and sign" was
  // an instruction we hoped would be followed. Here, no operation rewrites the
  // original need.
  const merged = {
    mcpServers: {
      ...servers,
      ...extra,
      atelier: {
        command: process.execPath,
        args: [
          d.server,
          '--ticket', id,
          '--phase', d.phase,
          '--db', d.dbPath,
          // The ticket's folder: that's where questions are dropped and answers
          // arrive. Same meeting point as the hook, another door.
          '--folder', folderOf(id),
          '--session', d.session,
          // A discussion: the project its tickets are created in.
          ...(d.project ? ['--project', d.project] : []),
          ...(d.worktrees ? ['--worktrees', d.worktrees] : []),
        ],
        env: { ELECTRON_RUN_AS_NODE: '1' },
        // `ask` waits for a human for up to an hour: see ATELIER_SERVER_TIMEOUT_MS.
        timeout: ATELIER_SERVER_TIMEOUT_MS,
      },
    },
  }
  // The ticket session has its own: the cleanup's never overwrites it.
  const file = d.phase === 'ticket' ? `mcp-${d.phase}.json` : 'mcp.json'
  const path = join(folderOf(id), file)
  mkdirSync(folderOf(id), { recursive: true })
  writeFileSync(path, JSON.stringify(merged, null, 2), 'utf8')
  return path
}

/** Deletes a draft's folder — called when its ticket is deleted. */
export function remove(id: string): void {
  try {
    rmSync(folderOf(id), { recursive: true, force: true })
  } catch {
    /* already gone */
  }
}


// ── The agent's questions ───────────────────────────────────────────────────
//
// The agent calls `AskUserQuestion`. A `PreToolUse` hook intercepts the call
// BEFORE it reaches the terminal, drops the question here, and WAITS. The
// screen shows it as a card, the answer comes back through a second file, and
// the hook hands it to the agent as its tool's result.
//
// The meeting point is a file and not a socket, for the same reason the ticket
// is a file: no protocol, no port, nothing to restore after a restart. And the
// names are FLAT, not in a subfolder, because watching the folder isn't
// recursive.
//
// Measured on 2026-10-08: the hook's payload carries the questions in full
// structure (question, header, options[label, description], multiSelect) and
// the `session_id`, and an answer returned through the deny reason is indeed
// taken by the agent as the answer to ITS question.

const askPath = (id: string, qid: string): string => join(folderOf(id), `ask-${qid}.json`)
const replyPath = (id: string, qid: string): string => join(folderOf(id), `ask-${qid}.reply`)

/**
 * The questions asked and not yet answered, oldest first.
 * Those of a closed session go away along the way: see `splitLiveAsks`.
 */
export function pendingAsks(id: string, closed: ReadonlySet<string> = new Set()): Ask[] {
  const { live, dead } = splitLiveAsks(readAsks(id), closed)
  for (const a of dead) {
    rmSync(askPath(id, a.qid), { force: true })
    rmSync(replyPath(id, a.qid), { force: true })
  }
  return live
}

function readAsks(id: string): Ask[] {
  let names: string[]
  try {
    names = readdirSync(folderOf(id))
  } catch {
    return []
  }
  // A question ALREADY answered is no longer one. The hook deletes both files
  // when it takes back control, but between our write and its wake-up up to
  // half a second goes by: without this filter, the card flickers back for a
  // beat.
  const replied = new Set(
    names.filter((n) => n.startsWith('ask-') && n.endsWith('.reply')).map((n) => n.slice(4, -6)),
  )
  return names
    .filter((n) => n.startsWith('ask-') && n.endsWith('.json'))
    .map((n) => n.slice(4, -5))
    .filter((qid) => !replied.has(qid))
    .sort()
    .flatMap((qid) => {
      try {
        const d = JSON.parse(readFileSync(askPath(id, qid), 'utf8'))
        const questions = d?.tool_input?.questions
        // The hook gives us the `session_id`: a question belongs to the session
        // that asked it. Without it, it would float above the ticket with no way
        // to tell who is waiting.
        return Array.isArray(questions)
          ? // An open question comes with its field and no options: the screen reads an empty list.
            [{
              qid,
              session: String(d?.session_id ?? ''),
              ...(d?.later === true ? { later: true } : {}),
              questions: questions.map((q) => ({ ...q, options: Array.isArray(q?.options) ? q.options : [] })),
            }]
          : []
      } catch {
        // Half written: the next notification will read it whole.
        return []
      }
    })
}

const REPLY_LEAD = "Réponse de l'utilisateur, recueillie par Jarvis dans son interface : "

/**
 * Answering means dropping the file the hook waits for.
 *
 * We DENY the tool and put the answer in the reason: it's the only channel a
 * hook has to talk to the agent. Checked on 2026-10-08, the agent takes it —
 * but only because it answers a question it asked. The same sentence injected
 * without a question was rejected as an injection attempt, rightly so. This
 * channel is therefore only valid here.
 */
export function replyAsk(id: string, qid: string, answer: string): void {
  writeFileSync(
    replyPath(id, qid),
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: 'deny',
        permissionDecisionReason: `${REPLY_LEAD}${answer}`,
      },
    }),
    'utf8',
  )
}

/** A kept question the person answered: its questions, and the answer as the screen wrote it. */
export type KeptAnswer = { qid: string; questions: string[]; answer: string }

/**
 * The kept questions (`later`) answered, oldest first: nobody waits on them, Jarvis brings each
 * answer back to its session as a message, then `dropAsk`s it.
 */
export function answeredKeptAsks(id: string): KeptAnswer[] {
  let names: string[]
  try {
    names = readdirSync(folderOf(id))
  } catch {
    return []
  }
  return names
    .filter((n) => n.startsWith('ask-') && n.endsWith('.reply'))
    .map((n) => n.slice(4, -6))
    .sort()
    .flatMap((qid) => {
      try {
        const d = JSON.parse(readFileSync(askPath(id, qid), 'utf8'))
        if (d?.later !== true) return []
        const reason = String(JSON.parse(readFileSync(replyPath(id, qid), 'utf8'))?.hookSpecificOutput?.permissionDecisionReason ?? '')
        const questions = Array.isArray(d?.tool_input?.questions) ? d.tool_input.questions.map((q: { question?: unknown }) => String(q?.question ?? '')) : []
        return [{ qid, questions, answer: reason.startsWith(REPLY_LEAD) ? reason.slice(REPLY_LEAD.length) : reason }]
      } catch {
        // Half written, or its question gone: the next tick reads it whole.
        return []
      }
    })
}

/** A question done with: its file and its answer go. */
export function dropAsk(id: string, qid: string): void {
  rmSync(askPath(id, qid), { force: true })
  rmSync(replyPath(id, qid), { force: true })
}

/** Is this question file a kept one? Kept questions outlive their session and Jarvis's restarts. */
const isKept = (path: string): boolean => {
  try {
    return JSON.parse(readFileSync(path, 'utf8'))?.later === true
  } catch {
    return false
  }
}

/**
 * The hook, written next to the draft it serves.
 *
 * It waits for up to an hour. If it got nothing, it exits SILENTLY: the
 * question then follows its normal course and shows in the terminal. The UI is
 * the comfortable path, the terminal stays the emergency exit — we never lose a
 * question because the screen was closed.
 */
/**
 * The "this agent is answering" marker.
 *
 * Reading activity from the terminal stream was a PROXY: it also moves when you
 * type, and when the TUI redraws. Claude Code says exactly when it starts and
 * when it's done — `UserPromptSubmit` at the start, `Stop` at the end. A
 * contract beats a guess, and it's the same lesson as for questions.
 *
 * The marker is named after the `session_id`: it's the session that works, not
 * the terminal that shows it.
 */
export function busyHookFile(id: string): string {
  const path = join(folderOf(id), 'hook-busy.sh')
  writeFileSync(
    path,
    [
      '#!/usr/bin/env bash',
      "# Écrit par Jarvis. Pose un témoin tant que l'agent répond.",
      'd="$(cd "$(dirname "$0")" && pwd)"',
      'charge="$(cat)"',
      // sed rather than a JSON tool: a hook must start in a few milliseconds,
      // and we only look for one field in a known format.
      'sid=$(printf %s "$charge" | sed -n \'s/.*"session_id"[[:space:]]*:[[:space:]]*"\\([^"]*\\)".*/\\1/p\')',
      '[ -n "$sid" ] || exit 0',
      'case "$1" in',
      // "vu" (seen) stays after the turn ends: the session has answered at
      // least once. An idle session that hasn't said anything yet is starting;
      // one that has already spoken has handed back control, and it's waiting
      // for you.
      '  start) : > "$d/busy-$sid"; : > "$d/vu-$sid" ;;',
      '  stop)  rm -f "$d/busy-$sid" ;;',
      'esac',
      'exit 0',
      '',
    ].join('\n'),
    'utf8',
  )
  chmodSync(path, 0o755)
  return path
}

/**
 * The sessions answering right now, according to their markers.
 *
 * A CLOSED session's marker is ignored, and removed along the way: a finished
 * session no longer answers, whatever a leftover file says. Cleanup happens on
 * close; this catches what slipped through (a session killed before its `Stop`
 * hook, an atelier cut off abruptly).
 */
export function busySessions(id: string, closed: ReadonlySet<string> = new Set()): string[] {
  let busyIds: string[]
  try {
    busyIds = readdirSync(folderOf(id))
      .filter((n) => n.startsWith('busy-'))
      .map((n) => n.slice(5))
  } catch {
    return []
  }
  return busyIds.filter((sid) => {
    if (!closed.has(sid)) return true
    clearBusy(id, sid)
    return false
  })
}

/** Has the session already started answering once? See the "vu" marker. */
export const hasResponded = (id: string, session: string): boolean =>
  existsSync(join(folderOf(id), `vu-${session}`))

/**
 * A dead session's questions are no longer questions.
 *
 * The hook that was waiting died with it: the file stays, the screen shows it,
 * and answering would write an answer nobody reads. So we remove them when the
 * pseudo-terminal dies — a state is only worth something if something puts it
 * right.
 */
export function clearAsks(id: string, session: string, recordResume = false): void {
  let names: string[]
  try {
    names = readdirSync(folderOf(id))
  } catch {
    return
  }
  for (const n of names) {
    if (!n.startsWith('ask-') || !n.endsWith('.json')) continue
    try {
      const d = JSON.parse(readFileSync(join(folderOf(id), n), 'utf8'))
      // A kept question waits on no one: it stays for the person.
      if (String(d?.session_id ?? '') !== session || d?.later === true) continue
      if (recordResume) recordResumeNote(id, join(folderOf(id), n))
      rmSync(join(folderOf(id), n), { force: true })
      rmSync(join(folderOf(id), `${n.slice(0, -5)}.reply`), { force: true })
    } catch {
      /* half written, or already gone */
    }
  }
}

/**
 * At startup, every pending question is an orphan.
 *
 * A waiting hook is a child process of the session, itself a child of the
 * pseudo-terminal: if the atelier is gone, so are all three. The file, though,
 * survives — and the screen then showed a question nobody was listening to. You
 * answered it, the answer file was written, and nothing happened.
 *
 * So the rule is absolute and provable: at launch, no hook from the previous
 * launch is running. We sweep.
 */
export function sweepAsks(): void {
  let tickets: string[]
  try {
    tickets = readdirSync(root)
  } catch {
    return
  }
  for (const t of tickets) {
    let names: string[]
    try {
      names = readdirSync(join(root, t))
    } catch {
      continue
    }
    for (const n of names) {
      // `ecrit-`: the write markers an older Jarvis dropped, which nothing reads anymore.
      if (!n.startsWith('ask-') && !n.startsWith('busy-') && !n.startsWith('ecrit-')) continue
      // A kept question, and its answer, wait on no process: they stay (`answeredKeptAsks`).
      if (n.startsWith('ask-') && isKept(join(root, t, n.replace(/\.reply$/, '.json')))) continue
      // Before deleting a question, we note it existed: the session that resumes
      // doesn't know it was waiting for an answer, and would sit at the prompt
      // saying nothing.
      if (n.endsWith('.json')) recordResumeNote(t, join(root, t, n))
      rmSync(join(root, t, n), { force: true })
    }
  }
}

/** The path of a session's resume note. */
const resumeNotePath = (id: string, session: string): string =>
  join(folderOf(id), `relance-${session}.txt`)

/**
 * Note that a session was cut off while it was waiting for an answer.
 *
 * Resuming a session doesn't tell it what happened: its tool call never got an
 * answer, and it finds itself at the prompt not knowing it was waiting. The
 * note is PREFILLED on restart, not sent — we stay free to ask it something
 * else.
 */
function recordResumeNote(ticket: string, askFile: string): void {
  try {
    const d = JSON.parse(readFileSync(askFile, 'utf8'))
    const session = String(d?.session_id ?? '')
    const count = Array.isArray(d?.tool_input?.questions) ? d.tool_input.questions.length : 0
    if (!session || count === 0) return
    writeFileSync(
      resumeNotePath(ticket, session),
      count > 1
        ? `Tu m'avais posé ${count} questions, et Jarvis a été relancé avant que j'y réponde. Repose-les.`
        : "Tu m'avais posé une question, et Jarvis a été relancé avant que j'y réponde. Repose-la.",
      'utf8',
    )
  } catch {
    /* half written: too bad, we delete without a note */
  }
}

/**
 * Set a resume note by hand: the session will get it when it resumes.
 * That's how a test result gets back to a ticket session whose terminal is dead
 * (decision 015).
 */
export function setResumeNote(id: string, session: string, text: string): void {
  mkdirSync(folderOf(id), { recursive: true })
  writeFileSync(resumeNotePath(id, session), text, 'utf8')
}

/**
 * What a session is told at launch, passed on its command line. Claude Code keeps only the first
 * line of that argument: a request typed in the new-ticket dialog, a resume note, lost everything
 * after their first line. Several lines go into a file of the ticket's folder (open to the
 * session), and the session is told, in one line, to read it whole.
 */
export function openingMessage(id: string, text: string): string {
  if (!text.includes('\n')) return text
  const path = join(folderOf(id), 'opening.md')
  writeFileSync(path, text, 'utf8')
  return `Your opening message is in ${path}: read it whole with Read, then act on it.`
}

/** A session's resume note, consumed along the way. */
export function takeResumeNote(id: string, session: string): string | null {
  const path = resumeNotePath(id, session)
  try {
    const text = readFileSync(path, 'utf8')
    rmSync(path, { force: true })
    return text.trim() || null
  } catch {
    return null
  }
}

/**
 * An image attached to a ticket, written to its folder.
 *
 * The agent doesn't get an attachment: it gets a PATH, which it opens with
 * `Read` like any other file. The draft's folder is already open to it through
 * `--add-dir`, so there's nothing else to allow.
 */
/**
 * Attach an image to a ticket. Returns the address that both displays it AND
 * can be read.
 *
 * The file stays on disk, in the ticket's folder: the agent opens it with Read,
 * because a screenshot often IS the request — ours carried four paragraphs of
 * text nobody read.
 */
export function attachImage(id: string, name: string, data: Uint8Array): string {
  const dir = join(folderOf(id), 'images')
  mkdirSync(dir, { recursive: true })
  // A file name coming from the clipboard can contain anything.
  const safeName = name.replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+/, '') || 'image.png'
  const path = join(dir, `${Date.now().toString(36)}-${safeName}`)
  writeFileSync(path, data)
  // We return an ADDRESS, not a path, and not a `file://`: Chromium refuses to
  // load a local file from a page served over http, which is the case in
  // development. Our protocol works on both sides, and it's encoded — our
  // folder goes through "Application Support", whose space would split an
  // image's Markdown syntax in two.
  return `atelier://image/${id}/${encodeURIComponent(basename(path))}`
}

/** The marker survives a killed session: we remove it when the session dies. */
export function clearBusy(id: string, session: string): void {
  try {
    rmSync(join(folderOf(id), `busy-${session}`), { force: true })
  } catch {
    /* nothing to remove */
  }
}

export function hookFile(id: string): string {
  const path = join(folderOf(id), 'hook-ask.sh')
  writeFileSync(
    path,
    [
      '#!/usr/bin/env bash',
      "# Écrit par Jarvis. L'agent demande ici, l'interface répond là.",
      'd="$(cd "$(dirname "$0")" && pwd)"',
      'qid="$(date +%s)-$$"',
      'q="$d/ask-$qid.json"',
      'r="$d/ask-$qid.reply"',
      'cat > "$q"',
      'for _ in $(seq 1 7200); do',
      '  if [ -f "$r" ]; then',
      '    rep="$(cat "$r")"',
      '    rm -f "$q" "$r"',
      '    printf %s "$rep"',
      '    exit 0',
      '  fi',
      '  sleep 0.5',
      'done',
      '# Personne n\'a répondu : on rend la main au terminal.',
      'rm -f "$q"',
      'exit 0',
      '',
    ].join('\n'),
    'utf8',
  )
  chmodSync(path, 0o755)
  return path
}
