import { afterEach, describe, expect, it, vi } from 'vitest'

// Fake logins only: no real token is read nor sent.
const logins = vi.hoisted(() => new Map<string, { accessToken: string; expiresAt: number | null; subscriptionType: string } | null>())
vi.mock('./claudeOauth.js', async (actual) => ({ ...(await actual<typeof import('./claudeOauth.js')>()), loginOf: async (dir?: string) => logins.get(dir ?? '') ?? null }))

const { forgetIdentity, identityOf, knownIdentity, sameLogin } = await import('./claudeIdentity.js')

const profile = (email: string, accountId: string, orgId: string): Response =>
  new Response(JSON.stringify({ account: { email, uuid: accountId }, organization: { uuid: orgId, name: `${email}'s Organization` } }), { status: 200 })

afterEach(() => {
  vi.unstubAllGlobals()
  logins.clear()
})

describe('identityOf', () => {
  it('asks the token who it is, once per login while it is kept', async () => {
    logins.set('/a', { accessToken: 'fake-a', expiresAt: null, subscriptionType: 'max' })
    const fetch = vi.fn(async () => profile('studio@example.com', 'acc-1', 'org-1'))
    vi.stubGlobal('fetch', fetch)
    const [x, y] = await Promise.all([identityOf('/a'), identityOf('/a')])
    expect(x).toEqual({ email: 'studio@example.com', accountId: 'acc-1', orgId: 'org-1', orgName: "studio@example.com's Organization" })
    expect(y).toEqual(x)
    await identityOf('/a')
    expect(fetch).toHaveBeenCalledTimes(1)
    expect((fetch.mock.calls[0] as unknown as [string, { headers: Record<string, string> }])[1].headers.Authorization).toBe('Bearer fake-a')
    expect(knownIdentity('/a')?.email).toBe('studio@example.com')
  })

  it('gives null without asking when there is no login, or an expired one: the caller falls back to auth status', async () => {
    const fetch = vi.fn()
    vi.stubGlobal('fetch', fetch)
    expect(await identityOf('/none')).toBeNull()
    logins.set('/old', { accessToken: 'fake-old', expiresAt: Date.now() - 1, subscriptionType: '' })
    expect(await identityOf('/old')).toBeNull()
    expect(fetch).not.toHaveBeenCalled()
  })

  it('keeps the last identity when the endpoint fails, and waits what it asks before asking again', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    logins.set('/b', { accessToken: 'fake-b', expiresAt: null, subscriptionType: '' })
    vi.stubGlobal('fetch', vi.fn(async () => profile('cours@example.com', 'acc-2', 'org-2')))
    await identityOf('/b')
    vi.setSystemTime(Date.now() + 6 * 60_000)
    const refusing = vi.fn(async () => new Response('', { status: 429, headers: { 'retry-after': '120' } }))
    vi.stubGlobal('fetch', refusing)
    expect((await identityOf('/b'))?.email).toBe('cours@example.com')
    expect((await identityOf('/b'))?.email).toBe('cours@example.com')
    expect(refusing).toHaveBeenCalledTimes(1)
    // Forgotten (a login ran): asked again at once.
    forgetIdentity('/b')
    expect(await identityOf('/b')).toBeNull()
    expect(refusing).toHaveBeenCalledTimes(2)
    vi.useRealTimers()
  })

  it('gives null on a failure with nothing known', async () => {
    logins.set('/c', { accessToken: 'fake-c', expiresAt: null, subscriptionType: '' })
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline') }))
    expect(await identityOf('/c')).toBeNull()
  })
})

describe('sameLogin', () => {
  it('is the same account by its uuid, else by its email; not two seats of one organization', () => {
    expect(sameLogin({ email: 'a@x.com', accountId: '1' }, { email: 'b@x.com', accountId: '1' })).toBe(true)
    expect(sameLogin({ email: 'a@x.com', accountId: '1' }, { email: 'a@x.com', accountId: '2' })).toBe(false)
    expect(sameLogin({ email: 'A@x.com', accountId: '' }, { email: 'a@x.com', accountId: '2' })).toBe(true)
    expect(sameLogin({ email: '', accountId: '' }, { email: '', accountId: '' })).toBe(false)
  })
})
