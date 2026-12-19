import { EventEmitter } from 'node:events'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'

// A fake Mac: a home of its own, the CLI and the keychain's identities played here. No real login is read.
const fake = vi.hoisted(() => ({
  home: '',
  settings: new Map<string, string>(),
  /** `claude auth status` per config folder ('' the Mac's own) */
  status: new Map<string, { loggedIn: boolean; email: string; subscriptionType: string }>(),
  /** the token's identity per config folder; null when it can't be asked */
  identity: new Map<string, { email: string; accountId: string; orgId: string; orgName: string } | null>(),
  logins: [] as EventEmitter[],
}))

vi.mock('node:os', async (actual) => ({ ...(await actual<typeof import('node:os')>()), homedir: () => fake.home }))
vi.mock('./db.js', () => ({ setting: (k: string, d: string) => fake.settings.get(k) ?? d, setSetting: (k: string, v: string) => void fake.settings.set(k, v) }))
vi.mock('node:child_process', () => ({
  execFileSync: () => '/usr/local/bin/claude',
  execFile: (_bin: string, _args: string[], o: { env: NodeJS.ProcessEnv }, done: (e: null, out: string) => void) =>
    done(null, JSON.stringify(fake.status.get(o.env.CLAUDE_CONFIG_DIR ?? '') ?? { loggedIn: false })),
  spawn: () => {
    const p = Object.assign(new EventEmitter(), { stdout: new EventEmitter(), stderr: new EventEmitter(), stdin: { write: () => true }, kill: () => true })
    fake.logins.push(p)
    return p
  },
}))
vi.mock('./claudeIdentity.js', async (actual) => ({
  ...(await actual<typeof import('./claudeIdentity.js')>()),
  identityOf: async (dir: string) => fake.identity.get(dir) ?? null,
  knownIdentity: (dir: string) => fake.identity.get(dir) ?? null,
  forgetIdentity: () => undefined,
}))

fake.home = mkdtempSync(join(tmpdir(), 'jarvis-accounts-'))
const accounts = await import('./claudeAccounts.js')
const dir = (slug: string): string => join(fake.home, '.claude-accounts', slug)
const who = (email: string, accountId: string) => ({ email, accountId, orgId: `org-${accountId}`, orgName: '' })
/** The browser's login ends: the token and the folder's cache now say `email`. */
const endLogin = (key: string, email: string, accountId: string): Promise<void> => {
  fake.identity.set(key, who(email, accountId))
  fake.status.set(key, { loggedIn: true, email, subscriptionType: 'max' })
  fake.logins.at(-1)!.emit('exit', 0)
  return new Promise((r) => setTimeout(r, 0))
}

beforeEach(() => {
  fake.settings.clear()
  fake.status.clear()
  fake.identity.clear()
  fake.settings.set('claudeAccounts', JSON.stringify(['work']))
  mkdirSync(dir('work'), { recursive: true })
})

describe('listAccounts', () => {
  it("shows the token's email, not the folder's cache, and the terminal's login on an account of Jarvis's as one row", async () => {
    fake.status.set('', { loggedIn: true, email: 'cours@example.com', subscriptionType: 'max' })
    fake.status.set(dir('work'), { loggedIn: true, email: 'studio@example.com', subscriptionType: 'max' })
    fake.identity.set('', who('studio@example.com', 'acc-studio'))
    fake.identity.set(dir('work'), who('studio@example.com', 'acc-studio'))
    const rows = await accounts.listAccounts()
    expect(rows.map((r) => [r.slug, r.email, r.identity, r.sameAs, r.terminal, r.active])).toEqual([['work', 'studio@example.com', 'token', null, true, true]])
  })

  it('falls back to auth status when the token cannot be asked, and says so', async () => {
    fake.status.set('', { loggedIn: true, email: 'cours@example.com', subscriptionType: 'max' })
    fake.identity.set(dir('work'), who('studio@example.com', 'acc-studio'))
    const rows = await accounts.listAccounts()
    expect(rows.map((r) => [r.email, r.identity, r.sameAs])).toEqual([
      ['cours@example.com', 'status', null],
      ['studio@example.com', 'token', null],
    ])
  })
})

describe('reconnect', () => {
  it('flags a login that took another account than the row was, and keeps it', async () => {
    fake.identity.set(dir('work'), who('cours@example.com', 'acc-cours'))
    const done = vi.fn()
    accounts.reconnect('work', done)
    await endLogin(dir('work'), 'studio@example.com', 'acc-studio')
    expect(done).toHaveBeenCalledWith(true, { kind: 'wrongAccount', expected: 'cours@example.com', got: 'studio@example.com' })
    const row = (await accounts.listAccounts()).find((r) => r.slug === 'work')
    expect(row?.email).toBe('studio@example.com')
    expect(row?.wrongAccount).toEqual({ expected: 'cours@example.com', got: 'studio@example.com' })
    // Logged in again with the right account: the flag goes.
    accounts.reconnect('work', vi.fn())
    await endLogin(dir('work'), 'cours@example.com', 'acc-cours')
    expect((await accounts.listAccounts()).find((r) => r.slug === 'work')?.wrongAccount).toBeNull()
  })

  it("logs the Mac's own back in, expecting the folder's cache when its token is another row's", async () => {
    // The Mac's own holds the studio's token, its .claude.json still says 'cours': the row is meant for « cours ».
    writeFileSync(join(fake.home, '.claude.json'), JSON.stringify({ oauthAccount: { emailAddress: 'cours@example.com' } }))
    fake.identity.set('', who('studio@example.com', 'acc-studio'))
    fake.identity.set(dir('work'), who('studio@example.com', 'acc-studio'))
    await accounts.listAccounts()
    const done = vi.fn()
    accounts.reconnect('', done)
    await endLogin('', 'cours@example.com', 'acc-cours')
    expect(done).toHaveBeenCalledWith(true, null)
  })
})

describe('addAccount', () => {
  it("drops a second login of an account already there, by its token's identity, and says which", async () => {
    fake.identity.set(dir('work'), who('studio@example.com', 'acc-studio'))
    const done = vi.fn()
    const { slug } = accounts.addAccount(done)
    // The folder's cache would say another email: the token is what counts.
    fake.status.set(dir(slug), { loggedIn: true, email: 'other@example.com', subscriptionType: 'max' })
    fake.identity.set(dir(slug), who('studio@example.com', 'acc-studio'))
    fake.logins.at(-1)!.emit('exit', 0)
    await vi.waitFor(() => expect(done).toHaveBeenCalled())
    expect(done).toHaveBeenCalledWith(false, { kind: 'duplicate', got: 'studio@example.com', sameAs: 'work' })
    expect(JSON.parse(fake.settings.get('claudeAccounts')!)).toEqual(['work'])
  })
})

describe('expectedLogin and loginCheck', () => {
  it("expects the token's account, the folder's cache when the row shares its login, nothing when neither says", () => {
    expect(accounts.expectedLogin('a@x.com', 'b@x.com', false)).toBe('a@x.com')
    expect(accounts.expectedLogin('a@x.com', 'b@x.com', true)).toBe('b@x.com')
    expect(accounts.expectedLogin('', 'b@x.com', false)).toBe('b@x.com')
    expect(accounts.loginCheck('', 'b@x.com')).toBeNull()
    expect(accounts.loginCheck('A@x.com', 'a@x.com')).toBeNull()
  })
})

describe("the terminal's own login", () => {
  it("leaves the list without being logged out while another account is there, which takes the sessions; back once none is", async () => {
    fake.status.set('', { loggedIn: true, email: 'studio@example.com', subscriptionType: 'max' })
    fake.status.set(dir('work'), { loggedIn: true, email: 'cours@example.com', subscriptionType: 'max' })
    accounts.removeAccount('')
    expect((await accounts.listAccounts()).map((r) => r.slug)).toEqual(['work'])
    expect(accounts.activeAccount()).toBe('work')
    expect(accounts.accountEnv()).toEqual({ CLAUDE_CONFIG_DIR: dir('work') })
    accounts.useAccount('')
    expect(accounts.activeAccount()).toBe('work')
    accounts.removeAccount('work')
    expect((await accounts.listAccounts()).map((r) => r.slug)).toEqual([''])
    expect(accounts.activeAccount()).toBe('')
  })

  it('stays when it is the only account', async () => {
    fake.settings.set('claudeAccounts', '[]')
    accounts.removeAccount('')
    expect((await accounts.listAccounts()).map((r) => r.slug)).toEqual([''])
  })
})
