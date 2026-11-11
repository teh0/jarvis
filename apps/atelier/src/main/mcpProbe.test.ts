import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { probeStdio, withLogin } from './mcpProbe'

const FAKE = join(import.meta.dirname, 'fixtures', 'fakeMcpServer.mjs')
const at = new Date('2026-11-11T10:00:00Z')
const fake = (mode: string): { command: string; args: string[]; env: Record<string, string> } => ({
  command: process.execPath,
  args: [FAKE, '--mode', mode],
  env: { FAKE_ACCOUNT: '${OVH_ACCOUNT}' },
})
const alive = (pid: number): boolean => {
  try {
    process.kill(pid, 0)
    return true
  } catch {
    return false
  }
}

describe('a local server, started for real', () => {
  it('is started in the project with its variables filled, and names its tools', async () => {
    const h = await probeStdio(fake('ok'), { OVH_ACCOUNT: 'acme' }, tmpdir(), at)
    expect(h).toEqual({
      state: 'ok',
      message: '',
      tools: [
        { name: 'list_domains', description: 'Lists the domains of acme.' },
        { name: 'get_dns', description: '' },
      ],
      missing: [],
      checkedAt: at.toISOString(),
    })
  })

  it('is not started when a variable reaches no session', async () => {
    expect(await probeStdio(fake('ok'), {}, tmpdir(), at)).toMatchObject({ state: 'missing_token', missing: ['OVH_ACCOUNT'] })
  })

  it('says a refused token, and a command that does not exist', async () => {
    expect(await probeStdio(fake('refuse'), { OVH_ACCOUNT: 'a' }, tmpdir(), at)).toMatchObject({ state: 'refused', message: 'Error: invalid API key' })
    expect(await probeStdio({ command: 'no-such-mcp-command-x' }, {}, tmpdir(), at)).toMatchObject({ state: 'failed', message: 'command not found: no-such-mcp-command-x' })
  })

  it('gives up on a silent one after its timeout', async () => {
    expect(await probeStdio(fake('silent'), { OVH_ACCOUNT: 'a' }, tmpdir(), at, 800)).toMatchObject({ state: 'unreachable', message: 'no answer in 1 s' })
  })

  it('stops every process it started, the grandchild too', async () => {
    const file = join(mkdtempSync(join(tmpdir(), 'mcp-probe-')), 'pid')
    const h = await probeStdio(fake('child'), { OVH_ACCOUNT: 'a', FAKE_PID_FILE: file }, tmpdir(), at)
    expect(h.state).toBe('ok')
    const pid = Number(readFileSync(file, 'utf8'))
    for (let i = 0; i < 30 && alive(pid); i += 1) await new Promise((r) => setTimeout(r, 100))
    expect(alive(pid)).toBe(false)
  })
})

describe('withLogin: a server signed into by the browser is not « to sign into »', () => {
  const server = { type: 'http' as const, url: 'https://mcp.railway.com' }
  const asks = { state: 'needs_login' as const, message: 'Unauthorized', tools: null, missing: [], checkedAt: '2026-11-11T00:00:00.000Z' }
  const ok = { ...asks, state: 'ok' as const, message: '', tools: [{ name: 'list_projects', description: '' }] }

  it('tried again with the token Claude keeps: its tools', async () => {
    const seen: unknown[] = []
    const h = await withLogin(server, asks, async () => ({ accessToken: 'tok', renewable: true }), async (s) => (seen.push(s), ok))
    expect(h).toEqual(ok)
    expect(seen).toEqual([{ ...server, headers: { Authorization: 'Bearer tok' } }])
  })

  it('its token expired but renewable: signed in, without tools', async () => {
    const h = await withLogin(server, asks, async () => ({ accessToken: 'old', renewable: true }), async () => ({ ...asks, state: 'refused' as const }))
    expect(h.state).toBe('ok')
    expect(h.tools).toBeNull()
  })

  it('never signed into, or expired for good: still to sign into', async () => {
    expect(await withLogin(server, asks, async () => null, async () => ok)).toBe(asks)
    expect((await withLogin(server, asks, async () => ({ accessToken: 'old', renewable: false }), async () => ({ ...asks, state: 'refused' as const }))).state).toBe('needs_login')
  })
})
