import { DatabaseSync } from 'node:sqlite'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { migrate } from '../main/db.js'

/** The MCP server as the ticket session sees it when it plans: the plan goes in its own place, apart from the request. */
const folder = mkdtempSync(join(tmpdir(), 'mcp-plan-'))
const dbPath = join(folder, 'atelier.db')
const client = new Client({ name: 'test', version: '1' })
let db: DatabaseSync

const callTool = async (name: string, args: Record<string, unknown> = {}) => {
  const r = (await client.callTool({ name, arguments: args })) as { content: { text: string }[]; isError?: boolean }
  return { text: r.content[0]?.text ?? '', isError: r.isError === true }
}
const row = () => db.prepare("select body, plan from ticket where id = 't1'").get() as { body: string; plan: string }

beforeAll(async () => {
  db = new DatabaseSync(dbPath)
  migrate(db)
  db.prepare(
    `insert into ticket (id, project, slug, type, title, phase, created_at, updated_at, body)
     values ('t1', '/p', 'p', 'feature', 'x', 'ready', '', '', '# Le coupon\n\n## Le besoin\n\nUn coupon retire 10 %.')`,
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

describe('plan_write', () => {
  it('refuses an empty plan', async () => {
    expect((await callTool('plan_write', { plan: '  ' })).isError).toBe(true)
  })

  it('writes the plan apart, and ticket_read gives it under the request', async () => {
    expect((await callTool('plan_write', { plan: '### Tâches\n\n#### Tâche 1 : le calcul\n\n- [ ] test rouge' })).isError).toBe(false)
    expect(row().plan).toContain('Tâche 1')
    expect(row().body).not.toContain('Tâche 1')
    const read = (await callTool('ticket_read')).text
    expect(read.indexOf('Un coupon retire')).toBeLessThan(read.indexOf('# Plan'))
    expect(read).toContain('Tâche 1 : le calcul')
  })

  it('keeps the plan out of the request when the whole ticket is rewritten from what was read', async () => {
    const read = (await callTool('ticket_read')).text.replace(/^Type du ticket : \w+\n\n/, '')
    expect((await callTool('ticket_write', { body: `${read}` })).isError).toBe(false)
    expect(row().body).not.toContain('# Plan')
    expect(row().body).toContain('Un coupon retire')
    expect(row().plan).toContain('Tâche 1')
  })
})

describe('ticket_read: the model of each phase, apart from the ticket', () => {
  it('ends with the models Jarvis stored, never in the ticket body', async () => {
    db.prepare("insert or replace into setting (key, value) values ('phaseModels', ?)").run(
      JSON.stringify({ plan: 'fable', implement: 'sonnet', review: 'opus', demo: 'sonnet' }),
    )
    const text = (await callTool('ticket_read')).text
    expect(text).toMatch(/---\nJarvis, not part of the ticket — Models for the subagents you send \(name it on each\): plan → fable, code → sonnet, review and foundation → opus, scenario and demo → sonnet\.$/)
    db.prepare("delete from setting where key = 'phaseModels'").run()
  })
})

describe('plan_check: one box ticked as its output is seen', () => {
  const plan = [
    '## Tâches',
    '### Tâche 1 : le coupon',
    '- [x] **Rouge**',
    '- [x] **Vert**',
    '### Tâche 2 : l’affichage',
    '- [ ] **Rouge** : `coupon.test.ts`',
    '- [ ] **Vert** :',
    '- [ ] **Vérif** : `npm test`',
    '- [ ] **Commité**',
  ].join('\n')

  it('ticks the box of the right task, adds the proof, says what is left', async () => {
    await callTool('plan_write', { plan })
    const r = await callTool('plan_check', { task: '2', box: 'Vert', note: '4 pass' })
    expect(r.isError).toBe(false)
    expect(r.text).toContain('3 box(es) left in task 2')
    expect(row().plan).toContain('- [x] **Vert** : 4 pass')
    expect(row().plan).toContain('- [ ] **Rouge** : `coupon.test.ts`')
    // accents and case don't matter
    expect((await callTool('plan_check', { task: 'Tâche 2', box: 'verif' })).isError).toBe(false)
    expect(row().plan).toContain('- [x] **Vérif** : `npm test`')
  })

  it('refuses what is not in the plan, and never ticks twice', async () => {
    expect((await callTool('plan_check', { task: '9', box: 'Rouge' })).isError).toBe(true)
    expect((await callTool('plan_check', { task: '2', box: 'Relu' })).isError).toBe(true)
    expect((await callTool('plan_check', { task: '1', box: 'Rouge' })).text).toBe('Already ticked.')
  })
})

