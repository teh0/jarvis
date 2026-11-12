import { spawn, type ChildProcess } from 'node:child_process'
import type { GhState } from '../shared/types.js'
import { GH_LOGIN_IDLE, ghLoginOver, ghWebLoginArgs, readGhLine, stepGhLogin, type GhLogin, type GhLoginEvent, type GhLoginView } from '../shared/githubLogin.js'
import { SCOPES, ghState } from './github.js'

/** A code GitHub gives lasts 15 minutes; past 10, nobody is typing it any more. */
const TIMEOUT_MS = 10 * 60_000

type Hooks = {
  /** every change, to the screens */
  send: (v: GhLoginView) => void
  /** the page where the code goes, in the person's browser */
  open: (url: string) => void
  /** the code on the clipboard, ready to paste */
  copy: (code: string) => void
}

let state: GhLogin = GH_LOGIN_IDLE
let gh: GhState | null = null
let child: ChildProcess | null = null
let timer: ReturnType<typeof setTimeout> | null = null

export const ghLoginView = (): GhLoginView => ({ ...state, gh })

/** The process and the ones it started: `gh` is the head of its own group (`detached`). */
function kill(p: ChildProcess): void {
  try {
    if (p.pid) process.kill(-p.pid, 'SIGTERM')
  } catch {
    p.kill('SIGTERM')
  }
}

/**
 * Signs in to GitHub through the browser (shared/githubLogin.ts): `gh auth login --web`, or `gh auth refresh` when an
 * account is there without the rights the chain needs. `gh` gets no terminal, so it prompts for nothing and opens no
 * browser (GH_BROWSER is a no-op): the code it prints is copied and its page opened here. One at a time: a new one
 * ends the one under way. The token goes from GitHub to `gh`'s keyring and never through Jarvis.
 */
export async function startGhLogin(hooks: Hooks): Promise<void> {
  if (child) cancelGhLogin(hooks.send)
  const now = await ghState()
  const step = (e: GhLoginEvent): void => {
    const was = state
    state = stepGhLogin(state, e)
    if (state.phase === 'code' && was.phase !== 'code' && state.code) {
      hooks.copy(state.code)
      hooks.open(state.url)
    }
    if (state !== was) hooks.send(ghLoginView())
  }
  gh = null
  step({ kind: 'start' })
  if (!now.installed) return step({ kind: 'exit', code: 127 })

  const env: NodeJS.ProcessEnv = { ...process.env, GH_BROWSER: 'true', BROWSER: 'true', GH_PROMPT_DISABLED: '1', NO_COLOR: '1' }
  // A token in the environment would be used instead of the one signed in.
  delete env.GH_TOKEN
  delete env.GITHUB_TOKEN
  const scopes = SCOPES.map((x) => x.name)
  const p = spawn('gh', ghWebLoginArgs(now.connected, scopes), { env, detached: true, stdio: ['pipe', 'pipe', 'pipe'] })
  child = p
  let rest = ''
  const onData = (d: Buffer): void => {
    const parts = (rest + d.toString('utf8')).split(/\r?\n/)
    rest = parts.pop() ?? ''
    for (const line of parts) onLine(line)
    // A prompt has no newline after it.
    if (readGhLine(rest)?.kind === 'enter') (onLine(rest), (rest = ''))
  }
  const onLine = (line: string): void => {
    if (child !== p) return
    if (readGhLine(line)?.kind === 'enter') p.stdin?.write('\n')
    step({ kind: 'line', line })
  }
  p.stdout?.on('data', onData)
  p.stderr?.on('data', onData)
  p.on('error', () => child === p && finish(p, 127))
  p.on('close', (code) => finish(p, code))
  timer = setTimeout(() => {
    if (child !== p) return
    step({ kind: 'timeout' })
    kill(p)
  }, TIMEOUT_MS)

  async function finish(q: ChildProcess, code: number | null): Promise<void> {
    if (child !== q) return
    if (rest) onLine(rest)
    child = null
    if (timer) clearTimeout(timer)
    timer = null
    if (ghLoginOver(state)) return
    // Connected is what `gh` says after, not its exit code alone.
    if (code === 0) {
      const after = await ghState()
      gh = after
      if (!after.connected) return step({ kind: 'exit', code: 1 })
      if (!state.account) state = { ...state, account: after.account }
    }
    step({ kind: 'exit', code })
  }
}

/** The sign-in under way stopped, its `gh` killed. */
export function cancelGhLogin(send: (v: GhLoginView) => void): void {
  const p = child
  child = null
  if (timer) clearTimeout(timer)
  timer = null
  if (p) kill(p)
  const was = state
  state = stepGhLogin(state, { kind: 'cancel' })
  if (state !== was) send(ghLoginView())
}
