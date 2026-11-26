import { describe, expect, it } from 'vitest'
import { isCallback, runLogin, type LoginDriver, type LoginStart, type LoginWindow } from './mcpLogin'

const START: LoginStart = { authUrl: 'https://backboard.railway.com/oauth/auth?state=s1', requiresUserAction: true, callbackExpected: true, redirectScheme: 'localhost', state: 's1', callbackPort: 53171 }

/** A Claude Code that answers as 2.1.287 did against Railway, recording the calls. */
function driver(over: Partial<LoginDriver> & { start?: LoginStart; statuses?: string[] } = {}) {
  const calls: string[] = []
  const statuses = [...(over.statuses ?? ['connected'])]
  const d: LoginDriver = {
    authenticate: over.authenticate ?? (async (n) => (calls.push(`auth ${n}`), over.start ?? START)),
    submit: over.submit ?? (async (n, u) => void calls.push(`submit ${n} ${u}`)),
    reconnect: async (n) => void calls.push(`reconnect ${n}`),
    status: async () => {
      const s = statuses.length > 1 ? statuses.shift()! : statuses[0]
      return { status: s, tools: s === 'connected' ? [{ name: 'list_projects', description: 'Lists projects.' }] : [], error: s === 'failed' ? 'boom' : undefined }
    },
  }
  return { d, calls }
}

/** A window that ends as told, remembering what it was opened on and whether it was closed. */
function page(end: { caught: string } | 'reached' | null | 'never') {
  const seen = { url: '', closed: false, isCallback: (_u: string) => false }
  const open: LoginWindow = (url, isCb) => {
    seen.url = url
    seen.isCallback = isCb
    return { done: end === 'never' ? new Promise(() => undefined) : Promise.resolve(end), close: () => void (seen.closed = true) }
  }
  return { open, seen }
}

const OPTS = { pollMs: 1, settleMs: 30 }

describe('isCallback: where the provider sends the browser back', () => {
  it('is the CLI listener on its port, at /callback', () => {
    expect(isCallback('http://localhost:53171/callback?code=c&state=s1', 53171)).toBe(true)
    expect(isCallback('http://127.0.0.1:53171/callback?code=c', 53171)).toBe(true)
  })
  it('is not another port, path, host or scheme', () => {
    expect(isCallback('http://localhost:9999/callback?code=c', 53171)).toBe(false)
    expect(isCallback('http://localhost:53171/other', 53171)).toBe(false)
    expect(isCallback('https://localhost:53171/callback', 53171)).toBe(false)
    expect(isCallback('https://evil.example/callback?x=http://localhost:53171/callback', 53171)).toBe(false)
    expect(isCallback('not a url', 53171)).toBe(false)
  })
})

describe('runLogin: one sign-in, start to end', () => {
  it('opens the page, hands the caught callback to Claude Code, plugs the server in again and says its tools', async () => {
    const { d, calls } = driver()
    const w = page({ caught: 'http://localhost:53171/callback?code=c&state=s1' })
    const r = await runLogin('railway', d, w.open, OPTS)
    expect(w.seen.url).toBe(START.authUrl)
    expect(w.seen.isCallback('http://localhost:53171/callback?code=c')).toBe(true)
    expect(calls).toEqual(['auth railway', 'submit railway http://localhost:53171/callback?code=c&state=s1', 'reconnect railway'])
    expect(r).toEqual({ status: 'connected', tools: [{ name: 'list_projects', description: 'Lists projects.' }], message: '' })
  })

  it('waits while the server is pending after the sign-in', async () => {
    const { d } = driver({ statuses: ['pending', 'needs-auth', 'connected'] })
    expect((await runLogin('railway', d, page({ caught: 'http://localhost:53171/callback?code=c&state=s1' }).open, OPTS)).status).toBe('connected')
  })

  it('submits nothing when the CLI listener got the callback itself', async () => {
    const { d, calls } = driver()
    const r = await runLogin('railway', d, page('reached').open, OPTS)
    expect(calls).toEqual(['auth railway', 'reconnect railway'])
    expect(r.status).toBe('connected')
  })

  it('a closed window is cancelled, and the flow Claude Code keeps open is ended as refused', async () => {
    const { d, calls } = driver()
    const r = await runLogin('railway', d, page(null).open, OPTS)
    expect(r.status).toBe('cancelled')
    expect(calls).toEqual(['auth railway', 'submit railway http://localhost:53171/callback?error=access_denied&state=s1'])
  })

  it('too long: the window closes, the flow ends, failed', async () => {
    const { d, calls } = driver()
    const w = page('never')
    const r = await runLogin('railway', d, w.open, { ...OPTS, timeoutMs: 10 })
    expect(r.status).toBe('failed')
    expect(w.seen.closed).toBe(true)
    expect(calls.at(-1)).toContain('error=access_denied')
  })

  it("Claude Code's refusal of the callback is the failure's message", async () => {
    const { d } = driver({ submit: async () => Promise.reject(new Error('OAuth error: access_denied - ')) })
    const r = await runLogin('railway', d, page({ caught: 'http://localhost:53171/callback?error=access_denied&state=s1' }).open, OPTS)
    expect(r).toEqual({ status: 'failed', tools: [], message: 'OAuth error: access_denied - ' })
  })

  it('a server Claude Code does not know fails at once, no window', async () => {
    const { d } = driver({ authenticate: async () => Promise.reject(new Error('Server not found: nope')) })
    const w = page(null)
    const r = await runLogin('nope', d, w.open, OPTS)
    expect(r).toEqual({ status: 'failed', tools: [], message: 'Server not found: nope' })
    expect(w.seen.url).toBe('')
  })

  it('already signed in (no page to show): only plugged in again', async () => {
    const { d, calls } = driver({ start: { requiresUserAction: false, callbackExpected: false } })
    const w = page(null)
    const r = await runLogin('railway', d, w.open, OPTS)
    expect(w.seen.url).toBe('')
    expect(calls).toEqual(['auth railway', 'reconnect railway'])
    expect(r.status).toBe('connected')
  })

  it('signed in but still refused by the server: failed, said', async () => {
    const { d } = driver({ statuses: ['needs-auth'] })
    const r = await runLogin('railway', d, page({ caught: 'http://localhost:53171/callback?code=c&state=s1' }).open, OPTS)
    expect(r).toEqual({ status: 'failed', tools: [], message: 'Signed in, but the server still asks for a sign-in.' })
  })

  it('a server that fails to start after the sign-in: its error', async () => {
    const { d } = driver({ statuses: ['failed'] })
    expect(await runLogin('railway', d, page('reached').open, OPTS)).toEqual({ status: 'failed', tools: [], message: 'boom' })
  })
})

describe('runLogin: stopped, or a Claude Code that never answers', () => {
  it('stopped while the page is open: the page closes, the flow is ended as refused, cancelled', async () => {
    const { d, calls } = driver()
    const w = page('never')
    const stop = new AbortController()
    let url = ''
    const r = runLogin('railway', d, w.open, { ...OPTS, signal: stop.signal, opened: (u) => (url = u) })
    await new Promise((x) => setTimeout(x, 0))
    expect(url).toBe(START.authUrl)
    stop.abort()
    expect(await r).toEqual({ status: 'cancelled', tools: [], message: 'The person stopped the sign-in.' })
    expect(w.seen.closed).toBe(true)
    expect(calls).toEqual(['auth railway', 'submit railway http://localhost:53171/callback?error=access_denied&state=s1'])
  })

  it('no sign-in page in time: failed, no page opened', async () => {
    const { d } = driver({ authenticate: () => new Promise(() => undefined) })
    const w = page('never')
    const r = await runLogin('railway', d, w.open, { ...OPTS, startMs: 5 })
    expect(r.status).toBe('failed')
    expect(w.seen.url).toBe('')
  })
})
