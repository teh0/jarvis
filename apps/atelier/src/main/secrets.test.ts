import { existsSync, mkdirSync, mkdtempSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import type { Cipher } from './figmaAccounts'

/** A fake keychain: reversible, and never the plain value at rest. */
const cipher: Cipher = {
  available: () => true,
  encrypt: (p) => Buffer.from(`enc:${Buffer.from(p).toString('base64')}`),
  decrypt: (b) => Buffer.from(String(b).slice(4), 'base64').toString(),
}

let s: typeof import('./secrets')
let db: typeof import('./db')
beforeAll(async () => {
  process.env['ATELIER_BASE'] = join(mkdtempSync(join(tmpdir(), 'base-secrets-')), 'atelier.db')
  db = await import('./db')
  s = await import('./secrets')
})

describe("a project's .env files", () => {
  it('give their values to mask, examples left out, and are never copied to the store', () => {
    const p = mkdtempSync(join(tmpdir(), 'envs-'))
    writeFileSync(join(p, '.env.local'), 'API_URL=https://x.test\nSTRIPE_KEY="sk_live_abc"\n')
    mkdirSync(join(p, 'app'))
    writeFileSync(join(p, 'app', '.env'), 'export DB_PASS=pw-123456\n')
    writeFileSync(join(p, '.env.example'), 'STRIPE_KEY=sk_example_000\n')
    expect(s.envFileValues(p).sort()).toEqual(['https://x.test', 'pw-123456', 'sk_live_abc'])
    expect(s.secretsOf(p)).toEqual(expect.not.arrayContaining([expect.objectContaining({ scope: 'project' })]))
  })
})

describe('a secret asked for that the project\'s .env files already hold', () => {
  it('lists every file that holds it, so the person picks — never a guess between environments', () => {
    const p = mkdtempSync(join(tmpdir(), 'envs-'))
    writeFileSync(join(p, '.env.local'), 'DB_PASS=local-pw # the local base\n')
    writeFileSync(join(p, '.env.production'), 'DB_PASS="prod pw"\nOTHER=1\n')
    writeFileSync(join(p, '.env.example'), 'DB_PASS=example\n')
    expect(s.envFilesHolding(p, 'DB_PASS').sort()).toEqual(['.env.local', '.env.production'])
    expect(s.envFilesHolding(p, 'MISSING')).toEqual([])
  })
  it('stores the value of the file picked, read as dotenv reads it (comment and quotes out)', () => {
    const p = mkdtempSync(join(tmpdir(), 'envs-'))
    writeFileSync(join(p, '.env.local'), 'DB_PASS=local-pw # the local base\n')
    writeFileSync(join(p, '.env.production'), 'DB_PASS="prod pw"\n')
    const ask = (): number => {
      db.open(process.env['ATELIER_BASE']!).prepare('insert into secret_request (project, name, created_at) values (?, ?, ?)').run(p, 'DB_PASS', new Date().toISOString())
      return s.pendingRequests().at(-1)!.id
    }
    const wrong = ask()
    expect(s.answerFromEnv(cipher, wrong, '.env.example').ok).toBe(false)
    s.answerRequest(cipher, wrong, null)
    expect(s.answerFromEnv(cipher, ask(), '.env.local').ok).toBe(true)
    expect(s.envFor(cipher, p).DB_PASS).toBe('local-pw')
    expect(s.answerFromEnv(cipher, ask(), '.env.production').ok).toBe(true)
    expect(s.envFor(cipher, p).DB_PASS).toBe('prod pw')
  })
})

describe('a leak', () => {
  it('is noted against the secret, and forgotten once its value changes', () => {
    s.setSecret(cipher, 'project', '/p/leaky', 'API_TOKEN', 'tok-abcdef-123')
    expect(s.recordLeaks(cipher, '/p/leaky', 'sess-9', '{"text":"nothing here"}')).toEqual([])
    expect(s.recordLeaks(cipher, '/p/leaky', 'sess-9', '{"text":"Bearer tok-abcdef-123"}')).toEqual(['API_TOKEN'])
    expect(s.secretsOf('/p/leaky').find((x) => x.name === 'API_TOKEN')?.leaked_at).toBeTruthy()
    s.setSecret(cipher, 'project', '/p/leaky', 'API_TOKEN', 'tok-new-value-456')
    expect(s.secretsOf('/p/leaky').find((x) => x.name === 'API_TOKEN')?.leaked_at).toBeNull()
  })
})

describe('the secret store', () => {
  it('stores encrypted, lists names only, and gives a project its environment', () => {
    expect(s.setSecret(cipher, 'project', '/p/basta', 'TEST_PASSWORD', 'hunter2').ok).toBe(true)
    expect(s.setSecret(cipher, 'studio', '', 'SUPABASE_ACCESS_TOKEN', 'sbp_x').ok).toBe(true)
    expect(s.setSecret(cipher, 'project', '/p/basta', 'bad name', 'x').ok).toBe(false)
    const raw = db.open(db.dbPath()).prepare('select value from secret').all() as { value: Uint8Array }[]
    expect(raw.every((r) => !Buffer.from(r.value).toString().includes('hunter2'))).toBe(true)
    expect(s.secretsOf('/p/basta')).toEqual([
      expect.objectContaining({ name: 'TEST_PASSWORD', scope: 'project', linked: true }),
      expect.objectContaining({ name: 'SUPABASE_ACCESS_TOKEN', scope: 'studio', linked: false }),
    ])
    // A studio secret reaches a project only once linked.
    expect(s.envFor(cipher, '/p/basta')).toEqual({ TEST_PASSWORD: 'hunter2' })
    s.linkStudioSecret('/p/basta', 'SUPABASE_ACCESS_TOKEN', true)
    expect(s.envFor(cipher, '/p/basta')).toEqual({ TEST_PASSWORD: 'hunter2', SUPABASE_ACCESS_TOKEN: 'sbp_x' })
    expect(s.envFor(cipher, '/p/other')).toEqual({})
  })

  it('answers a request: the value goes to the project store, the request closes', () => {
    db.open(db.dbPath())
      .prepare("insert into secret_request (project, name, why, created_at) values ('/p/basta', 'STRIPE_TEST_KEY', 'the demo pays', '')")
      .run()
    const [r] = s.pendingRequests()
    expect(r.name).toBe('STRIPE_TEST_KEY')
    expect(s.answerRequest(cipher, r.id, 'sk_test_1').ok).toBe(true)
    expect(s.pendingRequests()).toEqual([])
    expect(s.envFor(cipher, '/p/basta').STRIPE_TEST_KEY).toBe('sk_test_1')
  })
})

describe('a secret copied', () => {
  it("gives the clear value of the project's or the studio's, and nothing for one that doesn't exist", () => {
    s.setSecret(cipher, 'project', '/p/copy', 'API_KEY', 'proj-value')
    s.setSecret(cipher, 'studio', '', 'SHARED_KEY', 'studio-value')
    expect(s.secretValue(cipher, 'project', '/p/copy', 'API_KEY')).toBe('proj-value')
    expect(s.secretValue(cipher, 'studio', '', 'SHARED_KEY')).toBe('studio-value')
    expect(s.secretValue(cipher, 'project', '/p/other', 'API_KEY')).toBeNull()
  })
})

describe('a secret request left by a session that is gone', () => {
  const ask = (folder: string, session: string): void =>
    void db.open(db.dbPath()).prepare("insert into secret_request (project, folder, session, name, why, created_at) values ('/p/x', ?, ?, 'TOKEN', 'why', '')").run(folder, session)
  it("is closed when a new session starts in its folder, the new one's kept", () => {
    ask('setup-x', 'old')
    ask('setup-x', 'new')
    ask('other', 'old')
    s.dropOrphanRequests('setup-x', 'new')
    expect(s.pendingRequests().map((r) => `${r.folder}:${r.session}`)).toEqual(['setup-x:new', 'other:old'])
  })
  it('is closed, every one, at the start', () => {
    s.dropOrphanRequests()
    expect(s.pendingRequests()).toEqual([])
  })
})

describe("a live session's secrets.env", () => {
  const folders = mkdtempSync(join(tmpdir(), 'sessions-'))
  const pathOf = (folder: string): string => {
    mkdirSync(join(folders, folder), { recursive: true })
    return join(folders, folder, 'secrets.env')
  }
  const ask = (project: string, name: string): number => {
    db.open(db.dbPath()).prepare('insert into secret_request (project, name, created_at) values (?, ?, ?)').run(project, name, '')
    return s.pendingRequests().at(-1)!.id
  }

  it('holds every secret of the project after three requests in a row, not only the last one', () => {
    const files = s.liveSecretsFiles(cipher, pathOf)
    files.open('mission-ads', '/p/ads')
    for (const [name, value] of [['ADS_CLIENT_ID', 'fake-id'], ['ADS_TEAM_ID', 'fake-team'], ['ADS_KEY', "fake'key"]]) {
      s.answerRequest(cipher, ask('/p/ads', name), value)
      files.refresh('/p/ads')
    }
    const text = readFileSync(pathOf('mission-ads'), 'utf8')
    expect(text).toBe(s.secretsFileText({ ADS_CLIENT_ID: 'fake-id', ADS_KEY: "fake'key", ADS_TEAM_ID: 'fake-team' }))
    expect(text).toContain("ADS_KEY='fake'\\''key'")
    expect(statSync(pathOf('mission-ads')).mode & 0o777).toBe(0o600)
  })

  it("rewrites, on a change, the live sessions of that project only; a studio secret, every project's", () => {
    const files = s.liveSecretsFiles(cipher, pathOf)
    files.open('one', '/p/one')
    files.open('two', '/p/two')
    s.setSecret(cipher, 'project', '/p/one', 'ONE_TOKEN', 'fake-1')
    s.setSecret(cipher, 'project', '/p/two', 'TWO_TOKEN', 'fake-2')
    files.refresh('/p/one')
    expect(readFileSync(pathOf('one'), 'utf8')).toBe("ONE_TOKEN='fake-1'\n")
    expect(readFileSync(pathOf('two'), 'utf8')).toBe('')
    s.setSecret(cipher, 'studio', '', 'STUDIO_TOKEN', 'fake-s')
    s.linkStudioSecret('/p/two', 'STUDIO_TOKEN', true)
    files.refresh()
    expect(readFileSync(pathOf('one'), 'utf8')).toBe("ONE_TOKEN='fake-1'\n")
    expect(readFileSync(pathOf('two'), 'utf8')).toBe("STUDIO_TOKEN='fake-s'\nTWO_TOKEN='fake-2'\n")
    s.removeSecret('project', '/p/one', 'ONE_TOKEN')
    files.refresh('/p/one')
    expect(readFileSync(pathOf('one'), 'utf8')).toBe('')
  })

  it('goes with its session, but not under a newer session of the same folder', () => {
    const files = s.liveSecretsFiles(cipher, pathOf)
    const closeOld = files.open('setup', '/p/one')
    const closeNew = files.open('setup', '/p/one')
    closeOld()
    expect(existsSync(pathOf('setup'))).toBe(true)
    closeNew()
    expect(existsSync(join(folders, 'setup', 'secrets.env'))).toBe(false)
    s.setSecret(cipher, 'project', '/p/one', 'LATER', 'fake-later')
    files.refresh('/p/one')
    expect(existsSync(join(folders, 'setup', 'secrets.env'))).toBe(false)
  })
})

describe('an app variable asked for with its .env file', () => {
  it('goes to that file only, never to the store; a file git would commit is refused', () => {
    const p = mkdtempSync(join(tmpdir(), 'app-repo-'))
    execFileSync('git', ['init', '-q', p])
    writeFileSync(join(p, '.gitignore'), '.env*\n!.env.example\n')
    const ask = (file: string): number => {
      db.open(db.dbPath()).prepare('insert into secret_request (project, name, file, created_at) values (?, ?, ?, ?)').run(p, 'DATABASE_URL', file, '')
      return s.pendingRequests().at(-1)!.id
    }
    expect(s.answerRequest(cipher, ask('apps/api/.env'), 'postgres://fake').ok).toBe(true)
    expect(readFileSync(join(p, 'apps', 'api', '.env'), 'utf8')).toBe('DATABASE_URL=postgres://fake\n')
    expect(s.envFor(cipher, p)).toEqual({})
    const tracked = ask('.env.example')
    expect(s.answerRequest(cipher, tracked, 'postgres://fake').ok).toBe(false)
    expect(existsSync(join(p, '.env.example'))).toBe(false)
    s.answerRequest(cipher, tracked, null)
  })
})

describe('a secret for every project', () => {
  it('is asked once, stored for the studio, and reaches every project — the ones added later too', () => {
    const id = Number(
      db.open(db.dbPath()).prepare("insert into secret_request (project, name, why, scope, created_at) values ('/p/one', 'OVH_TOKEN', 'the OVH server', 'all', '')").run().lastInsertRowid,
    )
    expect(s.pendingRequests().find((r) => r.id === id)?.scope).toBe('all')
    expect(s.answerRequest(cipher, id, 'ovh-value').ok).toBe(true)
    expect(s.envFor(cipher, '/p/one').OVH_TOKEN).toBe('ovh-value')
    expect(s.envFor(cipher, '/p/added-later').OVH_TOKEN).toBe('ovh-value')
    // No project (the settings trying a global server): those given to every project.
    expect(s.envFor(cipher, '').OVH_TOKEN).toBe('ovh-value')
    expect(s.secretsOf('/p/added-later').find((x) => x.name === 'OVH_TOKEN')).toMatchObject({ scope: 'studio', linked: true, everywhere: true })
  })
})
