import { DatabaseSync } from 'node:sqlite'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { migrate } from '../main/db.js'

/** conversation_title as a discussion of Basta calls it, beside two older discussions and a mission. */
const folder = mkdtempSync(join(tmpdir(), 'mcp-title-'))
const dbPath = join(folder, 'atelier.db')
let db: DatabaseSync
const clients: Client[] = []

const connect = async (session: string, project = '/p/basta'): Promise<Client> => {
  const client = new Client({ name: 'test', version: '1' })
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: [join(import.meta.dirname, 'server.mjs'), '--ticket', 'discussion-basta', '--phase', 'discussion', '--db', dbPath, '--session', session, '--project', project],
      env: { ...(process.env as Record<string, string>), CLAUDE_CONFIG_DIR: folder },
      stderr: 'ignore',
    }),
  )
  clients.push(client)
  return client
}
const call = async (client: Client, title: unknown) => {
  const r = (await client.callTool({ name: 'conversation_title', arguments: { title } })) as { content: { text: string }[]; isError?: boolean }
  return { text: r.content[0]?.text ?? '', isError: r.isError === true }
}
const titleOf = (session: string): string => (db.prepare('select title from discussion where session = ?').get(session) as { title: string } | undefined)?.title ?? ''

beforeAll(() => {
  db = new DatabaseSync(dbPath)
  migrate(db)
  db.prepare("insert into project (path, slug, name, added_at) values ('/p/basta', 'b/basta', 'Basta', '')").run()
  const add = db.prepare('insert into discussion (session, project, created_at, title) values (?, ?, ?, ?)')
  add.run('old', '/p/basta', '2026-11-01', '')
  add.run('named', '/p/basta', '2026-11-02', 'Coupon en centimes')
  add.run('brain', '/p/basta', '2026-11-03', '')
  add.run('elsewhere', '/p/other', '2026-11-03', 'Barre latérale du projet')
  add.run('s1', '/p/basta', '2026-11-04', '')
  db.prepare("insert into mission (id, project, number, session, title, created_at, updated_at) values ('m1', '/p/basta', 1, 'brain', 'Paiement', '', '')").run()
  // The older one has no title of Jarvis's: its transcript's names it.
  mkdirSync(join(folder, 'projects', '-p-basta'), { recursive: true })
  writeFileSync(join(folder, 'projects', '-p-basta', 'old.jsonl'), `${JSON.stringify({ type: 'ai-title', aiTitle: 'Design du projet' })}\n`)
})

afterAll(async () => {
  for (const c of clients) await c.close()
})

describe('conversation_title, a discussion naming itself', () => {
  it("is refused with a title another discussion of the project shows, whatever its case or accents, and lists the others'", async () => {
    const s1 = await connect('s1')
    const r = await call(s1, 'design du projét')
    expect(r.isError).toBe(true)
    expect(r.text).toContain('« Design du projet »')
    expect(r.text).toContain("The project's other conversations: « Design du projet », « Coupon en centimes ».")
    expect((await call(s1, 'COUPON en centimes')).isError).toBe(true)
    expect(titleOf('s1')).toBe('')
  })

  it('is refused empty or too long', async () => {
    const s1 = await connect('s1')
    expect((await call(s1, '  ')).isError).toBe(true)
    expect((await call(s1, 'a'.repeat(61))).isError).toBe(true)
  })

  it("keeps the title, and lets another project's or a mission's be the same", async () => {
    const s1 = await connect('s1')
    const r = await call(s1, '  Barre latérale du projet ')
    expect(r.isError).toBe(false)
    expect(r.text).toContain('Named « Barre latérale du projet »')
    expect(titleOf('s1')).toBe('Barre latérale du projet')
    expect((await call(s1, 'Paiement')).isError).toBe(false)
    // Renamed when its subject changes: its own former title is no twin.
    expect((await call(s1, 'Barre latérale du projet')).isError).toBe(false)
  })

  it("is refused to a mission's brain: its title is the mission's", async () => {
    const brain = await connect('brain')
    const r = await call(brain, 'Paiement Stripe')
    expect(r.isError).toBe(true)
    expect(r.text).toContain('mission_write')
  })
})
