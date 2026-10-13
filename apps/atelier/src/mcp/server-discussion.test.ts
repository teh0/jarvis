import { DatabaseSync } from 'node:sqlite'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { migrate } from '../main/db.js'

/** The MCP server as a free discussion sees it: it asks, and creates tickets on the board. */
const folder = mkdtempSync(join(tmpdir(), 'mcp-discussion-'))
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
  db.prepare("insert into project (path, slug, name, added_at) values ('/p/basta', 'b/basta', 'Basta', '')").run()
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: [
        join(import.meta.dirname, 'server.mjs'),
        '--ticket', 'discussion-basta', '--phase', 'discussion', '--db', dbPath, '--folder', folder,
        '--session', 's1', '--project', '/p/basta',
      ],
      stderr: 'ignore',
    }),
  )
}, 20_000)

afterAll(async () => {
  await client.close()
})

describe('ticket_create, from a discussion', () => {
  it('offers every Jarvis tool, like any session', async () => {
    const names = (await client.listTools()).tools.map((t) => t.name).sort()
    expect(names).toEqual(['ask', 'board_read', 'demo_plan', 'demo_step', 'demo_summary', 'device', 'figma_current', 'plan_write', 'preview', 'release_finish', 'release_read', 'secret_list', 'secret_request', 'secret_set', 'setup_open', 'ticket_create', 'ticket_read', 'ticket_state', 'ticket_write'])
  })

  it("refuses a ticket's tool, attached to no ticket, and says where to look", async () => {
    const r = await callTool('ticket_write', { body: '# x' })
    expect(r.isError).toBe(true)
    expect(r.text).toContain('board_read')
    expect((await callTool('release_read')).isError).toBe(true)
  })

  it('secret_request waits for the person, and never returns the value', async () => {
    const asking = callTool('secret_request', { name: 'TEST_PASSWORD', why: 'se connecter pour la démo' })
    // The screen answers: the value went to the store (stored by the main process).
    await new Promise((r) => setTimeout(r, 300))
    const row = db.prepare("select id from secret_request where name = 'TEST_PASSWORD'").get() as { id: number }
    db.prepare("update secret_request set answered_at = 'now', answer = 'stored' where id = ?").run(row.id)
    const r = await asking
    expect(r.isError).toBe(false)
    expect(r.text).toContain('TEST_PASSWORD est dans la réserve')
    expect((await callTool('secret_request', { name: 'bad', why: 'x' })).isError).toBe(true)
  }, 15_000)

  it('setup_open leaves a request for the screen, with its project', async () => {
    expect((await callTool('setup_open')).isError).toBe(false)
    expect(db.prepare("select note from verdict where step = 'open-setup'").all()).toEqual([{ note: '/p/basta' }])
  })

  it('refuses a body without a title', async () => {
    expect((await callTool('ticket_create', { body: 'no title', type: 'bug' })).isError).toBe(true)
  })

  it('creates a ready ticket, numbered, and asks the route to start when told', async () => {
    const a = await callTool('ticket_create', { body: '# Pod install fails\n\nThe symptom.', type: 'bug' })
    expect(a.text).toMatch(/Ticket \w+-1 créé/)
    // The link that opens the ticket in Jarvis, from the terminal.
    expect(a.text).toMatch(/\[\w+-1 · Pod install fails\]\(jarvis:\/\/ticket\/[a-z0-9]{9}\)/)
    const b = await callTool('ticket_create', { body: '# Add a filter', type: 'feature', start: true })
    expect(b.text).toMatch(/Ticket \w+-2 créé/)
    const rows = db.prepare('select title, type, phase, number, slug from ticket order by number').all()
    expect(rows).toEqual([
      { title: 'Pod install fails', type: 'bug', phase: 'ready', number: 1, slug: 'b/basta' },
      { title: 'Add a filter', type: 'feature', phase: 'ready', number: 2, slug: 'b/basta' },
    ])
    const start = db.prepare("select step, verdict from verdict where step = 'start'").all()
    expect(start).toEqual([{ step: 'start', verdict: 'requested' }])
  })

  it('reads the board without touching the database: the list, then one ticket whole', async () => {
    const list = await callTool('board_read')
    expect(list.text.split('\n')).toEqual([
      expect.stringMatching(/^\w+-2 · feature · à faire — Add a filter$/),
      expect.stringMatching(/^\w+-1 · bug · à faire — Pod install fails$/),
    ])
    const one = await callTool('board_read', { ticket: '1' })
    expect(one.text).toContain('The symptom.')
    expect((await callTool('board_read', { ticket: 'BAS-99' })).isError).toBe(true)
  })
})
