import { redact } from '../shared/redact.js'
import { accountEnv } from './claudeAccounts.js'
import * as pty from 'node-pty'
// Both xterm packages are CommonJS; the main process is ESM, so named exports
// don't come through. We go through the default export.
import xtermHeadless from '@xterm/headless'
import xtermSerialize from '@xterm/addon-serialize'

const Mirror = xtermHeadless.Terminal
const SerializeAddon = xtermSerialize.SerializeAddon
type Mirror = InstanceType<typeof Mirror>
type SerializeAddon = InstanceType<typeof SerializeAddon>

/**
 * A real pseudo-terminal, with Claude Code's full TUI: slash commands,
 * shift+tab, dialogs. It's Orca's choice too.
 *
 * What we lose compared to stream mode: the session's questions are DRAWN in
 * the terminal, they don't arrive as data. Showing them as cards takes a second
 * channel — hooks, which do work in interactive mode. Both setups coexist.
 */

/**
 * The seven variables that take precedence over the subscription login. Seen on
 * 2026-10-07: the CLI warns on its error output, which nobody reads.
 */
const CREDENTIAL_VARS = [
  'ANTHROPIC_API_KEY',
  'ANTHROPIC_AUTH_TOKEN',
  'CLAUDE_CODE_OAUTH_TOKEN',
  'AWS_BEARER_TOKEN_BEDROCK',
  'ANTHROPIC_FOUNDRY_API_KEY',
  'ANTHROPIC_FOUNDRY_AUTH_TOKEN',
  'ANTHROPIC_AWS_API_KEY',
]

function cleanEnv(): Record<string, string> {
  const env: Record<string, string> = {}
  for (const [k, v] of Object.entries(process.env)) {
    if (v === undefined || CREDENTIAL_VARS.includes(k)) continue
    // Everything inherited from Claude Code is cut. Launched from a session —
    // during development, or from a terminal where Claude is running — the
    // atelier passed on its child-session marker: its own sessions then DID NOT
    // SAVE their transcript, and "--resume" had nothing to resume. Seen on
    // 2026-10-08, the CLI says so in its banner: "Transcript saving is off —
    // inherited CLAUDE_CODE_CHILD_SESSION marker". The atelier's sessions
    // descend from no one.
    if (k.startsWith('CLAUDE_CODE')) continue
    // The account's folder comes from the footer's pick only (claudeAccounts.ts).
    if (k === 'CLAUDE_CONFIG_DIR') continue
    env[k] = v
  }
  // A terminal without these two renders wrong colors and broken frames.
  env.TERM = 'xterm-256color'
  env.COLORTERM = 'truecolor'
  env.LANG = env.LANG ?? 'fr_FR.UTF-8'
  return env
}

/**
 * Each pseudo-terminal is shadowed by a headless terminal, in this process. It
 * keeps the exact display state while the window is closed, and can render it
 * as a string we rewrite on reopening. Without it, replaying the raw output of
 * a TUI that redraws itself would give mush.
 * It's Orca's setup, which ships the same two packages.
 */
type Live = {
  proc: pty.IPty
  dead: boolean
  mirror: Mirror
  serializer: SerializeAddon
  /** the current subscriber — the screen, when there is one */
  listener: ((text: string) => void) | null
  onEnd: ((code: number) => void) | null
}

const terminals = new Map<string, Live>()

export function open(
  id: string,
  d: {
    cwd: string
    command: string
    args: string[]
    cols: number
    rows: number
    /** set AFTER the cleanup: these are the ones the atelier wants */
    env?: Readonly<Record<string, string>>
    /** values masked in what the session prints: the project's secrets */
    mask?: readonly string[]
  },
  onData: (text: string) => void,
  onExit: (code: number) => void,
): void {
  close(id)
  const proc = pty.spawn(d.command, d.args, {
    name: 'xterm-256color',
    cwd: d.cwd,
    cols: d.cols,
    rows: d.rows,
    // The Claude account picked in the footer when the session (re)starts.
    env: { ...cleanEnv(), ...accountEnv(), ...d.env },
  })
  const mirror = new Mirror({ cols: d.cols, rows: d.rows, allowProposedApi: true })
  const serializer = new SerializeAddon()
  mirror.loadAddon(serializer)

  const v: Live = {
    proc,
    dead: false,
    mirror,
    serializer,
    listener: onData,
    onEnd: onExit,
  }
  terminals.set(id, v)

  const mask = d.mask ?? []
  proc.onData((raw) => {
    // A secret's value never reaches the screen, nor the mirror a reload reads.
    // A value cut across two chunks gets through: the transcript scan catches it.
    const text = mask.length ? redact(raw, mask) : raw
    // The mirror first: it must be up to date even if nobody is listening.
    v.mirror.write(text)
    v.listener?.(text)
  })
  proc.onExit(({ exitCode }) => {
    v.dead = true
    v.onEnd?.(exitCode)
    // We keep the mirror: the screen must be able to reload a finished session.
    v.listener = null
    v.onEnd = null
  })
}

/**
 * Reattaches a screen to a terminal that was running without it, and returns
 * the full display state so it picks up where it left off.
 */
export function attach(
  id: string,
  onData: (text: string) => void,
  onExit: (code: number) => void,
): { found: boolean; state: string; alive: boolean } {
  const v = terminals.get(id)
  if (!v) return { found: false, state: '', alive: false }
  v.listener = v.dead ? null : onData
  v.onEnd = v.dead ? null : onExit
  return { found: true, state: v.serializer.serialize(), alive: !v.dead }
}

/** The screen closes, the session carries on. */
export function detach(id: string): void {
  const v = terminals.get(id)
  if (!v) return
  v.listener = null
  v.onEnd = null
}

export function write(id: string, text: string): void {
  const v = terminals.get(id)
  if (v && !v.dead) v.proc.write(text)
}

/**
 * Send a message to the session, as if it had been typed then submitted.
 *
 * The text goes as a PASTE (the `ESC[200~` / `ESC[201~` sequences) and not
 * keystroke by keystroke: in a multi-line input, a plain newline submits, and a
 * three-line message went out in three pieces. Wrapped this way, the TUI gets
 * it in one block. The carriage return follows, alone, to submit.
 *
 * The short delay lets the TUI finish rendering: submitted in the same breath,
 * the input sometimes went out empty.
 */
export function send(id: string, text: string): void {
  const v = terminals.get(id)
  if (!v || v.dead || text.trim() === '') return
  v.proc.write(`\u001b[200~${text}\u001b[201~`)
  setTimeout(() => {
    const w = terminals.get(id)
    if (w && !w.dead) w.proc.write('\r')
  }, 120)
}

/** Interrupt what the session is doing, without killing it. */
export function interrupt(id: string): void {
  const v = terminals.get(id)
  if (v && !v.dead) v.proc.write('\u001b')
}

export function resize(id: string, cols: number, rows: number): void {
  const v = terminals.get(id)
  if (!v) return
  const c = Math.max(2, cols)
  const l = Math.max(2, rows)
  v.mirror.resize(c, l)
  if (v.dead) return
  try {
    v.proc.resize(c, l)
  } catch {
    /* the process went away in the meantime */
  }
}

/** Really stops the session. Closing the screen doesn't go through here. */
export function close(id: string): void {
  const v = terminals.get(id)
  if (!v) return
  v.dead = true
  v.listener = null
  v.onEnd = null
  try {
    v.proc.kill()
  } catch {
    /* already dead */
  }
  v.mirror.dispose()
  terminals.delete(id)
}

/** The terminal's screen as it is, without attaching to it. */
export const screen = (id: string): string => {
  const v = terminals.get(id)
  return v ? v.serializer.serialize() : ''
}

export const exists = (id: string): boolean => terminals.has(id)
export const isRunning = (id: string): boolean => terminals.get(id)?.dead === false
/** The sessions whose process is still alive. */
export const alive = (): string[] =>
  [...terminals.entries()].filter(([, v]) => !v.dead).map(([k]) => k)

/**
 * All known terminals, alive or dead.
 *
 * This module does NOT say whether a session is working: reading activity from
 * the stream was a proxy — it also moves when you type, and when the TUI redraws
 * after a resize. Claude Code says it, through its hooks, and the main process
 * cross-checks the two.
 */
export const states = (): { id: string; alive: boolean }[] =>
  [...terminals.entries()].map(([id, v]) => ({ id, alive: !v.dead }))
export const closeAll = (): void => [...terminals.keys()].forEach(close)
