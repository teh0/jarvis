import { DatabaseSync } from 'node:sqlite'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { migrate } from '../main/db.js'

/** The MCP server as the ticket session sees it (decision 021): every step's tools, the verdict of the step in progress. */
const folder = mkdtempSync(join(tmpdir(), 'mcp-ticket-'))
const dbPath = join(folder, 'atelier.db')
const client = new Client({ name: 'test', version: '1' })
let db: DatabaseSync

const callTool = async (name: string, args: Record<string, unknown> = {}) => {
  const r = (await client.callTool({ name, arguments: args })) as { content: { text: string }[]; isError?: boolean }
  return { text: r.content[0]?.text ?? '', isError: r.isError === true }
}
const started = (step: string) =>
  db.prepare("insert into verdict (ticket, session, step, verdict, note, at, handled) values ('t1', 's1', ?, 'started', '', ?, 1)").run(step, new Date().toISOString())

beforeAll(async () => {
  db = new DatabaseSync(dbPath)
  migrate(db)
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
        '--steps', JSON.stringify({ plan: ['ready', 'missing_info'], review: ['accepted', 'to_fix'] }),
      ],
      stderr: 'ignore',
    }),
  )
}, 20_000)

afterAll(async () => {
  await client.close()
})

describe('the ticket session', () => {
  it('has every step’s tools, and the demo’s', async () => {
    const names = (await client.listTools()).tools.map((t) => t.name)
    for (const n of ['ticket_write', 'plan_write', 'verdict', 'demo_plan', 'demo_step', 'demo_summary', 'device'])
      expect(names).toContain(n)
  })

  it('refuses a verdict before any step, and one that is not the step’s', async () => {
    expect((await callTool('verdict', { verdict: 'ready' })).isError).toBe(true)
    started('plan')
    expect((await callTool('verdict', { verdict: 'accepted' })).isError).toBe(true)
  })

  it('records the verdict under the step in progress, once until Jarvis reads it, then again', async () => {
    expect((await callTool('verdict', { verdict: 'missing_info', note: 'arrondi ?' })).isError).toBe(false)
    expect((await callTool('verdict', { verdict: 'ready' })).isError).toBe(true)
    db.prepare("update verdict set handled = 1 where verdict = 'missing_info'").run()
    // The person answered: the session plans again and gives a new verdict.
    expect((await callTool('verdict', { verdict: 'ready' })).isError).toBe(false)
    const rows = db.prepare("select step, verdict from verdict where verdict <> 'started' order by id").all()
    expect(rows).toEqual([
      { step: 'plan', verdict: 'missing_info' },
      { step: 'plan', verdict: 'ready' },
    ])
    started('review')
    expect((await callTool('verdict', { verdict: 'accepted' })).isError).toBe(false)
  })

  it('opens the next demo attempt itself when the conversation replays a finished one', async () => {
    db.prepare("insert into demo (ticket, attempt, state, priority, queued_at, ended_at) values ('t1', 1, 'blocked', 0, '', 'x')").run()
    const steps = [1, 2, 3].map((n) => ({ action: `geste ${n}`, expected: `vu ${n}` }))
    expect((await callTool('demo_plan', { steps })).isError).toBe(false)
    expect(db.prepare("select attempt, state, session, origin from demo where ticket = 't1' order by id").all()).toEqual([
      { attempt: 1, state: 'blocked', session: '', origin: '' },
      { attempt: 2, state: 'running', session: 's1', origin: 'session' },
    ])
  })
})
