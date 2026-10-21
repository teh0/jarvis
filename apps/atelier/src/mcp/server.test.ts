import { DatabaseSync } from 'node:sqlite'
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { migrate } from '../main/db.js'

/**
 * The MCP server as the ticket session's AI demo sees it: launched the way
 * Claude Code launches it, on a test database, and called tool by tool.
 */
const folder = mkdtempSync(join(tmpdir(), 'mcp-demo-'))
const dbPath = join(folder, 'atelier.db')
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4])

const client = new Client({ name: 'test', version: '1' })
let db: DatabaseSync

const callTool = async (name: string, args: Record<string, unknown> = {}): Promise<{ text: string; isError: boolean }> => {
  const r = (await client.callTool({ name, arguments: args })) as { content: { text: string }[]; isError?: boolean }
  return { text: r.content[0]?.text ?? '', isError: r.isError === true }
}

beforeAll(async () => {
  db = new DatabaseSync(dbPath)
  migrate(db)
  db.prepare(
    `insert into ticket (id, project, slug, type, title, phase, created_at, updated_at, body)
     values ('t1', '/projets/basta', 'b/basta', 'bug', 'Un petit-déjeuner en trop', 'ready', '', '', '# Un petit-déjeuner en trop')`,
  ).run()
  db.prepare(
    `insert into demo (ticket, attempt, state, queued_at, session) values ('t1', 1, 'running', '', 's1')`,
  ).run()
  mkdirSync(join(folder, 'demo'), { recursive: true })
  writeFileSync(join(folder, 'demo', 'etape-1.png'), PNG)
  writeFileSync(join(folder, 'pas-une-image.png'), 'bonjour')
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

describe('the MCP server, for the AI demo of a ticket session', () => {
  it('has the demo tools', async () => {
    const names = (await client.listTools()).tools.map((t) => t.name)
    for (const n of ['demo_plan', 'demo_step', 'demo_summary', 'device', 'preview']) expect(names).toContain(n)
    // The project's knowledge is in its repo's .jarvis/ (decision 022): no sheet, no workflow documents.
    for (const n of ['project_sheet_read', 'project_sheet_write', 'project_sheet_propose', 'workflow_read']) expect(names).not.toContain(n)
  })

  it('the plan: as many steps as the ticket needs, each an action and an expected result', async () => {
    expect((await callTool('demo_plan', { steps: [] })).isError).toBe(true)
    expect((await callTool('demo_plan', { steps: [{ title: 't', action: 'a', expected: '', surface: 'iOS' }] })).isError).toBe(true)
    // Where it's played, declared: the Test tab groups on it.
    expect((await callTool('demo_plan', { steps: [{ title: 't', action: 'a', expected: 'b' }] })).isError).toBe(true)
    const steps = [1, 2, 3].map((n) => ({ title: `pas ${n}`, action: `geste ${n}`, expected: `écran ${n}`, surface: n === 3 ? 'API' : 'iOS' }))
    expect((await callTool('demo_plan', { steps: steps })).isError).toBe(false)
    expect(db.prepare('select count(*) as n from demo_step').get()).toEqual({ n: 3 })
    expect(db.prepare('select surface from demo_step order by n').all().map((r) => r.surface)).toEqual(['iOS', 'iOS', 'API'])
  })

  it('a reported step keeps its screenshot in the database', async () => {
    const r = await callTool('demo_step', { n: 1, status: 'ok', screenshot: 'etape-1.png', note: 'la liste est juste' })
    expect(r.text).toContain('screenshot kept')
    const e = db.prepare('select status, screenshot, screenshot_path from demo_step where n = 1').get() as {
      status: string
      screenshot: Uint8Array
      screenshot_path: string
    }
    expect(e.status).toBe('ok')
    expect(Buffer.from(e.screenshot).equals(PNG)).toBe(true)
    expect(e.screenshot_path).toBe(join(folder, 'demo', 'etape-1.png'))
  })

  it('refuses a screenshot that is not a PNG, and a failure without a note', async () => {
    expect((await callTool('demo_step', { n: 2, status: 'ok', screenshot: join(folder, 'pas-une-image.png'), note: 'x' })).isError).toBe(true)
    expect((await callTool('demo_step', { n: 2, status: 'failed', note: '' })).isError).toBe(true)
  })

  it('the plan can no longer be rewritten once a step is reported', async () => {
    const steps = [1, 2, 3].map((n) => ({ title: `autre ${n}`, action: `autre ${n}`, expected: `x ${n}`, surface: 'iOS' }))
    expect((await callTool('demo_plan', { steps: steps })).isError).toBe(true)
  })

  it('the last reported step says to stop', async () => {
    await callTool('demo_step', { n: 2, status: 'failed', note: 'une ligne à 0' })
    expect((await callTool('demo_step', { n: 3, status: 'ok', note: 'ok' })).text).toContain('demo_summary')
  })

  it('a demo that did not pass ends with its summary: why, and what the person has to do', async () => {
    expect((await callTool('demo_summary', { why: ' ', todo: [] })).isError).toBe(true)
    const r = await callTool('demo_summary', { why: 'La liste garde une ligne à 0.', todo: ['Rien : le code repart corriger.', ' '] })
    expect(r.text).toContain('Stop now')
    expect(db.prepare('select summary, todo from demo order by id desc limit 1').get()).toEqual({
      summary: 'La liste garde une ligne à 0.',
      todo: '["Rien : le code repart corriger."]',
    })
  })

  it('gives the Figma design to follow: the ticket’s screen, then the project’s files', async () => {
    expect((await callTool('ticket_read')).text).not.toContain('FIGMA')
    db.prepare("update ticket set figma = ? where id = 't1'").run('https://www.figma.com/design/AbC/Basta?node-id=1-2')
    db.prepare(
      "insert into figma_file (project, name, link, added_at) values ('/projets/basta', 'Basta', 'https://www.figma.com/design/AbC/Basta', '')",
    ).run()
    const t = (await callTool('ticket_read')).text
    expect(t).toContain("This ticket's screen: https://www.figma.com/design/AbC/Basta?node-id=1-2")
    expect(t).toContain('- Basta: https://www.figma.com/design/AbC/Basta')
  })

  it('names the Framelink server of the design’s account, once it has an MCP access', async () => {
    db.prepare(
      "insert into figma_account (id, name, slug, token, token_handle, token_state, created_at) values (1, 'Studio', 'studio', 'Q0lQSEVS', 'Theo', 'ok', '')",
    ).run()
    const t = (await callTool('ticket_read')).text
    expect(t).toContain('figma-studio')
    expect(t).toContain('get_figma_data')
    expect(t).not.toContain('Q0lQSEVS')
  })

  it('tells which screen Theo is looking at in the Figma tab', async () => {
    expect((await callTool('figma_current')).text).toContain("hasn't opened")
    db.prepare(
      "insert into figma_view (ticket, link, file_key, node_id, account, updated_at) values ('t1', 'https://www.figma.com/design/AbC/Basta?node-id=5-620', 'AbC', '5:620', 1, '')",
    ).run()
    const t = (await callTool('figma_current')).text
    expect(t).toContain('fileKey: AbC')
    expect(t).toContain('nodeId: 5:620')
    expect(t).toContain('figma-studio')
    expect(t).not.toContain('Q0lQSEVS')
  })
})

describe('the MCP server, for a cleanup', () => {
  const cleanupClient = new Client({ name: 'test-brut', version: '1' })

  beforeAll(async () => {
    await cleanupClient.connect(
      new StdioClientTransport({
        command: process.execPath,
        args: [
          join(import.meta.dirname, 'server.mjs'),
          '--ticket', 't1', '--phase', 'cleanup', '--db', dbPath, '--folder', folder, '--session', 's2',
        ],
        stderr: 'ignore',
      }),
    )
  }, 20_000)

  afterAll(async () => {
    await cleanupClient.close()
  })

  it('accepts « Quand c’est réglé », what the client said they want to see', async () => {
    const r = (await cleanupClient.callTool({
      name: 'ticket_write',
      arguments: {
        body: [
          '# Un petit-déjeuner en trop',
          '## Le symptôme',
          'Un petit-déjeuner à 0 apparaît.',
          '## Quand c’est réglé',
          '- Avec 1 petit-déjeuner choisi, une seule recette de petit-déjeuner.',
        ].join('\n'),
      },
    })) as { content: { text: string }[]; isError?: boolean }
        expect(r.isError).not.toBe(true)
  })
})
