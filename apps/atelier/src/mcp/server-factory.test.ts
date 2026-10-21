import { DatabaseSync } from 'node:sqlite'
import { mkdtempSync, readFileSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { migrate } from '../main/db.js'

/** The MCP server as the factory's site manager sees it, then as the session of a ticket it wrote. */
const folder = mkdtempSync(join(tmpdir(), 'mcp-factory-'))
const dbPath = join(folder, 'atelier.db')
let db: DatabaseSync

const connect = async (args: string[]): Promise<Client> => {
  const client = new Client({ name: 'test', version: '1' })
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: [join(import.meta.dirname, 'server.mjs'), '--db', dbPath, '--folder', folder, '--session', 's1', ...args],
      stderr: 'ignore',
    }),
  )
  return client
}
const callTool = async (client: Client, name: string, args: Record<string, unknown> = {}) => {
  const r = (await client.callTool({ name, arguments: args })) as { content: { text: string }[]; isError?: boolean }
  return { text: r.content[0]?.text ?? '', isError: r.isError === true }
}

let manager: Client
beforeAll(async () => {
  db = new DatabaseSync(dbPath)
  migrate(db)
  db.prepare("insert into project (path, slug, name, added_at) values ('/p/basta', 'b/basta', 'Basta', '')").run()
  manager = await connect(['--ticket', 'factory-basta', '--phase', 'factory', '--project', '/p/basta'])
}, 20_000)

afterAll(async () => {
  await manager.close()
})

describe('the factory’s site manager', () => {
  it('has every Jarvis tool', async () => {
    const names = (await manager.listTools()).tools.map((t) => t.name)
    for (const n of ['ticket_create', 'ticket_start', 'board_read', 'notify', 'ask']) expect(names).toContain(n)
  })

  it('writes tickets marked as the factory’s, which their session reads as such', async () => {
    expect((await callTool(manager, 'ticket_create', { body: '# Login\n\n## Why\n\nx', type: 'feature' })).isError).toBe(false)
    const t = db.prepare("select id, origin from ticket where title = 'Login'").get() as { id: string; origin: string }
    expect(t.origin).toBe('factory')
    const session = await connect(['--ticket', t.id, '--phase', 'ticket'])
    const r = await callTool(session, 'ticket_read')
    await session.close()
    expect(r.text.split('\n').slice(0, 2)).toEqual([
      'Ticket type: feature',
      'Carried by the factory: the person is away. The site manager reads your hand-off.',
    ])
  }, 20_000)

  it('lets a factory ticket play its own AI demo: nobody is there to start it', async () => {
    const t = db.prepare("select id from ticket where title = 'Login'").get() as { id: string }
    const session = await connect(['--ticket', t.id, '--phase', 'ticket'])
    await callTool(session, 'demo_plan', { steps: [{ title: 'Open', action: 'Open the app', expected: 'The login screen', surface: 'iOS' }] })
    const r = await callTool(session, 'demo_step', { n: 1, status: 'ok' })
    await session.close()
    expect(r.isError).toBe(false)
    expect((db.prepare('select state from demo where ticket = ?').get(t.id) as { state: string }).state).toBe('passed')
  }, 20_000)

  it('sends a ticket back with a message its session will hear', async () => {
    const t = db.prepare("select id, number from ticket where title = 'Login'").get() as { id: string; number: number }
    const r = await callTool(manager, 'ticket_start', { ticket: `n°${t.number}`, message: 'Integrate main first.' })
    expect(r.text).toContain('sent back')
    const v = db.prepare("select note from verdict where ticket = ? and step = 'start' order by rowid desc").get(t.id) as { note: string }
    expect(JSON.parse(v.note)).toEqual({ message: 'Integrate main first.' })
  }, 20_000)

  it('waits its turn when another ticket’s demo holds the simulator', async () => {
    expect((await callTool(manager, 'ticket_create', { body: '# Settings\n\n## Why\n\nx', type: 'feature' })).isError).toBe(false)
    const t = db.prepare("select id from ticket where title = 'Settings'").get() as { id: string }
    db.prepare("insert into demo (ticket, attempt, state, priority, queued_at, origin) values ('other', 1, 'running', 0, '', 'code')").run()
    const session = await connect(['--ticket', t.id, '--phase', 'ticket'])
    await callTool(session, 'demo_plan', { steps: [{ title: 'Settings', action: 'Open Settings', expected: 'The list', surface: 'iOS' }] })
    const r = await callTool(session, 'demo_step', { n: 1, status: 'ok' })
    await session.close()
    expect(r.isError).toBe(true)
    expect(r.text).toContain('holds the simulator')
  }, 20_000)

  it('asks without waiting: the card is kept for the person, the tool returns at once', async () => {
    const r = await callTool(manager, 'ask', { wait: false, questions: [{ header: 'Paiement', question: 'Stripe ou RevenueCat ?' }] })
    expect(r.text).toBe('Asked: the card waits for the person; their answer will wake you.')
    const file = readdirSync(folder).find((n) => n.startsWith('ask-') && n.endsWith('.json'))
    const d = JSON.parse(readFileSync(join(folder, file ?? ''), 'utf8'))
    expect(d.later).toBe(true)
    expect(d.tool_input.questions[0].question).toBe('Stripe ou RevenueCat ?')
  }, 20_000)
})
