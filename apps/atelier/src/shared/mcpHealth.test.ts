import { describe, expect, it } from 'vitest'
import { expand, probe } from './mcpHealth'
import type { McpServer } from './mcp'

const supabase: McpServer = { type: 'http', url: 'https://mcp.example.com/mcp?project_ref=abc', headers: { Authorization: 'Bearer ${SUPABASE_ACCESS_TOKEN}' } }
const at = new Date('2026-11-02T10:00:00Z')

/** A server as a function of what it receives: each request seen, in order. */
function server(answer: (req: { method: string; body: { method?: string } | null; headers: Record<string, string> }) => Response) {
  const seen: { method: string; body: { method?: string } | null; headers: Record<string, string> }[] = []
  const f = (async (_url: string, init: RequestInit) => {
    const req = { method: init.method ?? 'GET', body: init.body ? JSON.parse(String(init.body)) : null, headers: init.headers as Record<string, string> }
    seen.push(req)
    return answer(req)
  }) as unknown as typeof fetch
  return { f, seen }
}
const json = (body: object, headers: Record<string, string> = {}): Response => new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json', ...headers } })

describe('trying an MCP server as a session would', () => {
  it('fills its variables from the project, hand-shakes, keeps its session and names its tools', async () => {
    const s = server((req) =>
      req.body?.method === 'initialize' ? json({ jsonrpc: '2.0', id: 1, result: { serverInfo: { name: 'supabase' } } }, { 'mcp-session-id': 'sess-1' })
      : req.body?.method === 'tools/list' ? new Response(`event: message\ndata: ${JSON.stringify({ jsonrpc: '2.0', id: 2, result: { tools: [{ name: 'list_tables', description: 'Lists the tables. Paginated.' }, { name: 'execute_sql' }, {}] } })}\n\n`, { headers: { 'content-type': 'text/event-stream' } })
      : new Response(null, { status: 202 }),
    )
    const h = await probe(supabase, { SUPABASE_ACCESS_TOKEN: 'sbp_x' }, at, s.f)
    expect(h).toEqual({ state: 'ok', message: '', tools: [{ name: 'list_tables', description: 'Lists the tables.' }, { name: 'execute_sql', description: '' }], missing: [], checkedAt: at.toISOString() })
    expect(s.seen[0].headers.Authorization).toBe('Bearer sbp_x')
    expect(s.seen.map((r) => r.body?.method)).toEqual(['initialize', 'notifications/initialized', 'tools/list'])
    expect(s.seen[2].headers['Mcp-Session-Id']).toBe('sess-1')
  })

  it('says which token is missing, without calling', async () => {
    const s = server(() => json({}))
    expect(await probe(supabase, {}, at, s.f)).toMatchObject({ state: 'missing_token', missing: ['SUPABASE_ACCESS_TOKEN'] })
    expect(s.seen).toHaveLength(0)
  })

  it('tells a refused token from a server to sign into', async () => {
    const refused = server(() => new Response(JSON.stringify({ message: 'Unauthorized: invalid token' }), { status: 401, headers: { 'www-authenticate': 'Bearer' } }))
    expect(await probe(supabase, { SUPABASE_ACCESS_TOKEN: 'sbp_old' }, at, refused.f)).toMatchObject({ state: 'refused', message: 'Unauthorized: invalid token' })
    const oauth: McpServer = { type: 'http', url: 'https://mcp.linear.app/mcp' }
    const login = server(() => new Response('', { status: 401, headers: { 'www-authenticate': 'Bearer resource_metadata="https://x/.well-known"' } }))
    expect(await probe(oauth, {}, at, login.f)).toMatchObject({ state: 'needs_login' })
  })

  it('says a server that does not answer, or not as MCP', async () => {
    const down = (async () => {
      throw new Error('getaddrinfo ENOTFOUND mcp.example.com')
    }) as unknown as typeof fetch
    expect(await probe(supabase, { SUPABASE_ACCESS_TOKEN: 't' }, at, down)).toMatchObject({ state: 'unreachable', message: 'getaddrinfo ENOTFOUND mcp.example.com' })
    const html = server(() => new Response('<html>', { status: 200, headers: { 'content-type': 'text/html' } }))
    expect(await probe(supabase, { SUPABASE_ACCESS_TOKEN: 't' }, at, html.f)).toMatchObject({ state: 'failed' })
  })

  it('leaves a local server to the sessions, unless a variable it reads is missing', async () => {
    expect(await probe({ command: 'npx', args: ['-y', 'figma-mcp'], env: { FIGMA_TOKEN: '${FIGMA_TOKEN}' } }, { FIGMA_TOKEN: 'f' }, at)).toMatchObject({ state: 'local' })
    expect(await probe({ command: 'npx', env: { FIGMA_TOKEN: '${FIGMA_TOKEN}' } }, {}, at)).toMatchObject({ state: 'missing_token', missing: ['FIGMA_TOKEN'] })
  })

  it('fills ${VAR:-default} with its default', () => {
    expect(expand('${A}-${B:-b}', { A: 'a' })).toEqual({ text: 'a-b', missing: [] })
  })
})
