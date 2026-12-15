import * as pty from 'node-pty'
import { closeSync, openSync, readSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import type { ChatRecord } from '../shared/chat.js'
import { accountEnv } from './claudeAccounts.js'
import * as chat from './chat.js'
import { transcriptPath } from './transcript.js'
import { readyForTerminal } from './trust.js'
import { t as tr } from '../shared/i18n/index.js'

/**
 * A conversation continued on the person's phone (Theo, 2026-12-14: « continuer à parler dans une mission / conversation
 * depuis l'app mobile Claude Code »). The chat's process can't be reached from there — Remote Control isn't offered to
 * the SDK (tried: « /remote-control isn't available in this environment ») —, but the same session resumed in an
 * interactive Claude Code is: so its process steps aside, and the session is resumed in a hidden terminal with Remote
 * Control on, the same rights, tools and settings. The Claude app lists it; the screen goes on showing the conversation,
 * read from its transcript. A word typed on the Mac takes it back: the terminal ends, the chat resumes the session.
 */

/** Said to the session on the phone: it can't see Jarvis's screen. */
export const PHONE_NOTE = [
  'The user is now talking to you from their phone, through Claude Code Remote Control: they do not see the Jarvis app.',
  'Its cards, question forms, secret requests, browser panel and simulator are not visible to them: ask your questions in plain text, with the options written out.',
  'When something can only be done on the Mac (entering a secret, approving a release, looking at a page), say so in one line and go on with the rest.',
].join(' ')

/** The arguments of the interactive Claude Code that resumes a chat's session with Remote Control on. */
export function awayArgs(spec: chat.ChatSpec, name: string, mcpFile: string): string[] {
  return [
    '--resume', spec.session,
    '--remote-control', name,
    '--append-system-prompt', [spec.role, PHONE_NOTE].filter(Boolean).join('\n\n'),
    '--model', spec.model,
    ...(spec.effort ? ['--effort', spec.effort] : []),
    '--settings', spec.settingsPath,
    '--setting-sources', 'project',
    '--mcp-config', mcpFile,
    '--strict-mcp-config',
    ...(spec.plugin ? ['--plugin-dir', spec.plugin] : []),
    ...spec.addDirs.flatMap((d) => ['--add-dir', d]),
    // Its questions go to a card on the Mac (a hook): on the phone, they're asked in words (PHONE_NOTE).
    '--disallowedTools', 'AskUserQuestion',
    '--allowedTools', spec.tools.join(','),
    '--dangerously-skip-permissions',
  ]
}

/** The terminal's output as text: its escape sequences out. */
export const plain = (s: string): string =>
  s.replace(/\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)/g, '').replace(/\x1b\[[0-9;?<>=]*[ -/]*[@-~]/g, '').replace(/\x1b[()][A-Za-z0-9]|\x1b[=>78]/g, '')

/** The address Remote Control gives the session, once it is on: the Claude app lists the same one. */
export const remoteUrlIn = (out: string): string => /https:\/\/claude\.ai\/code\/session_[A-Za-z0-9_-]+/.exec(out)?.[0] ?? /https:\/\/claude\.ai\/code\/session_[A-Za-z0-9_-]+/.exec(plain(out))?.[0] ?? ''

/**
 * A question the terminal asks before it opens: the folder to trust, a folder it's given to add, the permissions skipped. The chat already runs this
 * session there with these rights: the same answer, « yes ». Read on the text without its spaces (a terminal moves its
 * cursor instead of writing them).
 */
export const askedAtStart = (out: string): boolean => /yes,itrustthisfolder|yes,iaccept|yes,addit/i.test(plain(out).replace(/\s+/g, ''))

/** Where a transcript line leaves the turn: a word of the person's starts one, my last answer ends it. */
export function turnEdge(r: ChatRecord): 'busy' | 'idle' | null {
  const m = r.message as { content?: unknown; stop_reason?: unknown } | undefined
  if (r.type === 'assistant') return m?.stop_reason === 'end_turn' || m?.stop_reason === 'stop_sequence' ? 'idle' : null
  if (r.type !== 'user' || r.isMeta === true || r.isSidechain === true) return null
  const c = m?.content
  if (typeof c === 'string') return c.trim() ? 'busy' : null
  return Array.isArray(c) && c.some((b: { type?: string }) => b.type === 'text' || b.type === 'image') ? 'busy' : null
}

/** A file read as it grows, whole lines only. */
function tail(path: string, each: (lines: string[]) => void): { read: () => void; stop: () => void } {
  let at = 0
  try {
    at = statSync(path).size
  } catch {
    /* none yet */
  }
  let rest = ''
  const read = (): void => {
    let size = 0
    try {
      size = statSync(path).size
    } catch {
      return
    }
    if (size <= at) return
    const buf = Buffer.alloc(size - at)
    const fd = openSync(path, 'r')
    try {
      readSync(fd, buf, 0, buf.length, at)
    } finally {
      closeSync(fd)
    }
    at = size
    const lines = (rest + buf.toString('utf8')).split('\n')
    rest = lines.pop() ?? ''
    if (lines.length) each(lines)
  }
  const timer = setInterval(read, 1000)
  return { read, stop: () => clearInterval(timer) }
}

type Away = { term: pty.IPty; name: string; url: string; mcpFile: string; stopTail: () => void; readTail: () => void; ended: Promise<void>; leaving: boolean }
const away = new Map<string, Away>()

export const isAway = (key: string): boolean => away.has(key)

/** What a reading of the conversation adds: that it is on the phone. */
export const awayRecords = (key: string): ChatRecord[] => {
  const a = away.get(key)
  return a ? [{ type: 'jarvis', event: 'away', on: true, name: a.name, url: a.url }] : []
}

const say = (key: string, r: ChatRecord): void => chat.recordTo(key, r)

/**
 * Continue a conversation on the phone: false and why when it can't — it works (stepping aside would stop what runs),
 * it has nothing yet to continue, or the terminal didn't turn Remote Control on.
 */
export async function goAway(key: string, name: string, folder: string): Promise<{ ok: true; url: string } | { ok: false; why: 'busy' | 'empty' | 'failed' }> {
  if (away.has(key)) return { ok: true, url: away.get(key)?.url ?? '' }
  const spec = chat.specOf(key)
  if (!spec) return { ok: false, why: 'empty' }
  const path = transcriptPath(spec.session)
  if (!path) return { ok: false, why: 'empty' }
  if (chat.isBusy(key)) return { ok: false, why: 'busy' }
  // Its process steps aside: two processes never write one conversation.
  if (chat.isRunning(key)) {
    chat.halt(key)
    await new Promise((r) => setTimeout(r, 800))
  }
  // Its MCP servers as they are now, those filled live with a secret included: in a file only it reads, gone after.
  const mcpFile = join(folder, `away-${spec.session}.json`)
  writeFileSync(mcpFile, JSON.stringify({ mcpServers: chat.mcpServersNow(key) }), { mode: 0o600 })
  const env: Record<string, string> = {}
  for (const [k, v] of Object.entries(process.env)) if (v !== undefined && !k.startsWith('CLAUDE_CODE') && k !== 'CLAUDECODE') env[k] = v
  const account = accountEnv()
  // The terminal's first-run questions answered beforehand, in the config of the account it runs on.
  readyForTerminal([spec.cwd, ...spec.addDirs], join(account.CLAUDE_CONFIG_DIR ?? homedir(), '.claude.json'))
  const term = pty.spawn(chat.claudePath() || 'claude', awayArgs(spec, name, mcpFile), {
    cwd: spec.cwd,
    cols: 200,
    rows: 50,
    env: { ...env, ...account, ...spec.env, TERM: 'xterm-256color' },
  })
  let out = ''
  let answered = 0
  // Answered, its redraw says the question again a moment: one answer each.
  let quietUntil = 0
  const ended = new Promise<void>((done) => term.onExit(() => done()))
  const url = await new Promise<string>((resolve) => {
    const give = (u: string): void => {
      clearTimeout(timer)
      sub.dispose()
      resolve(u)
    }
    const timer = setTimeout(() => give(''), 45_000)
    void ended.then(() => give(''))
    const sub = term.onData((d) => {
      out = (out + d).slice(-20_000)
      const u = remoteUrlIn(out)
      if (u) return give(u)
      // A question before it opens: the cursor down to « yes », then Enter — once each.
      if (askedAtStart(out) && answered < 4 && Date.now() > quietUntil) {
        answered += 1
        quietUntil = Date.now() + 1500
        out = ''
        term.write('\x1b[B')
        setTimeout(() => term.write('\r'), 300)
      }
    })
  })
  if (!url) {
    term.kill()
    rmSync(mcpFile, { force: true })
    // Said in words on the screen; what the terminal showed goes to the log, not to the thread.
    console.error('[away] Remote Control did not start:', plain(out).replace(/\s+/g, ' ').trim().slice(-600))
    say(key, { type: 'jarvis', event: 'error', text: tr('conversation.away.failed') })
    return { ok: false, why: 'failed' }
  }
  // What's said on the phone shows here, from the transcript, as the chat would show it.
  const t = tail(path, (lines) => {
    for (const r of chat.transcriptRecords(lines, spec.mask)) {
      say(key, r)
      const edge = turnEdge(r)
      if (edge) say(key, { type: 'jarvis', event: edge })
    }
  })
  const a: Away = { term, name, url, mcpFile, stopTail: t.stop, readTail: t.read, ended, leaving: false }
  away.set(key, a)
  // Ended without us (it crashed, it was quit): back on the Mac.
  void ended.then(() => {
    if (!a.leaving) void comeBack(key)
  })
  say(key, { type: 'jarvis', event: 'away', on: true, name, url })
  return { ok: true, url }
}

/** Back on the Mac: the terminal ends, the next message resumes the session in the chat. */
export async function comeBack(key: string): Promise<void> {
  const a = away.get(key)
  if (!a) return
  a.leaving = true
  a.term.kill('SIGTERM')
  const late = setTimeout(() => a.term.kill('SIGKILL'), 5000)
  await a.ended
  clearTimeout(late)
  a.readTail()
  a.stopTail()
  away.delete(key)
  rmSync(a.mcpFile, { force: true })
  say(key, { type: 'jarvis', event: 'away', on: false })
  say(key, { type: 'jarvis', event: 'idle' })
}

/** A message for the session while it is on the phone — Jarvis's own, Telegram's: typed into its terminal. */
chat.divertTo((key, text) => {
  const a = away.get(key)
  if (!a || a.leaving) return false
  // Pasted, so a line break doesn't send it halfway.
  a.term.write(`\x1b[200~${text}\x1b[201~`)
  setTimeout(() => a.term.write('\r'), 200)
  return true
})

/** On quit: every terminal ends; the conversations stay on disk. */
export function endAll(): void {
  for (const a of away.values()) {
    a.leaving = true
    a.stopTail()
    a.term.kill()
    rmSync(a.mcpFile, { force: true })
  }
  away.clear()
}
