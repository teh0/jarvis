import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import type { McpHealth } from '../shared/mcpHealth'
import { sessionServers } from '../shared/mcpScopes'

let tools: typeof import('./mcpTools')
let mcp: typeof import('./mcp')
beforeAll(async () => {
  process.env['ATELIER_BASE'] = join(mkdtempSync(join(tmpdir(), 'base-mcp-tools-')), 'atelier.db')
  tools = await import('./mcpTools')
  mcp = await import('./mcp')
})

const ok = (names: string[]): McpHealth => ({ state: 'ok', message: '', tools: names.map((name) => ({ name, description: '' })), missing: [], checkedAt: 'now' })
let project: string
let dataDir: string
let applied: Record<string, unknown>[]
let started: Record<string, unknown>
const ctx = (over: Partial<import('./mcpTools').McpToolsContext> = {}): import('./mcpTools').McpToolsContext => ({
  project,
  dataDir,
  started,
  env: () => ({ OVH_TOKEN: 'secret-value-1234' }),
  check: async () => ok(['list_domains']),
  applyLive: async (s) => {
    applied.push(s)
    return { added: [], removed: [], errors: {} }
  },
  ...over,
})
const run = async (op: string, a: Record<string, unknown> = {}, over = {}) => {
  const r = await tools.runMcpTool(op, a, ctx(over))
  return { ...r, json: r.isError ? null : JSON.parse(r.text) }
}
const ovh = { type: 'http' as const, url: 'https://mcp.ovh.test/mcp', headers: { Authorization: 'Bearer ${OVH_TOKEN}' } }

beforeEach(() => {
  project = mkdtempSync(join(tmpdir(), 'mcp-tools-repo-'))
  dataDir = mkdtempSync(join(tmpdir(), 'mcp-tools-data-'))
  applied = []
  started = { jarvis: { command: 'node' }, 'jarvis-browser': { command: 'b' } }
})

describe('what a session gets', () => {
  it('global servers first, the repo wins on a same name, Jarvis on top, a project off-switch honoured', () => {
    const merged = sessionServers({ a: { command: 'global-a' }, b: { command: 'global-b' }, c: { command: 'global-c' } }, ['c'], { a: { command: 'repo-a' } }, { jarvis: { command: 'j' } })
    expect(merged).toEqual({ a: { command: 'repo-a' }, b: { command: 'global-b' }, jarvis: { command: 'j' } })
    expect(Object.keys(merged)).toEqual(['a', 'b', 'jarvis'])
  })

  it('the off-switch is kept per project in Jarvis, not in the repo', () => {
    mcp.setOffIn(project, 'ovh', true)
    expect(mcp.offIn(project)).toEqual(['ovh'])
    expect(mcp.offIn('/another')).toEqual([])
    mcp.setOffIn(project, 'ovh', false)
    expect(mcp.offIn(project)).toEqual([])
  })
})

describe('mcp_add', () => {
  it('writes the list for every project, keeps its other keys, tries it and plugs it in live', async () => {
    writeFileSync(mcp.globalFile(dataDir), JSON.stringify({ note: 'kept', mcpServers: {} }))
    const r = await run('mcp_add', { name: 'ovh', scope: 'global', server: ovh })
    expect(r.isError).toBe(false)
    expect(JSON.parse(readFileSync(mcp.globalFile(dataDir), 'utf8'))).toEqual({ note: 'kept', mcpServers: { ovh } })
    expect(r.json).toMatchObject({ name: 'ovh', scope: 'global', status: 'ok', tools: [{ name: 'list_domains', description: '' }], missing: [], live: 'applied' })
    // The whole set, Jarvis's own kept as they were, the new one filled from the secrets in memory only.
    expect(applied[0]).toEqual({ ...started, ovh: { ...ovh, headers: { Authorization: 'Bearer secret-value-1234' } } })
    expect(readFileSync(mcp.globalFile(dataDir), 'utf8')).not.toContain('secret-value')
  })

  it('writes the repo for the project scope, and asks replace to overwrite', async () => {
    expect((await run('mcp_add', { name: 'ovh', scope: 'project', server: ovh })).isError).toBe(false)
    expect(mcp.read(project).servers).toEqual({ ovh })
    const again = await run('mcp_add', { name: 'ovh', scope: 'project', server: { command: 'npx' } })
    expect(again.isError).toBe(true)
    expect(again.text).toContain('replace: true')
    expect((await run('mcp_add', { name: 'ovh', scope: 'project', server: { command: 'npx' }, replace: true })).isError).toBe(false)
    expect(mcp.read(project).servers).toEqual({ ovh: { type: 'stdio', command: 'npx' } })
  })

  it('refuses a secret in plain text, writes nothing, and says how instead — without the value', async () => {
    const r = await run('mcp_add', { name: 'ovh', scope: 'global', server: { ...ovh, headers: { Authorization: 'Bearer sk_live_abcdefghijklmnop' } } })
    expect(r.isError).toBe(true)
    expect(r.text).toContain('${OVH_TOKEN}')
    expect(r.text).toContain('secret_request')
    expect(r.text).not.toContain('sk_live_abcdefghijklmnop')
    const argv = await run('mcp_add', { name: 'x', scope: 'project', server: { command: 'npx', args: ['x-mcp', '--api-key=abcd1234efgh5678'] } })
    expect(argv.isError).toBe(true)
    expect(argv.text).not.toContain('abcd1234efgh5678')
    expect(mcp.readGlobal(dataDir).servers).toEqual({})
    expect(mcp.read(project).servers).toEqual({})
  })

  it('checks the name, the scope and the shape, and never touches Jarvis\'s own', async () => {
    expect((await run('mcp_add', { name: 'bad name', scope: 'global', server: ovh })).isError).toBe(true)
    expect((await run('mcp_add', { name: 'ovh', scope: 'everywhere', server: ovh })).isError).toBe(true)
    expect((await run('mcp_add', { name: 'ovh', scope: 'global', server: { type: 'http', url: 'ftp://x' } })).isError).toBe(true)
    expect((await run('mcp_add', { name: 'ovh', scope: 'global', server: { command: 'x', cwd: '/' } })).text).toContain('not cwd')
    expect((await run('mcp_add', { name: 'jarvis-browser', scope: 'global', server: ovh })).text).toContain("Jarvis's own")
  })

  it('says the repo wins when it has a server of the same name, and the missing variables', async () => {
    mcp.write(project, { ovh: { command: 'repo-ovh' } })
    started = { ...started, ovh: { command: 'repo-ovh' } }
    const missing: McpHealth = { state: 'missing_token', message: '', tools: null, missing: ['OVH_TOKEN'], checkedAt: 'now' }
    const r = await run('mcp_add', { name: 'ovh', scope: 'global', server: ovh }, { check: async () => missing })
    expect(r.json).toMatchObject({ status: 'missing_token', missing: ['OVH_TOKEN'], tools: [], live: 'not_in_this_project' })
    expect(r.json.note).toContain("the repo's wins")
    expect(applied).toEqual([])
  })

  it('says the tools arrive next session when the session is not running here', async () => {
    const r = await run('mcp_add', { name: 'ovh', scope: 'global', server: ovh }, { applyLive: null })
    expect(r.json.live).toBe('next_session')
  })

  it('takes `all`, the word a session started before 2026-11-12 says, as global', async () => {
    const r = await run('mcp_add', { name: 'ovh', scope: 'all', server: ovh, replace: true })
    expect(r.json).toMatchObject({ name: 'ovh', scope: 'global', file: mcp.globalFile(dataDir) })
  })
})

describe('mcp_list, mcp_check, mcp_remove', () => {
  it('lists by scope, with on/off for the globals and Jarvis\'s own not editable', async () => {
    mcp.writeGlobal(dataDir, { ovh, mail: { command: 'mail-mcp', env: { MAIL_KEY: '${MAIL_KEY}' } } })
    mcp.setOffIn(project, 'mail', true)
    mcp.write(project, { sentry: { type: 'http', url: 'https://mcp.sentry.dev/mcp' } })
    const r = await run('mcp_list')
    expect(r.json.servers).toEqual([
      { name: 'ovh', scope: 'global', editable: true, on: true, transport: 'http', target: 'https://mcp.ovh.test/mcp', variables: ['OVH_TOKEN'], missing: [] },
      { name: 'mail', scope: 'global', editable: true, on: false, off_in_this_project: true, transport: 'stdio', target: 'mail-mcp', variables: ['MAIL_KEY'], missing: ['MAIL_KEY'] },
      { name: 'sentry', scope: 'project', editable: true, transport: 'http', target: 'https://mcp.sentry.dev/mcp', variables: [], missing: [] },
      { name: 'jarvis', scope: 'jarvis', editable: false },
      { name: 'jarvis-browser', scope: 'jarvis', editable: false },
    ])
  })

  it('checks again by name, and removes from the scope named, live too', async () => {
    mcp.writeGlobal(dataDir, { ovh })
    started = { ...started, ovh }
    let forced = false
    const c = await run('mcp_check', { name: 'ovh' }, { check: async (_n: string, _s: unknown, force: boolean) => ((forced = force), ok(['a', 'b'])) })
    expect(forced).toBe(true)
    // The session had it with its token unresolved: working now, plugged in again with the token.
    expect(c.json).toEqual({ name: 'ovh', scope: 'global', status: 'ok', message: '', tools: [{ name: 'a', description: '' }, { name: 'b', description: '' }], missing: [], live: 'applied', note: 'Applied to this session: its tools are usable now (as mcp__<name>__<tool>).' })
    expect(applied.at(-1)?.ovh).toEqual({ ...ovh, headers: { Authorization: 'Bearer secret-value-1234' } })
    // Already in the session as it would get it: nothing applied again.
    started = { ...started, ovh: applied.at(-1)?.ovh }
    applied = []
    expect((await run('mcp_check', { name: 'ovh' })).json.live).toBe('unchanged')
    expect(applied).toEqual([])
    expect((await run('mcp_check', { name: 'nope' })).isError).toBe(true)
    expect((await run('mcp_remove', { name: 'ovh', scope: 'project' })).isError).toBe(true)
    const r = await run('mcp_remove', { name: 'ovh', scope: 'global' })
    expect(r.json).toMatchObject({ name: 'ovh', scope: 'global', removed: true, live: 'applied' })
    expect(mcp.readGlobal(dataDir).servers).toEqual({})
    expect(applied[0]).toEqual({ jarvis: { command: 'node' }, 'jarvis-browser': { command: 'b' } })
  })
})
