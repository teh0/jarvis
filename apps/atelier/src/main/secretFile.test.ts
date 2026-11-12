import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import type { Cipher } from './figmaAccounts'
import { readEnvFile } from '../shared/envFile.mjs'

const cipher: Cipher = {
  available: () => true,
  encrypt: (p) => Buffer.from(`enc:${Buffer.from(p).toString('base64')}`),
  decrypt: (b) => Buffer.from(String(b).slice(4), 'base64').toString(),
}

let f: typeof import('./secretFile')
let s: typeof import('./secrets')
let db: typeof import('./db')
const dir = mkdtempSync(join(tmpdir(), 'secret-file-'))
const PEM = '-----BEGIN PRIVATE KEY-----\nMIGTAgEAMBMGByqGSM49AgEGCCqGSM49AwEHBHkwdwIBAQQg\n-----END PRIVATE KEY-----\n'

beforeAll(async () => {
  process.env['ATELIER_BASE'] = join(mkdtempSync(join(tmpdir(), 'base-secret-file-')), 'atelier.db')
  db = await import('./db')
  s = await import('./secrets')
  f = await import('./secretFile')
  writeFileSync(join(dir, 'AuthKey_ABC123.p8'), PEM)
  writeFileSync(join(dir, 'logo.png'), Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x00, 0x01]))
  writeFileSync(join(dir, 'big.pem'), 'x'.repeat(f.MAX_FILE_BYTES + 1))
})

describe('a secret that is a file', () => {
  it('gives its path, the Finder\'s quoted copy too; nothing that is not a file', () => {
    const key = join(dir, 'AuthKey_ABC123.p8')
    expect(f.fileValue('file-path', key)).toEqual({ ok: true, path: key, value: key })
    expect(f.fileValue('file-path', `'${key}'`)).toMatchObject({ ok: true, value: key })
    expect(f.fileValue('file-path', dir)).toEqual({ ok: false, reason: 'not-file' })
    expect(f.fileValue('file-path', 'AuthKey_ABC123.p8')).toEqual({ ok: false, reason: 'not-file' })
    expect(f.fileValue('file-path', join(dir, 'missing.p8'))).toEqual({ ok: false, reason: 'not-file' })
  })

  it('gives its text, refusing a binary or a file too big to be a key', () => {
    expect(f.fileValue('file-contents', join(dir, 'AuthKey_ABC123.p8'))).toMatchObject({ ok: true, value: PEM })
    expect(f.fileValue('file-contents', join(dir, 'logo.png'))).toEqual({ ok: false, reason: 'binary' })
    expect(f.fileValue('file-contents', join(dir, 'big.pem'))).toEqual({ ok: false, reason: 'too-big' })
  })

  it("answers a request where it says: the path, or the key's text, written to the app's .env and read back whole", () => {
    const repo = mkdtempSync(join(tmpdir(), 'secret-file-repo-'))
    execFileSync('git', ['init', '-q', repo])
    writeFileSync(join(repo, '.gitignore'), '.env*\n')
    const ask = (name: string, kind: string): number => {
      db.open(db.dbPath()).prepare('insert into secret_request (project, name, file, kind, created_at) values (?, ?, ?, ?, ?)').run(repo, name, 'apps/api/.env', kind, '')
      return s.pendingRequests().at(-1)!.id
    }
    const key = join(dir, 'AuthKey_ABC123.p8')
    const path = ask('ASC_KEY_PATH', 'file-path')
    expect(f.checkRequestFile(path, key)).toEqual({ ok: true, reason: '', path: key })
    expect(f.answerWithFile(cipher, path, key).ok).toBe(true)
    const text = ask('ASC_KEY', 'file-contents')
    expect(f.checkRequestFile(text, join(dir, 'logo.png'))).toEqual({ ok: false, reason: 'binary', path: '' })
    expect(f.answerWithFile(cipher, text, key).ok).toBe(true)
    expect(readEnvFile(join(repo, 'apps/api/.env'))).toEqual({ ASC_KEY_PATH: key, ASC_KEY: PEM })
    expect(readFileSync(key, 'utf8')).toBe(PEM)
    // A request for a pasted value is not answered with a file.
    expect(f.answerWithFile(cipher, ask('PLAIN', 'text'), key)).toEqual({ ok: false, reason: 'gone' })
  })
})
