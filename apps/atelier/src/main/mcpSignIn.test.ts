import { beforeEach, describe, expect, it, vi } from 'vitest'

// The running conversations and the lists of servers, as Jarvis would have them.
const state = vi.hoisted(() => ({
  servers: {} as Record<string, Record<string, unknown>>,
  queries: {} as Record<string, { reconnectMcpServer: (n: string) => Promise<void>; close: () => void }>,
  reconnected: [] as string[],
  cleared: [] as string[],
  bare: [] as unknown[],
  globals: {} as Record<string, unknown>,
  result: { status: 'connected', tools: [{ name: 'list_projects', description: '' }], message: '' } as unknown,
}))
vi.mock('./chat.js', () => ({
  queryOf: (k: string) => state.queries[k] ?? null,
  mcpServersNow: (k: string) => state.servers[k] ?? {},
  keys: () => Object.keys(state.servers),
  keyOfSession: (s: string) => (s === 'sess-1' ? 'chat-1' : ''),
  clearMcpAlert: (k: string, n: string) => void state.cleared.push(`${k}:${n}`),
  bareQuery: (_cwd: string, servers: unknown) => {
    state.bare.push(servers)
    return { close: () => undefined }
  },
}))
vi.mock('./mcp.js', () => ({ readGlobal: () => ({ servers: state.globals }), read: () => ({ servers: {} }), offIn: () => [] }))
vi.mock('./claudeAccounts.js', () => ({ accountEnv: () => ({}) }))
vi.mock('./mcpLogin.js', () => ({ driverOf: (q: unknown) => q, runLogin: async () => state.result }))

const { signIns } = await import('./mcpSignIn')

const ctx = () => {
  const changed: string[] = []
  return { changed, s: signIns({ dataDir: '/tmp/x', secretsOf: () => ({}), window: () => () => ({ done: Promise.resolve(null), close: () => undefined }), changed: (n) => void changed.push(n) }) }
}
const rail = { type: 'http', url: 'https://mcp.railway.com' }

beforeEach(() => {
  state.servers = { 'chat-1': { railway: rail }, 'chat-2': { railway: rail }, 'chat-3': {} }
  state.reconnected = []
  state.cleared = []
  state.bare = []
  state.globals = {}
  state.result = { status: 'connected', tools: [{ name: 'list_projects', description: '' }], message: '' }
  const q = (k: string) => ({ reconnectMcpServer: async (n: string) => void state.reconnected.push(`${k}:${n}`), close: () => undefined })
  state.queries = { 'chat-1': q('chat-1'), 'chat-2': q('chat-2') }
})

describe('signIns: where a sign-in runs, and who takes it', () => {
  it("in the conversation's own session; the other conversations with that server plug it in again", async () => {
    const { s, changed } = ctx()
    expect(await s.signIn('/p', 'railway', 'chat-1')).toEqual(state.result)
    expect(state.bare).toEqual([])
    expect(state.reconnected).toEqual(['chat-2:railway'])
    expect(state.cleared).toEqual(['chat-1:railway', 'chat-2:railway'])
    expect(changed).toEqual(['railway'])
  })

  it('outside a session: a Claude Code with that server alone', async () => {
    state.globals = { railway: rail, other: { type: 'http', url: 'https://x' } }
    const { s } = ctx()
    await s.signIn('', 'railway')
    expect(state.bare).toEqual([{ railway: rail }])
  })

  it('a server nobody has: failed, no window', async () => {
    const { s } = ctx()
    expect(await s.signIn('', 'nope')).toEqual({ status: 'failed', tools: [], message: 'No server nope for this project.' })
  })

  it('cancelled: nothing plugged in again, nothing said changed', async () => {
    state.result = { status: 'cancelled', tools: [], message: 'closed' }
    const { s, changed } = ctx()
    await s.signIn('/p', 'railway', 'chat-1')
    expect(state.reconnected).toEqual([])
    expect(changed).toEqual([])
  })
})

describe("signIns: a session's request (mcp_login), its card, its answer", () => {
  const ask = { id: 7, project: '/p', folder: 'f1', session: 'sess-1', name: 'railway', created_at: new Date().toISOString() }

  it('kept with its label until answered; declined: cancelled for the session, the card leaves', async () => {
    const { s } = ctx()
    s.ask(ask)
    expect(s.asks()).toEqual([{ ...ask, label: 'railway' }])
    expect(await s.answer(7, false)).toEqual({ status: 'cancelled', tools: [], message: 'The person chose not to sign in now.' })
    expect(s.asks()).toEqual([])
    expect(await s.answer(7, true)).toBeNull()
  })

  it("signed in from the session's own conversation: its result goes back", async () => {
    const { s } = ctx()
    s.ask(ask)
    expect(await s.answer(7, true)).toEqual(state.result)
    expect(state.bare).toEqual([])
  })

  it('a request older than 20 minutes left the screen', () => {
    const { s } = ctx()
    s.ask({ ...ask, created_at: new Date(Date.now() - 21 * 60_000).toISOString() })
    expect(s.asks()).toEqual([])
  })

  it("knows the session's servers and the project's", () => {
    state.globals = { figma: { type: 'http', url: 'https://mcp.figma.com/mcp' } }
    const { s } = ctx()
    expect(s.knows('/p', 'railway', 'chat-1')).toBe(true)
    expect(s.knows('/p', 'figma')).toBe(true)
    expect(s.knows('/p', 'nope', 'chat-1')).toBe(false)
  })
})
