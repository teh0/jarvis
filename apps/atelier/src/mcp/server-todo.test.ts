import { DatabaseSync } from 'node:sqlite'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { migrate } from '../main/db.js'

/** A session notes a line in its project's « À faire » when the user asks (todo_add), and reads what is left (todo_list). */
const folder = mkdtempSync(join(tmpdir(), 'mcp-todo-'))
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
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: [join(import.meta.dirname, 'server.mjs'), '--ticket', 'discussion-basta', '--phase', 'discussion', '--db', dbPath, '--folder', folder, '--session', 's1', '--project', '/p/basta'],
      stderr: 'ignore',
    }),
  )
}, 20_000)

afterAll(async () => {
  await client.close()
})

describe('todo_add, todo_list', () => {
  it("notes a line in the session's project, from its conversation, and tells the screen", async () => {
    const r = await callTool('todo_add', { text: '  Vérifier le paywall\n sur iPhone SE ' })
    expect(r.isError).toBe(false)
    expect(r.text).toContain('Vérifier le paywall sur iPhone SE')
    expect(db.prepare('select project, text, session, done_at from todo').all()).toEqual([{ project: '/p/basta', text: 'Vérifier le paywall sur iPhone SE', session: 's1', done_at: null }])
    expect(db.prepare("select note from verdict where step = 'todos'").all()).toEqual([{ note: JSON.stringify({ project: '/p/basta' }) }])
    expect((await callTool('todo_add', { text: '   ' })).isError).toBe(true)
  })

  it('reads the lines still to do and how many are done', async () => {
    db.prepare("insert into todo (project, text, created_at, done_at) values ('/p/basta', 'Déjà fait', '2026-12-01', '2026-12-01')").run()
    db.prepare("insert into todo (project, text, created_at) values ('/p/autre', 'Ailleurs', '2026-12-01')").run()
    const r = await callTool('todo_list')
    expect(r.text).toContain('- Vérifier le paywall sur iPhone SE')
    expect(r.text).not.toContain('Déjà fait')
    expect(r.text).not.toContain('Ailleurs')
    expect(r.text).toContain('1 done.')
  })
})
