import type { McpServer } from './mcp'

/**
 * Whether an MCP server really works for a project's sessions (Theo, 2026-11-02: is the Supabase MCP still valid?):
 * tried as a session would — its `${VAR}`s filled from the project's secrets, the MCP handshake (`initialize`, then
 * `tools/list`) — not only « its token is stored ». After Paperclip's tool gateway (its own handshake, a named state
 * per cause), without its OAuth refreshing: a server signed into in the browser is Claude's to keep.
 *
 * - `ok`: it answered, with its tools (their names, and the first words of what each does);
 * - `missing_token`: a variable it reads reaches no session (`missing`);
 * - `refused`: it refused the token it was given (401, 403): expired or revoked;
 * - `needs_login`: it asks to be signed into in the browser (401 with `WWW-Authenticate: Bearer`, no token given);
 * - `unreachable`: no answer (network, timeout);
 * - `failed`: it answered, but not as an MCP server should;
 * - `local`: a process each session starts, not tried by this function (main/mcpProbe.ts starts it).
 */
export type McpHealthState = 'ok' | 'missing_token' | 'refused' | 'needs_login' | 'unreachable' | 'failed' | 'local'
/** One tool a server offers: its name, and its description cut to its first sentence. */
export type McpTool = { name: string; description: string }
export type McpHealth = { state: McpHealthState; message: string; tools: McpTool[] | null; missing: string[]; checkedAt: string }

/** A server's `tools/list` answer, as names and short descriptions; null when it isn't a list. */
export function toolsOf(answer: unknown): McpTool[] | null {
  const tools = (answer as { tools?: unknown } | null)?.tools
  if (!Array.isArray(tools)) return null
  return tools
    .filter((x): x is { name: string; description?: unknown } => typeof (x as { name?: unknown })?.name === 'string')
    .map((x) => {
      const d = typeof x.description === 'string' ? x.description.trim().split(/(?<=[.!?])\s|\n/)[0] : ''
      return { name: x.name, description: d.length > 140 ? `${d.slice(0, 139)}…` : d }
    })
}

/** The result a probe gives, with its time. */
export const healthAt =
  (at: Date) =>
  (state: McpHealthState, message = '', tools: McpTool[] | null = null, missing: string[] = []): McpHealth => ({ state, message, tools, missing, checkedAt: at.toISOString() })

/** The states that ask the person something: one list, so a row, a count and a badge always agree. */
export const ATTENTION: readonly McpHealthState[] = ['missing_token', 'refused', 'needs_login', 'unreachable', 'failed']

/** A text with its `${VAR}`s filled, and the names nothing filled. */
export function expand(text: string, env: Record<string, string | undefined>): { text: string; missing: string[] } {
  const missing: string[] = []
  const out = text.replace(/\$\{([A-Za-z_][A-Za-z0-9_]*)(?::-([^}]*))?\}/g, (_whole, name: string, fallback?: string) => {
    const v = env[name]
    if (v) return v
    if (fallback !== undefined) return fallback
    missing.push(name)
    return ''
  })
  return { text: out, missing }
}

const PROTOCOL = '2025-06-18'
const rpc = (id: number, method: string, params: object = {}): string => JSON.stringify({ jsonrpc: '2.0', id, method, params })

/** A JSON-RPC answer, from a JSON body or the first `data:` of an event stream. */
async function answerOf(res: Response): Promise<{ result?: unknown; error?: { message?: string } } | null> {
  const text = await res.text()
  const body = (res.headers.get('content-type') ?? '').includes('text/event-stream')
    ? text.split('\n').filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trim()).find((l) => l.startsWith('{')) ?? ''
    : text
  try {
    return JSON.parse(body)
  } catch {
    return null
  }
}

/** What a refusal says, as short as the server says it. */
async function why(res: Response): Promise<string> {
  const text = (await res.text().catch(() => '')).trim()
  try {
    const j = JSON.parse(text) as { message?: string; error?: string | { message?: string }; error_description?: string }
    const m = j.error_description ?? j.message ?? (typeof j.error === 'string' ? j.error : j.error?.message)
    if (m) return m.slice(0, 200)
  } catch {
    /* not JSON */
  }
  return text.slice(0, 200) || `HTTP ${res.status}`
}

/**
 * One server tried. `env`: what a session of the project gets (its secrets over the machine's). `fetch` given by the
 * tests; `timeoutMs` per request.
 */
export async function probe(server: McpServer, env: Record<string, string | undefined>, at = new Date(), fetchImpl: typeof fetch = fetch, timeoutMs = 10_000): Promise<McpHealth> {
  const done = healthAt(at)
  if (!('url' in server)) {
    const missing = [...new Set(Object.values(server.env ?? {}).concat(server.args ?? []).flatMap((x) => expand(x, env).missing))]
    return missing.length ? done('missing_token', '', null, missing) : done('local')
  }
  const url = expand(server.url, env)
  const headers = Object.fromEntries(Object.entries(server.headers ?? {}).map(([k, v]) => [k, expand(v, env)]))
  const missing = [...new Set([...url.missing, ...Object.values(headers).flatMap((h) => h.missing)])]
  if (missing.length) return done('missing_token', '', null, missing)
  const given = Object.fromEntries(Object.entries(headers).map(([k, v]) => [k, v.text]))
  const authorized = Object.keys(given).some((k) => k.toLowerCase() === 'authorization')

  const send = async (body: string | null, session = ''): Promise<Response> => {
    const ctl = new AbortController()
    const timer = setTimeout(() => ctl.abort(), timeoutMs)
    try {
      return await fetchImpl(url.text, {
        method: body === null ? 'GET' : 'POST',
        headers: { ...given, Accept: body === null ? 'text/event-stream' : 'application/json, text/event-stream', ...(body !== null && { 'Content-Type': 'application/json' }), ...(session && { 'Mcp-Session-Id': session }), 'MCP-Protocol-Version': PROTOCOL },
        body: body ?? undefined,
        signal: ctl.signal,
      })
    } finally {
      clearTimeout(timer)
    }
  }
  /** A refusal's state: signing in when it asks for it and no token was given, else the token refused. */
  const refusal = async (res: Response): Promise<McpHealth> =>
    res.status === 401 && !authorized && /bearer/i.test(res.headers.get('www-authenticate') ?? '') ? done('needs_login', await why(res)) : done('refused', await why(res))

  try {
    // The old event-stream transport: it answers its stream, nothing to hand-shake here.
    if (server.type === 'sse') {
      const res = await send(null)
      void res.body?.cancel().catch(() => undefined)
      if (res.status === 401 || res.status === 403) return refusal(res)
      return res.ok ? done('ok') : done('failed', `HTTP ${res.status}`)
    }
    const init = await send(rpc(1, 'initialize', { protocolVersion: PROTOCOL, capabilities: {}, clientInfo: { name: 'jarvis', version: '1' } }))
    if (init.status === 401 || init.status === 403) return refusal(init)
    if (!init.ok) return done('failed', `HTTP ${init.status} · ${await why(init)}`)
    const hello = await answerOf(init)
    if (!hello || hello.error) return done('failed', hello?.error?.message ?? 'not an MCP answer')
    // Supabase, among others, keeps a session from here on (Paperclip met it: a 400 without it).
    const session = init.headers.get('mcp-session-id') ?? ''
    await send(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }), session).then((r) => r.body?.cancel()).catch(() => undefined)
    const list = await send(rpc(2, 'tools/list'), session)
    if (list.status === 401 || list.status === 403) return refusal(list)
    const tools = list.ok ? await answerOf(list) : null
    return done('ok', '', toolsOf(tools?.result))
  } catch (e) {
    return done('unreachable', e instanceof Error && e.name === 'AbortError' ? `no answer in ${timeoutMs / 1000} s` : e instanceof Error ? e.message : String(e))
  }
}
