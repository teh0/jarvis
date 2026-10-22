import { DatabaseSync } from 'node:sqlite'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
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

describe('ticket_create, from a discussion', () => {
  it('offers every Jarvis tool, like any session', async () => {
    const names = (await client.listTools()).tools.map((t) => t.name).sort()
    expect(names).toEqual(['ask', 'board_read', 'demo_plan', 'demo_step', 'demo_summary', 'device', 'figma_current', 'mission_read', 'mission_ticket', 'mission_write', 'notify', 'plan_check', 'plan_section', 'plan_write', 'preview', 'project_list', 'project_sketch', 'release_finish', 'release_progress', 'release_read', 'release_start', 'screen_open', 'secret_list', 'secret_request', 'secret_set', 'setup_open', 'ticket_answer', 'ticket_create', 'ticket_pr', 'ticket_read', 'ticket_start', 'ticket_state', 'ticket_write'])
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
    expect(r.text).toContain("TEST_PASSWORD is in the project's store")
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
    expect(a.text).toMatch(/Ticket \w+-1 created/)
    // The link that opens the ticket in Jarvis, from the terminal.
    expect(a.text).toMatch(/\[\w+-1 · Pod install fails\]\(jarvis:\/\/ticket\/[a-z0-9]{9}\)/)
    const b = await callTool('ticket_create', { body: '# Add a filter', type: 'feature', start: true })
    expect(b.text).toMatch(/Ticket \w+-2 created/)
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
      expect.stringMatching(/^\w+-2 · feature · to do — Add a filter$/),
      expect.stringMatching(/^\w+-1 · bug · to do — Pod install fails$/),
    ])
    const one = await callTool('board_read', { ticket: '1' })
    expect(one.text).toContain('The symptom.')
    expect((await callTool('board_read', { ticket: 'BAS-99' })).isError).toBe(true)
  })
})

describe('acting on its environment, from a discussion', () => {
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

  it('puts a ticket, the board or a page on screen, and notifies', async () => {
    expect((await callTool('screen_open', { what: 'ticket', ticket: '2' })).isError).toBe(false)
    expect((await callTool('screen_open', { what: 'url', url: 'file:///etc/passwd' })).isError).toBe(true)
    expect((await callTool('screen_open', { what: 'url', url: 'http://localhost:3000' })).isError).toBe(false)
    expect((await callTool('preview', { url: 'http://localhost:4000' })).isError).toBe(false)
    expect((await callTool('screen_open', { what: 'board' })).isError).toBe(false)
    const notes = (db.prepare("select note from verdict where step = 'open-screen' order by id").all() as { note: string }[]).map((r) => JSON.parse(r.note))
    expect(notes.map((n) => n.what)).toEqual(['ticket', 'url', 'url', 'board'])
    expect(notes[1]).toMatchObject({ url: 'http://localhost:3000', session: 's1', project: '/p/basta' })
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

describe('tickets that wait on others (Theo, 2026-10-19: « livré dans l’ordre »)', () => {
  it('refuses a blocker that is not on the board', async () => {
    expect((await callTool('ticket_create', { body: '# SDK', type: 'feature', blocked_by: ['BAS-99'] })).isError).toBe(true)
  })

  it('keeps the blockers, shows them on the board, and starts the ticket only once their PR is merged', async () => {
    const backend = await callTool('ticket_create', { body: '# Consent in the backend', type: 'feature' })
    const n = /\w+-(\d+) created/.exec(backend.text)![1]
    const sdk = await callTool('ticket_create', { body: '# Consent in the SDK', type: 'feature', blocked_by: [`BAS-${n}`], start: true })
    expect(sdk.isError).toBe(false)
    expect(sdk.text).toContain(`waits on BAS-${n}`)
    const m = /\w+-(\d+) created/.exec(sdk.text)![1]
    // Asked to start at creation: not while it waits.
    const sdkId = (db.prepare('select id from ticket where number = ?').get(Number(m)) as { id: string }).id
    expect(db.prepare("select * from verdict where step = 'start' and ticket = ?").all(sdkId)).toHaveLength(0)
    expect((await callTool('board_read')).text).toMatch(new RegExp(`BAS-${m} · feature · to do · waits on BAS-${n} — Consent in the SDK`))
    const refused = await callTool('ticket_start', { ticket: m })
    expect(refused.isError).toBe(true)
    expect(refused.text).toContain(`BAS-${n}`)
    const apiId = (db.prepare('select id from ticket where number = ?').get(Number(n)) as { id: string }).id
    db.prepare(
      "insert into pull_request (ticket, repo, number, url, state, own, opened_at) values (?, 'o/basta', 1, 'https://github.com/o/basta/pull/1', 'MERGED', 1, '')",
    ).run(apiId)
    expect((await callTool('ticket_start', { ticket: m })).isError).toBe(false)
    expect((await callTool('board_read')).text).not.toContain('waits on')
  })

  it('sets what an existing ticket waits on, alone, without rewriting it; an empty list frees it', async () => {
    const a = /\w+-(\d+) created/.exec((await callTool('ticket_create', { body: '# Events API', type: 'feature' })).text)![1]
    const b = /\w+-(\d+) created/.exec((await callTool('ticket_create', { body: '# Events catalogue\n\nThe need.', type: 'feature' })).text)![1]
    expect((await callTool('ticket_write', { ticket: b, blocked_by: ['BAS-99'] })).isError).toBe(true)
    expect((await callTool('ticket_write', { ticket: b, blocked_by: [`BAS-${a}`] })).isError).toBe(false)
    expect((await callTool('board_read')).text).toContain(`waits on BAS-${a} — Events catalogue`)
    expect((db.prepare('select body from ticket where number = ?').get(Number(b)) as { body: string }).body).toContain('The need.')
    expect((await callTool('ticket_write', { ticket: b, blocked_by: [] })).isError).toBe(false)
    expect((await callTool('board_read')).text).not.toContain('Events catalogue · ')
    expect((await callTool('board_read')).text).not.toContain(`waits on BAS-${a}`)
  })
})

describe("ticket_answer, a ticket's question answered from the discussion", () => {
  // The ticket's folder sits beside the discussion's, as in Jarvis's tickets/ folder.
  const id = `ask${Date.now().toString(36)}`
  const dir = join(dirname(folder), id)

  beforeAll(() => {
    db.prepare("insert into ticket (id, project, slug, number, title, body, type, created_at, updated_at) values (?, '/p/basta', 'billing', 77, 'Billing', '# Billing', 'feature', '', '')").run(id)
    mkdirSync(dir, { recursive: true })
    const questions = [{ header: 'Le découpage', question: 'On construit comme ça ?', options: [{ label: 'Oui', recommended: true }, { label: 'Je veux changer' }] }]
    writeFileSync(join(dir, 'ask-q1.json'), JSON.stringify({ session_id: 's9', tool_name: 'ask', tool_input: { questions } }))
  })

  it('board_read shows the question its session waits on', async () => {
    expect((await callTool('board_read')).text).toContain('BAS-77 · feature · to do · a question waits for the person — Billing')
    const r = await callTool('board_read', { ticket: 'BAS-77' })
    expect(r.text).toContain("# Its session waits for the person's answer")
    expect(r.text).toContain('1. Le découpage — On construit comme ça ?\n   - Oui (recommended)\n   - Je veux changer')
  })

  it('refuses a round answered by halves', async () => {
    expect((await callTool('ticket_answer', { ticket: '77', answers: [] })).isError).toBe(true)
    expect(existsSync(join(dir, 'ask-q1.reply'))).toBe(false)
  })

  it('answers it the way the screen does, saying the discussion relayed it', async () => {
    const r = await callTool('ticket_answer', { ticket: 'BAS-77', answers: ['Oui'] })
    expect(r.isError).toBe(false)
    const reply = JSON.parse(readFileSync(join(dir, 'ask-q1.reply'), 'utf8'))
    expect(reply.hookSpecificOutput.permissionDecisionReason).toBe(
      "Réponse de l'utilisateur, transmise par sa discussion : Le découpage — On construit comme ça ?\nRéponse : Oui",
    )
    expect((await callTool('board_read')).text).not.toContain('a question waits')
    expect((await callTool('ticket_answer', { ticket: '77', answers: ['Oui'] })).isError).toBe(true)
  })
})

describe('release_start, the board\'s « Mettre en prod » from a discussion', () => {
  it('refuses a ticket with no PR opened in the project, and one not on the board', async () => {
    const id = `rel${Date.now().toString(36)}`
    db.prepare("insert into ticket (id, project, slug, number, title, body, type, created_at, updated_at) values (?, '/p/basta', 'rel', 78, 'Infra seule', '# x', 'feature', '', '')").run(id)
    db.prepare("insert into pull_request (ticket, repo, number, url, state, own, opened_at) values (?, 'o/infra', 3, 'https://github.com/o/infra/pull/3', 'MERGED', 0, '')").run(id)
    const r = await callTool('release_start', { tickets: ['BAS-78'] })
    expect(r.isError).toBe(true)
    expect(r.text).toContain('BAS-78 has no PR opened in the project')
    expect((await callTool('release_start', { tickets: ['BAS-999'] })).text).toContain('no ticket BAS-999')
  })
})
