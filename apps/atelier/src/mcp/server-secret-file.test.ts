import { DatabaseSync } from 'node:sqlite'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { migrate } from '../main/db.js'

/** An app variable asked for: it goes to the repo's .env file the session names, checked before the person is asked. */
const folder = mkdtempSync(join(tmpdir(), 'mcp-secret-file-'))
const project = mkdtempSync(join(tmpdir(), 'mcp-secret-repo-'))
const dbPath = join(folder, 'atelier.db')
const client = new Client({ name: 'test', version: '1' })
let db: DatabaseSync

const callTool = async (name: string, args: Record<string, unknown> = {}) => {
  const r = (await client.callTool({ name, arguments: args })) as { content: { text: string }[]; isError?: boolean }
  return { text: r.content[0]?.text ?? '', isError: r.isError === true }
}

beforeAll(async () => {
  execFileSync('git', ['init', '-q', project])
  writeFileSync(join(project, '.gitignore'), '.env*\n!.env.example\n')
  db = new DatabaseSync(dbPath)
  migrate(db)
  db.prepare("insert into project (path, slug, name, added_at) values (?, 'b/ads', 'Ads', '')").run(project)
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: [join(import.meta.dirname, 'server.mjs'), '--ticket', 'discussion-ads', '--phase', 'discussion', '--db', dbPath, '--folder', folder, '--session', 's1', '--project', project],
      stderr: 'ignore',
    }),
  )
}, 20_000)

afterAll(async () => {
  await client.close()
})

describe('secret_request with a file', () => {
  it('refuses at once a file git would commit, or one outside the repo', async () => {
    const tracked = await callTool('secret_request', { name: 'DATABASE_URL', why: 'the API', file: '.env.example' })
    expect(tracked.isError).toBe(true)
    expect(tracked.text).toContain("isn't ignored by git")
    expect((await callTool('secret_request', { name: 'DATABASE_URL', why: 'the API', file: '../.env' })).isError).toBe(true)
    expect(db.prepare('select count(*) as n from secret_request').get()).toEqual({ n: 0 })
  })

  it('records the file, and once written says where and how a command loads it', async () => {
    const asking = callTool('secret_request', { name: 'APPLE_ADS_CLIENT_ID', why: 'the ads sync', file: 'apps/api/.env' })
    await new Promise((r) => setTimeout(r, 300))
    const row = db.prepare("select id, file from secret_request where name = 'APPLE_ADS_CLIENT_ID'").get() as { id: number; file: string }
    expect(row.file).toBe('apps/api/.env')
    db.prepare("update secret_request set answered_at = 'now', answer = 'written' where id = ?").run(row.id)
    const r = await asking
    expect(r.isError).toBe(false)
    expect(r.text).toContain('APPLE_ADS_CLIENT_ID is written in apps/api/.env')
    expect(r.text).toContain(`set -a; . '${join(project, 'apps/api/.env')}'; set +a; <command>`)
  }, 15_000)
})
