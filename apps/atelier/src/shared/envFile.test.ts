import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, statSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { parse } from 'dotenv'
import { describe, expect, it } from 'vitest'
import { envFileTarget, envLine, writeEnvValue } from './envFile.mjs'

/** A repo that ignores its `.env*` files, `.env.example` excepted, as projects do. */
const repo = (): string => {
  const r = mkdtempSync(join(tmpdir(), 'envfile-'))
  execFileSync('git', ['init', '-q', r])
  writeFileSync(join(r, '.gitignore'), '.env*\n!.env.example\n')
  return r
}

describe('where an app variable may be written', () => {
  it('takes any .env file of the repo, in any folder, that git ignores', () => {
    const r = repo()
    for (const f of ['.env', 'apps/api/.env', '.env.local', 'packages/x/.env.development'])
      expect(envFileTarget(r, f)).toMatchObject({ ok: true, path: join(r, f), rel: f })
  })
  it('refuses a path out of the repo, a file not named .env, a file git would commit', () => {
    const r = repo()
    expect(envFileTarget(r, '../other/.env').ok).toBe(false)
    expect(envFileTarget(r, '/tmp/.env').ok).toBe(false)
    expect(envFileTarget(r, 'apps/api/config.json').ok).toBe(false)
    expect(envFileTarget(r, '').ok).toBe(false)
    const tracked = envFileTarget(r, '.env.example')
    expect(tracked.ok).toBe(false)
    expect(tracked.reason).toContain("isn't ignored by git")
  })
  it('refuses a link that leads out of the repo', () => {
    const r = repo()
    symlinkSync(mkdtempSync(join(tmpdir(), 'outside-')), join(r, 'out'))
    writeFileSync(join(r, '.gitignore'), '.env*\nout\n')
    expect(envFileTarget(r, 'out/.env').ok).toBe(false)
  })
})

describe('a value written in a .env file', () => {
  it('reads back exactly through dotenv, however it is made', () => {
    for (const v of ['plain-value_1', 'with space', 'has#hash', "it's", 'say "hi"', 'multi\nline', 'a$b'])
      expect(parse(`${envLine('KEY', v)}\n`).KEY).toBe(v)
    expect(envLine('KEY', 'plain-value_1')).toBe('KEY=plain-value_1')
    expect(envLine('KEY', 'with space')).toBe("KEY='with space'")
  })
  it('creates the file and its folder, owner only', () => {
    const f = join(repo(), 'apps', 'api', '.env')
    expect(writeEnvValue(f, 'APPLE_ADS_CLIENT_ID', 'fake-id').ok).toBe(true)
    expect(readFileSync(f, 'utf8')).toBe('APPLE_ADS_CLIENT_ID=fake-id\n')
    expect(statSync(f).mode & 0o777).toBe(0o600)
  })
  it('replaces the line the name has, else adds one, the other lines left as they were', () => {
    const f = join(repo(), '.env')
    writeFileSync(f, '# the API\nAPI_URL=https://x.test\nexport TOKEN=old\nOTHER="b c"\n')
    expect(writeEnvValue(f, 'TOKEN', 'fake new').ok).toBe(true)
    expect(readFileSync(f, 'utf8')).toBe("# the API\nAPI_URL=https://x.test\nTOKEN='fake new'\nOTHER=\"b c\"\n")
    expect(writeEnvValue(f, 'ADDED', 'fake-2').ok).toBe(true)
    expect(readFileSync(f, 'utf8').endsWith('OTHER="b c"\nADDED=fake-2\n')).toBe(true)
  })
})
