import { DatabaseSync } from 'node:sqlite'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { migrate } from '../main/db.js'

/** The MCP server as a route step sees it (here `review`): it hands back one verdict, from its list. */
const folder = mkdtempSync(join(tmpdir(), 'mcp-verdict-'))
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
  db.prepare(
    `insert into ticket (id, project, slug, type, title, phase, created_at, updated_at, body)
     values ('t1', '/p', 'p', 'bug', 'x', 'ready', '', '', '# x')`,
  ).run()
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: [
        join(import.meta.dirname, 'server.mjs'),
        '--ticket', 't1', '--phase', 'review', '--db', dbPath, '--folder', folder, '--session', 's9',
        '--verdicts', 'accepted,to_fix,to_rule',
      ],
      stderr: 'ignore',
    }),
  )
}, 20_000)

afterAll(async () => {
  await client.close()
})

describe('the verdict tool', () => {
  it('is offered to the step, with its verdicts only', async () => {
    const tools = (await client.listTools()).tools
    const v = tools.find((t) => t.name === 'verdict')
    expect(v).toBeDefined()
    expect((v!.inputSchema.properties as Record<string, { enum?: string[] }>).verdict.enum).toEqual([
      'accepted', 'to_fix', 'to_rule',
    ])
  })

  it('refuses an unknown verdict, records a known one once', async () => {
    expect((await callTool('verdict', { verdict: 'lgtm' })).isError).toBe(true)
    const ok = await callTool('verdict', { verdict: 'to_fix', note: '2 findings' })
    expect(ok.isError).toBe(false)
    expect((await callTool('verdict', { verdict: 'accepted' })).isError).toBe(true)
    const rows = db.prepare('select step, verdict, note, session from verdict').all()
    expect(rows).toEqual([{ step: 'review', verdict: 'to_fix', note: '2 findings', session: 's9' }])
  })
})
