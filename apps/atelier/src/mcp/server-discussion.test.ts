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

describe('project_sketch, the map a setup draws', () => {
  it('merges each declaration into the project: only what is passed changes, stakes and parts by name', async () => {
    await callTool('project_sketch', { product: { name: 'Basta' }, stakes: [{ label: 'Compte', from: 'Écrans Apple / Google' }, { label: 'Paiement' }] })
    await callTool('project_sketch', { product: { pitch: 'Le batch cooking' }, stakes: [{ label: 'Compte', decided: 'Apple + Google + e-mail' }, { label: 'Paiement', removed: true }] })
    const r = await callTool('project_sketch', { parts: [{ name: 'App', stacks: ['Flutter'], decided: true }], todo: ['Le prix'] })
    expect(r.isError).toBe(false)
    const s = JSON.parse((db.prepare("select sketch from project where path = '/p/basta'").get() as { sketch: string }).sketch)
    expect(s.product).toEqual({ name: 'Basta', pitch: 'Le batch cooking' })
    expect(s.stakes).toEqual([{ label: 'Compte', from: 'Écrans Apple / Google', decided: 'Apple + Google + e-mail' }])
    expect(s.parts).toEqual([{ name: 'App', stacks: ['Flutter'], decided: true }])
    expect(s.todo).toEqual(['Le prix'])
  })

  it("keeps a chapter's checklist, each box matched by its chapter and label", async () => {
    await callTool('project_sketch', { boxes: [{ chapter: 'Produit', label: "Qui l'utilise", state: 'open' }, { chapter: 'Règles', label: "Qui l'utilise", state: 'open' }] })
    await callTool('project_sketch', { boxes: [{ chapter: 'Produit', label: "Qui l'utilise", state: 'read', value: 'Les studios', from: 'README' }] })
    const s = JSON.parse((db.prepare("select sketch from project where path = '/p/basta'").get() as { sketch: string }).sketch)
    expect(s.boxes).toEqual([
      { chapter: 'Produit', label: "Qui l'utilise", state: 'read', value: 'Les studios', from: 'README' },
      { chapter: 'Règles', label: "Qui l'utilise", state: 'open' },
    ])
  })
})

describe('a discussion, its tools', () => {
  it('offers every Jarvis tool, like any session', async () => {
    const names = (await client.listTools()).tools.map((t) => t.name).sort()
    expect(names).toEqual(['ask', 'demo_plan', 'demo_step', 'demo_summary', 'device', 'figma_current', 'mission_read', 'mission_ticket', 'mission_write', 'notify', 'plan_check', 'plan_section', 'plan_write', 'preview', 'project_list', 'project_sketch', 'screen_open', 'secret_list', 'secret_request', 'secret_set', 'setup_open', 'ticket_pr', 'ticket_read', 'ticket_start', 'ticket_state', 'ticket_write'])
  })

  it("refuses a ticket's tool, attached to no ticket", async () => {
    const r = await callTool('ticket_write', { body: '# x' })
    expect(r.isError).toBe(true)
    expect(r.text).toContain('carries none')
  })

  it('secret_request waits for the person, and never returns the value', async () => {
    const asking = callTool('secret_request', { name: 'TEST_PASSWORD', why: 'se connecter pour la démo' })
    // The screen answers: the value went to the store (stored by the main process).
    await new Promise((r) => setTimeout(r, 300))
    const row = db.prepare("select id from secret_request where name = 'TEST_PASSWORD'").get() as { id: number }
    db.prepare("update secret_request set answered_at = 'now', answer = 'stored' where id = ?").run(row.id)
    const r = await asking
    expect(r.isError).toBe(false)
    expect(r.text).toContain("TEST_PASSWORD is in the project's store")
    expect((await callTool('secret_request', { name: 'bad', why: 'x' })).isError).toBe(true)
  }, 15_000)

  it('setup_open leaves a request for the screen, with its project', async () => {
    expect((await callTool('setup_open')).isError).toBe(false)
    expect(db.prepare("select note from verdict where step = 'open-setup'").all()).toEqual([{ note: '/p/basta' }])
  })
})

describe('acting on its environment, from a discussion', () => {
  beforeAll(() => {
    const add = db.prepare(
      "insert into ticket (id, project, slug, type, title, phase, created_at, updated_at, number, body) values (?, '/p/basta', 'b/basta', ?, ?, 'ready', '', '', ?, ?)",
    )
    add.run('t000000001', 'bug', 'Pod install fails', 1, '# Pod install fails\n\nThe symptom.')
    add.run('t000000002', 'feature', 'Add a filter', 2, '# Add a filter')
  })

  it('lists Jarvis\'s projects, its own marked', async () => {
    const r = await callTool('project_list')
    expect(r.text).toMatch(/^Basta — \/p\/basta — 2 ticket\(s\) \(this session\)$/)
  })

  it('rewrites another ticket of the board, its shape checked', async () => {
    expect((await callTool('ticket_write', { ticket: 'BAS-9', body: '# x' })).isError).toBe(true)
    const body = '# Pod install fails on CI\n\n## Le symptôme\n\nIt fails.\n\n## Quand c’est réglé\n\nIt passes.'
    const r = await callTool('ticket_write', { ticket: '1', body })
    expect(r.isError).toBe(false)
    expect(db.prepare('select title from ticket where number = 1').get()).toEqual({ title: 'Pod install fails on CI' })
  })

  it('starts a ticket waiting on the board', async () => {
    expect((await callTool('ticket_start', { ticket: 'BAS-9' })).isError).toBe(true)
    const r = await callTool('ticket_start', { ticket: '1' })
    expect(r.text).toMatch(/jarvis:\/\/ticket\//)
    const id = (db.prepare('select id from ticket where number = 1').get() as { id: string }).id
    expect(db.prepare("select ticket from verdict where step = 'start' and ticket = ?").all(id)).toHaveLength(1)
  })

  it("links a PR opened by hand to a ticket, beside its others: one in each repo it touches", async () => {
    expect((await callTool('ticket_pr', { url: 'https://example.com/x' })).isError).toBe(true)
    expect((await callTool('ticket_pr', { url: 'https://github.com/o/basta/pull/42' })).isError).toBe(true)
    expect((await callTool('ticket_pr', { ticket: '2', url: 'https://github.com/o/basta/pull/42' })).isError).toBe(false)
    expect((await callTool('ticket_pr', { ticket: '2', url: 'https://github.com/o/infra/pull/7' })).isError).toBe(false)
    const id = (db.prepare('select id from ticket where number = 2').get() as { id: string }).id
    expect(db.prepare('select repo, number, url, state from pull_request where ticket = ? order by number desc').all(id)).toEqual([
      { repo: 'o/basta', number: 42, url: 'https://github.com/o/basta/pull/42', state: 'OPEN' },
      { repo: 'o/infra', number: 7, url: 'https://github.com/o/infra/pull/7', state: 'OPEN' },
    ])
  })

  it('puts a page on screen, nothing else, and notifies', async () => {
    expect((await callTool('screen_open', { what: 'ticket', ticket: '2' })).isError).toBe(true)
    expect((await callTool('screen_open', { what: 'url', url: 'file:///etc/passwd' })).isError).toBe(true)
    expect((await callTool('screen_open', { what: 'url', url: 'http://localhost:3000' })).isError).toBe(false)
    expect((await callTool('preview', { url: 'http://localhost:4000' })).isError).toBe(false)
    expect((await callTool('screen_open', { what: 'board' })).isError).toBe(true)
    const notes = (db.prepare("select note from verdict where step = 'open-screen' order by id").all() as { note: string }[]).map((r) => JSON.parse(r.note))
    expect(notes.map((n) => n.what)).toEqual(['url', 'url'])
    expect(notes[0]).toMatchObject({ url: 'http://localhost:3000', session: 's1', project: '/p/basta' })
    expect((await callTool('notify', { title: 'Fini', body: 'La relecture est faite.' })).isError).toBe(false)
    expect(db.prepare("select count(*) as n from verdict where step = 'notify'").get()).toEqual({ n: 1 })
  })

  it('asks Jarvis for a device, outside a ticket too, and hands its identifier back', async () => {
    // Jarvis's side, played here: it answers the request on its row, as main/index.ts does.
    const jarvis = setInterval(() => {
      const r = db.prepare("select id, note from verdict where step = 'device' and verdict = 'requested'").get() as { id: number; note: string } | undefined
      if (!r) return
      expect(JSON.parse(r.note)).toMatchObject({ platform: 'ios', session: 's1', project: '/p/basta', ticket: false })
      db.prepare("update verdict set verdict = 'answered', note = ?, handled = 1 where id = ?").run(JSON.stringify({ ok: true, url: 'http://127.0.0.1:3100', device: 'ABC-123' }), r.id)
    }, 100)
    const r = await callTool('device', { platform: 'ios' })
    clearInterval(jarvis)
    expect(r.isError).toBe(false)
    expect(r.text).toContain('ABC-123')
  })
})
