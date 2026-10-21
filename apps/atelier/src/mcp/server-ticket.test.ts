import { DatabaseSync } from 'node:sqlite'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { migrate } from '../main/db.js'

/** The MCP server as the ticket session sees it (decision 023): every step's tools, and it declares its state. */
const folder = mkdtempSync(join(tmpdir(), 'mcp-ticket-'))
const dbPath = join(folder, 'atelier.db')
const client = new Client({ name: 'test', version: '1' })
let db: DatabaseSync

const callTool = async (name: string, args: Record<string, unknown> = {}) => {
  const r = (await client.callTool({ name, arguments: args })) as { content: { text: string }[]; isError?: boolean }
  return { text: r.content[0]?.text ?? '', isError: r.isError === true }
}
beforeAll(async () => {
  db = new DatabaseSync(dbPath)
  migrate(db)
  db.prepare("insert into project (path, slug, name, added_at) values ('/p', 'p', 'P', '')").run()
  db.prepare(
    `insert into ticket (id, project, slug, type, title, phase, created_at, updated_at, body)
     values ('t1', '/p', 'p', 'feature', 'x', 'ready', '', '', '# x')`,
  ).run()
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: [
        join(import.meta.dirname, 'server.mjs'),
        '--ticket', 't1', '--phase', 'ticket', '--db', dbPath, '--folder', folder, '--session', 's1',
      ],
      stderr: 'ignore',
    }),
  )
}, 20_000)

afterAll(async () => {
  await client.close()
})

describe('the ticket session', () => {
  it('has every step’s tools, the demo’s, and its state — no verdict', async () => {
    const names = (await client.listTools()).tools.map((t) => t.name)
    for (const n of ['ticket_write', 'plan_write', 'ticket_state', 'secret_set', 'demo_plan', 'demo_step', 'demo_summary', 'device'])
      expect(names).toContain(n)
    expect(names).not.toContain('verdict')
  })

  it('writes the test plan into an attempt to test, before any demo', async () => {
    const steps = [1, 2, 3].map((n) => ({ title: `pas ${n}`, action: `geste ${n}`, expected: `vu ${n}`, surface: 'iOS' }))
    expect((await callTool('demo_plan', { steps })).isError).toBe(false)
    expect(db.prepare("select attempt, state, origin from demo where ticket = 't1' order by id").all()).toEqual([
      { attempt: 1, state: 'toTest', origin: 'code' },
    ])
    expect((await callTool('ticket_state', { state: 'to_test', note: 'À tester.' })).isError).toBe(false)
    expect(db.prepare("select life_state from ticket where id = 't1'").get()).toEqual({ life_state: 'to_test' })
  })

  it('after an AI demo that passed, « to test » opens no blank attempt: the person validates the one played (Theo, 2026-10-19)', async () => {
    db.prepare("update demo set state = 'passed' where ticket = 't1'").run()
    expect((await callTool('ticket_state', { state: 'to_test', note: 'Démo IA passée, à toi de valider.' })).isError).toBe(false)
    expect(db.prepare("select attempt, state from demo where ticket = 't1' order by id").all()).toEqual([{ attempt: 1, state: 'passed' }])
    // A demo that failed, though, is tested again from a fresh attempt.
    db.prepare("update demo set state = 'failed' where ticket = 't1'").run()
    expect((await callTool('ticket_state', { state: 'to_test', note: 'Corrigé, à retester.' })).isError).toBe(false)
    expect(db.prepare("select attempt, state from demo where ticket = 't1' order by id").all()).toEqual([
      { attempt: 1, state: 'failed' },
      { attempt: 2, state: 'toTest' },
    ])
  })

  it('keeps what the release must know, with the state that says it', async () => {
    expect((await callTool('ticket_state', { state: 'ready', note: 'Prêt.', release_note: 'Aucune migration.' })).isError).toBe(false)
    expect(db.prepare("select release_note from ticket where id = 't1'").get()).toEqual({ release_note: 'Aucune migration.' })
    // Said once, it stays when a later state says nothing about it.
    await callTool('ticket_state', { state: 'working', note: 'Je reprends.' })
    expect(db.prepare("select release_note from ticket where id = 't1'").get()).toEqual({ release_note: 'Aucune migration.' })
  })

  it('creates another ticket in its own project, when the person asks', async () => {
    const r = await callTool('ticket_create', { body: '# Deploy rule in the foundation', type: 'feature' })
    expect(r.text).toContain('created')
    expect(db.prepare("select project, slug, phase from ticket where title = 'Deploy rule in the foundation'").get()).toEqual({
      project: '/p',
      slug: 'p',
      phase: 'ready',
    })
  })
})
