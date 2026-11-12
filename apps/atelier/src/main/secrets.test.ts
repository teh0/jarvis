import { existsSync, mkdirSync, mkdtempSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import type { Cipher } from './figmaAccounts'
import { seal } from '../shared/sealed.mjs'

/** A fake keychain: reversible, and never the plain value at rest. */
const cipher: Cipher = {
  available: () => true,
  encrypt: (p) => Buffer.from(`enc:${Buffer.from(p).toString('base64')}`),
  decrypt: (b) => Buffer.from(String(b).slice(4), 'base64').toString(),
}

let s: typeof import('./secrets')
let db: typeof import('./db')
/** A repo that ignores its `.env*` files, `.env.example` excepted, as projects do. */
const repo = (): string => {
  const p = mkdtempSync(join(tmpdir(), 'envs-'))
  execFileSync('git', ['init', '-q', p])
  writeFileSync(join(p, '.gitignore'), '.env*\n!.env.example\n')
  return p
}

beforeAll(async () => {
  process.env['ATELIER_BASE'] = join(mkdtempSync(join(tmpdir(), 'base-secrets-')), 'atelier.db')
  db = await import('./db')
  s = await import('./secrets')
})

describe("a project's .env files", () => {
  it('give their values to mask, examples left out, and are never copied to the vault', () => {
    const p = repo()
    writeFileSync(join(p, '.env.local'), 'API_URL=https://x.test\nSTRIPE_KEY="sk_live_abc"\n')
    mkdirSync(join(p, 'apps', 'api'), { recursive: true })
    writeFileSync(join(p, 'apps', 'api', '.env.staging'), 'export DB_PASS=pw-123456\n')
    writeFileSync(join(p, '.env.example'), 'STRIPE_KEY=sk_example_000\n')
    expect(s.envFileValues(p).sort()).toEqual(['https://x.test', 'pw-123456', 'sk_live_abc'])
    expect(s.secretsOf(p)).toEqual(expect.not.arrayContaining([expect.objectContaining({ scope: 'project' })]))
  })

  it('name, for the screen, what each git-ignored file holds — never a value; a file git tracks is no place for one', () => {
    const p = repo()
    writeFileSync(join(p, '.gitignore'), '.env.local\n')
    writeFileSync(join(p, '.env.local'), 'API_URL=https://x.test\nSTRIPE_KEY="sk_live_abc"\n')
    writeFileSync(join(p, '.env'), 'TRACKED=fake-tracked\n')
    expect(s.envSecretsOf(p)).toEqual([{ file: '.env.local', names: [{ name: 'API_URL', leaked_at: null }, { name: 'STRIPE_KEY', leaked_at: null }] }])
    expect(JSON.stringify(s.envSecretsOf(p))).not.toContain('sk_live_abc')
  })
})

describe('a secret asked for that the project\'s .env files already hold', () => {
  it('lists every file that holds it, so the person picks — never a guess between environments', () => {
    const p = repo()
    writeFileSync(join(p, '.env.local'), 'DB_PASS=local-pw # the local base\n')
    writeFileSync(join(p, '.env.production'), 'DB_PASS="prod pw"\nOTHER=1\n')
    writeFileSync(join(p, '.env.example'), 'DB_PASS=example\n')
    expect(s.envFilesHolding(p, 'DB_PASS').sort()).toEqual(['.env.local', '.env.production'])
    expect(s.envFilesHolding(p, 'MISSING')).toEqual([])
  })
  it('resolves on the file picked, copying nothing — into the vault or another .env', () => {
    const p = repo()
    writeFileSync(join(p, '.env.local'), 'DB_PASS=local-pw # the local base\n')
    writeFileSync(join(p, '.env.production'), 'DB_PASS="prod pw"\n')
    const ask = (file = '', scope = 'project'): number => {
      db.open(db.dbPath()).prepare('insert into secret_request (project, name, file, scope, created_at) values (?, ?, ?, ?, ?)').run(p, 'DB_PASS', file, scope, '')
      return s.pendingRequests().at(-1)!.id
    }
    const wrong = ask()
    expect(s.answerFromEnv(wrong, '.env.example').ok).toBe(false)
    s.answerRequest(cipher, wrong, null)
    for (const [id, file] of [[ask(), '.env.local'], [ask('', 'global'), '.env.production'], [ask('apps/api/.env'), '.env.local']] as const) {
      expect(s.answerFromEnv(id, file).ok).toBe(true)
      expect(db.open(db.dbPath()).prepare('select answer, file from secret_request where id = ?').get(id)).toEqual({ answer: 'in-env', file })
    }
    expect(s.envFor(cipher, p)).toEqual({})
    expect(s.envFor(cipher, '/p/elsewhere').DB_PASS).toBeUndefined()
    expect(existsSync(join(p, 'apps', 'api', '.env'))).toBe(false)
  })
})

describe('a leak', () => {
  it("of a .env value is noted against its name until the file's value changes; ordinary settings aren't looked for", () => {
    const p = repo()
    writeFileSync(join(p, '.env.test'), 'API_KEY=fake-env-key-123\nPORT=3000\nAPI_URL=http://localhost:3000\nMODE=development\n')
    const seen = '{"text":"curl -H fake-env-key-123 http://localhost:3000 in development"}'
    expect(s.recordLeaks(cipher, p, 'sess-env', seen)).toEqual(['API_KEY'])
    expect(s.envSecretsOf(p)[0].names.find((n) => n.name === 'API_KEY')?.leaked_at).toBeTruthy()
    expect(s.envSecretsOf(p)[0].names.filter((n) => n.leaked_at).map((n) => n.name)).toEqual(['API_KEY'])
    writeFileSync(join(p, '.env.test'), 'API_KEY=fake-env-key-456\n')
    expect(s.envSecretsOf(p)[0].names[0].leaked_at).toBeNull()
    // Short values match ordinary text: the vault's minimum holds for the .env too.
    writeFileSync(join(p, '.env.test'), 'PIN=abc\n')
    expect(s.recordLeaks(cipher, p, 'sess-env', '{"text":"abc"}')).toEqual([])
  })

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
  it('stores encrypted, lists names only, and gives a project its environment: global then project, the project winning', () => {
    expect(s.setSecret(cipher, 'project', '/p/basta', 'TEST_PASSWORD', 'hunter2').ok).toBe(true)
    expect(s.setSecret(cipher, 'global', '/p/basta', 'SUPABASE_ACCESS_TOKEN', 'sbp_x').ok).toBe(true)
    expect(s.setSecret(cipher, 'project', '/p/basta', 'bad name', 'x').ok).toBe(false)
    const raw = db.open(db.dbPath()).prepare('select value from secret').all() as { value: Uint8Array }[]
    expect(raw.every((r) => !Buffer.from(r.value).toString().includes('hunter2'))).toBe(true)
    expect(s.secretsOf('/p/basta')).toEqual([
      expect.objectContaining({ name: 'TEST_PASSWORD', scope: 'project', off: false }),
      expect.objectContaining({ name: 'SUPABASE_ACCESS_TOKEN', scope: 'global', off: false }),
    ])
    // A global secret, wherever it was added from, reaches every project.
    expect(s.envFor(cipher, '/p/basta')).toEqual({ TEST_PASSWORD: 'hunter2', SUPABASE_ACCESS_TOKEN: 'sbp_x' })
    expect(s.envFor(cipher, '/p/other')).toEqual({ SUPABASE_ACCESS_TOKEN: 'sbp_x' })
    // A same name in the project: the project's wins.
    s.setSecret(cipher, 'project', '/p/basta', 'SUPABASE_ACCESS_TOKEN', 'sbp_own')
    expect(s.envFor(cipher, '/p/basta').SUPABASE_ACCESS_TOKEN).toBe('sbp_own')
    s.removeSecret('project', '/p/basta', 'SUPABASE_ACCESS_TOKEN')
    // Switched off for one project, it leaves that one only.
    s.setGlobalOff('/p/basta', 'SUPABASE_ACCESS_TOKEN', true)
    expect(s.envFor(cipher, '/p/basta')).toEqual({ TEST_PASSWORD: 'hunter2' })
    expect(s.secretsOf('/p/basta').find((x) => x.name === 'SUPABASE_ACCESS_TOKEN')?.off).toBe(true)
    expect(s.envFor(cipher, '/p/other').SUPABASE_ACCESS_TOKEN).toBe('sbp_x')
    s.setGlobalOff('/p/basta', 'SUPABASE_ACCESS_TOKEN', false)
    expect(s.envFor(cipher, '/p/basta').SUPABASE_ACCESS_TOKEN).toBe('sbp_x')
    // The Coffre (no project): the global ones only.
    expect(s.secretsOf('').map((x) => x.scope)).toEqual(expect.not.arrayContaining(['project']))
    s.removeSecret('global', '', 'SUPABASE_ACCESS_TOKEN')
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
  it("gives the clear value of the project's or a global one, and nothing for one that doesn't exist", () => {
    s.setSecret(cipher, 'project', '/p/copy', 'API_KEY', 'proj-value')
    s.setSecret(cipher, 'global', '', 'SHARED_KEY', 'global-value')
    expect(s.secretValue(cipher, 'project', '/p/copy', 'API_KEY')).toBe('proj-value')
    expect(s.secretValue(cipher, 'global', '/p/copy', 'SHARED_KEY')).toBe('global-value')
    s.removeSecret('global', '', 'SHARED_KEY')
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
      files.refresh('project', '/p/ads')
    }
    const text = readFileSync(pathOf('mission-ads'), 'utf8')
    expect(text).toBe(s.secretsFileText({ ADS_CLIENT_ID: 'fake-id', ADS_KEY: "fake'key", ADS_TEAM_ID: 'fake-team' }))
    expect(text).toContain("ADS_KEY='fake'\\''key'")
    expect(statSync(pathOf('mission-ads')).mode & 0o777).toBe(0o600)
  })

  it("rewrites, on a change, the live sessions of that project only; a global secret, every live session's", () => {
    const files = s.liveSecretsFiles(cipher, pathOf)
    files.open('one', '/p/one')
    files.open('two', '/p/two')
    s.setSecret(cipher, 'project', '/p/one', 'ONE_TOKEN', 'fake-1')
    s.setSecret(cipher, 'project', '/p/two', 'TWO_TOKEN', 'fake-2')
    files.refresh('project', '/p/one')
    expect(readFileSync(pathOf('one'), 'utf8')).toBe("ONE_TOKEN='fake-1'\n")
    expect(readFileSync(pathOf('two'), 'utf8')).toBe('')
    // Added from project two's session, a global secret reaches project one's live session too.
    s.setSecret(cipher, 'global', '/p/two', 'GLOBAL_TOKEN', 'fake-g')
    files.refresh('global', '/p/two')
    expect(readFileSync(pathOf('one'), 'utf8')).toBe("GLOBAL_TOKEN='fake-g'\nONE_TOKEN='fake-1'\n")
    expect(readFileSync(pathOf('two'), 'utf8')).toBe("GLOBAL_TOKEN='fake-g'\nTWO_TOKEN='fake-2'\n")
    s.removeSecret('global', '', 'GLOBAL_TOKEN')
    s.removeSecret('project', '/p/one', 'ONE_TOKEN')
    files.refresh('global', '')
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
    files.refresh('project', '/p/one')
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

describe('a global secret', () => {
  it('asked with a card, is stored once and reaches every project — the ones added later too', () => {
    const id = Number(
      db.open(db.dbPath()).prepare("insert into secret_request (project, name, why, scope, created_at) values ('/p/one', 'OVH_TOKEN', 'the OVH server', 'global', '')").run().lastInsertRowid,
    )
    expect(s.pendingRequests().find((r) => r.id === id)?.scope).toBe('global')
    expect(s.answerRequest(cipher, id, 'ovh-value').ok).toBe(true)
    expect(s.envFor(cipher, '/p/one').OVH_TOKEN).toBe('ovh-value')
    expect(s.envFor(cipher, '/p/added-later').OVH_TOKEN).toBe('ovh-value')
    // No project (the settings trying a global server): the global ones.
    expect(s.envFor(cipher, '').OVH_TOKEN).toBe('ovh-value')
    expect(s.secretsOf('/p/added-later').find((x) => x.name === 'OVH_TOKEN')).toMatchObject({ scope: 'global', off: false })
  })

  it("asked by a session started before the new words (`all`), means the same", () => {
    const id = Number(
      db.open(db.dbPath()).prepare("insert into secret_request (project, name, why, scope, created_at) values ('/p/one', 'OLD_WORD_TOKEN', 'x', 'all', '')").run().lastInsertRowid,
    )
    expect(s.pendingRequests().find((r) => r.id === id)?.scope).toBe('global')
    s.answerRequest(cipher, id, 'fake-old')
    expect(s.envFor(cipher, '/p/somewhere').OLD_WORD_TOKEN).toBe('fake-old')
  })

  it('created by a session (secret_set) arrives sealed, never in clear, and reaches every project', () => {
    const inbox = s.sealedInbox()
    const key = db.setting('secret.sealKey', '')
    expect(key).toContain('PUBLIC KEY')
    const add = db.open(db.dbPath()).prepare('insert into secret_pending (scope, project, name, value, at) values (?, ?, ?, ?, ?)')
    add.run('studio', '/p/two', 'TEST_EMAIL', seal(key, 'fake@test.dev'), '')
    add.run('project', '/p/two', 'NOT_SEALED', 'fake-plain', '')
    const raw = db.open(db.dbPath()).prepare('select value from secret_pending').all() as { value: string }[]
    expect(raw.some((r) => r.value.includes('fake@test.dev'))).toBe(false)
    const got = inbox.take()
    // `studio`, the word before 2026-11-12, is global; a value not sealed with this run's key is dropped.
    expect(got).toEqual([{ scope: 'global', project: '/p/two', name: 'TEST_EMAIL', value: 'fake@test.dev' }])
    expect(db.open(db.dbPath()).prepare('select count(*) as n from secret_pending').get()).toEqual({ n: 0 })
    for (const x of got) s.setSecret(cipher, x.scope, x.project, x.name, x.value)
    expect(s.envFor(cipher, '/p/three').TEST_EMAIL).toBe('fake@test.dev')
  })
})
