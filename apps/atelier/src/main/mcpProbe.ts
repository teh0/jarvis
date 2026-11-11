import { spawn } from 'node:child_process'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { SSEClientTransport, SseError } from '@modelcontextprotocol/sdk/client/sse.js'
import type { McpServer } from '../shared/mcp.js'
import { expand, healthAt, probe, toolsOf, type McpHealth } from '../shared/mcpHealth.js'
import type { McpLogin } from './claudeOauth.js'

/**
 * Whether a server really works, whatever its transport (shared/mcpHealth.ts for the states): an HTTP server by the
 * hand-written handshake, an SSE one through the MCP SDK's client, a local one started for real — its command run in
 * the project's folder with the project's secrets, `initialize` then `tools/list`, then stopped with every process it
 * started (`npx` starts a second one). Each answers with its tools' names.
 */
export async function probeServer(
  server: McpServer,
  env: Record<string, string | undefined>,
  cwd: string,
  at = new Date(),
  signedIn: (url: string) => Promise<McpLogin | null> = async () => null,
): Promise<McpHealth> {
  if (!('url' in server)) return probeStdio(server, env, cwd, at)
  const once = (s: typeof server): Promise<McpHealth> => (s.type === 'sse' ? probeSse(s, env, at) : probe(s, env, at))
  const h = await once(server)
  return h.state === 'needs_login' ? withLogin(server, h, signedIn, once) : h
}

/**
 * A server that asks for a sign-in, tried again with the one Claude Code keeps for it (main/claudeOauth.ts): it works
 * signed in, or its token expired and Claude renews it at the next start — signed in either way; never the token shown.
 */
export async function withLogin<S extends Extract<McpServer, { url: string }>>(
  server: S,
  h: McpHealth,
  signedIn: (url: string) => Promise<McpLogin | null>,
  once: (s: S) => Promise<McpHealth>,
): Promise<McpHealth> {
  const login = await signedIn(server.url).catch(() => null)
  if (!login) return h
  const again = login.accessToken ? await once({ ...server, headers: { ...server.headers, Authorization: `Bearer ${login.accessToken}` } }) : null
  if (again?.state === 'ok') return again
  if (login.renewable) return { ...h, state: 'ok', message: 'signed in: Claude renews the token at the next start', tools: null }
  return h
}

/** A local server's first answer may wait for `npx` to download it: a minute. */
const STDIO_TIMEOUT_MS = 60_000
/** What a refused token says on a local server's error output. */
const REFUSED = /\b(401|403)\b|unauthori[sz]ed|forbidden|invalid[ _-]?(api[ _-]?)?(key|token)|authentication failed/i

export async function probeStdio(
  server: Extract<McpServer, { command: string }>,
  env: Record<string, string | undefined>,
  cwd: string,
  at = new Date(),
  timeoutMs = STDIO_TIMEOUT_MS,
): Promise<McpHealth> {
  const done = healthAt(at)
  const command = expand(server.command, env)
  const args = (server.args ?? []).map((a) => expand(a, env))
  const own = Object.entries(server.env ?? {}).map(([k, v]) => [k, expand(v, env)] as const)
  const missing = [...new Set([command, ...args, ...own.map(([, v]) => v)].flatMap((x) => x.missing))]
  if (missing.length) return done('missing_token', '', null, missing)

  const base = Object.fromEntries(Object.entries(env).filter((e): e is [string, string] => typeof e[1] === 'string'))
  // Its own process group: stopping it stops what it started (npx → node).
  const child = spawn(command.text, args.map((a) => a.text), {
    cwd,
    env: { ...base, ...Object.fromEntries(own.map(([k, v]) => [k, v.text])) },
    stdio: ['pipe', 'pipe', 'pipe'],
    detached: true,
  })
  let said = ''
  child.stderr.on('data', (b: Buffer) => (said = (said + b.toString()).slice(-4000)))
  const waiting = new Map<number, (r: { result?: unknown; error?: { message?: string } }) => void>()
  let buffer = ''
  child.stdout.on('data', (b: Buffer) => {
    buffer += b.toString()
    for (let i = buffer.indexOf('\n'); i !== -1; i = buffer.indexOf('\n')) {
      const line = buffer.slice(0, i).trim()
      buffer = buffer.slice(i + 1)
      try {
        const m = JSON.parse(line) as { id?: number; result?: unknown; error?: { message?: string } }
        if (typeof m.id === 'number' && waiting.has(m.id) && ('result' in m || 'error' in m)) waiting.get(m.id)!(m)
      } catch {
        /* a log line on stdout: not an answer */
      }
    }
  })
  const send = (m: object): void => void child.stdin.write(JSON.stringify({ jsonrpc: '2.0', ...m }) + '\n', () => undefined)
  child.stdin.on('error', () => undefined)

  /** Why it stopped, from its error output: the last line that says something. */
  const lastWords = (): string => said.trim().split('\n').filter((l) => l.trim()).slice(-3).join(' ').slice(-300)
  const ended = new Promise<McpHealth>((resolve) => {
    child.on('error', (e: NodeJS.ErrnoException) => resolve(done('failed', e.code === 'ENOENT' ? `command not found: ${command.text}` : e.message)))
    child.on('exit', (code, signal) => {
      const words = lastWords()
      resolve(REFUSED.test(words) ? done('refused', words) : done('failed', words || `exited (${signal ?? code}) before answering`))
    })
  })
  const ask = (id: number, method: string, params: object = {}): Promise<{ result?: unknown; error?: { message?: string } }> =>
    new Promise((resolve) => {
      waiting.set(id, resolve)
      send({ id, method, params })
    })
  const talk = (async (): Promise<McpHealth> => {
    const hello = await ask(1, 'initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'jarvis', version: '1' } })
    if (hello.error) return done('failed', hello.error.message ?? 'initialize refused')
    send({ method: 'notifications/initialized' })
    const list = await ask(2, 'tools/list')
    if (list.error) return done('failed', list.error.message ?? 'tools/list refused')
    return done('ok', '', toolsOf(list.result))
  })()
  let timer: NodeJS.Timeout | undefined
  const late = new Promise<McpHealth>((resolve) => (timer = setTimeout(() => resolve(done('unreachable', `no answer in ${Math.round(timeoutMs / 1000)} s`)), timeoutMs)))
  try {
    return await Promise.race([talk, ended, late])
  } finally {
    clearTimeout(timer)
    stop(child.pid)
  }
}

/** A process group stopped: asked, then forced two seconds later if it's still there. */
function stop(pid: number | undefined): void {
  if (!pid) return
  const kill = (signal: NodeJS.Signals): void => {
    try {
      process.kill(-pid, signal)
    } catch {
      /* already gone */
    }
  }
  kill('SIGTERM')
  setTimeout(() => kill('SIGKILL'), 2000).unref()
}

/** The old event-stream transport, through the SDK's client: connect, list the tools, close. */
export async function probeSse(server: Extract<McpServer, { url: string }>, env: Record<string, string | undefined>, at = new Date(), timeoutMs = 15_000): Promise<McpHealth> {
  const done = healthAt(at)
  const url = expand(server.url, env)
  const headers = Object.entries(server.headers ?? {}).map(([k, v]) => [k, expand(v, env)] as const)
  const missing = [...new Set([...url.missing, ...headers.flatMap(([, h]) => h.missing)])]
  if (missing.length) return done('missing_token', '', null, missing)
  const given = Object.fromEntries(headers.map(([k, v]) => [k, v.text]))
  const authorized = Object.keys(given).some((k) => k.toLowerCase() === 'authorization')
  const client = new Client({ name: 'jarvis', version: '1' })
  let timer: NodeJS.Timeout | undefined
  const late = new Promise<never>((_, reject) => (timer = setTimeout(() => reject(new Error(`no answer in ${timeoutMs / 1000} s`)), timeoutMs)))
  try {
    const transport = new SSEClientTransport(new URL(url.text), { requestInit: { headers: given }, eventSourceInit: { fetch: (u, init) => fetch(u, { ...init, headers: { ...(init?.headers as Record<string, string>), ...given } }) } })
    await Promise.race([client.connect(transport), late])
    const list = await Promise.race([client.listTools(), late])
    return done('ok', '', toolsOf(list))
  } catch (e) {
    const code = e instanceof SseError ? e.code : undefined
    if (code === 401 || code === 403) return done(code === 401 && !authorized ? 'needs_login' : 'refused', e instanceof Error ? e.message : '')
    if (code !== undefined) return done('failed', e instanceof Error ? e.message : String(e))
    return done('unreachable', e instanceof Error ? e.message : String(e))
  } finally {
    clearTimeout(timer)
    void client.close().catch(() => undefined)
  }
}
