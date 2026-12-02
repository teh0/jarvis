import { DatabaseSync } from 'node:sqlite'
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { migrate } from '../main/db.js'
import { keptCardOf } from '../shared/keptAsk.js'
import { sealKeys, unseal } from '../shared/sealed.mjs'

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

  it('takes the step a setup is at in its workflow, and refuses one the workflow lacks', async () => {
    expect((await callTool('project_sketch', { flow: 'foundation', step: 'repo', passed: 'nothing but an idea' })).isError).toBe(false)
    expect((await callTool('project_sketch', { step: 'product/sources' })).isError).toBe(false)
    expect((await callTool('project_sketch', { step: 'product/mockup' })).isError).toBe(false)
    const skipped = await callTool('project_sketch', { step: 'product/bricks' })
    expect(skipped.isError).toBe(true)
    expect(skipped.text).toContain('product/product')
    expect((await callTool('project_sketch', { step: 'product/product' })).isError).toBe(false)
    expect((await callTool('project_sketch', { step: 'product/bricks' })).isError).toBe(false)
    const s = JSON.parse((db.prepare("select sketch from project where path = '/p/basta'").get() as { sketch: string }).sketch)
    expect([s.flow, s.step]).toEqual(['foundation', 'product/bricks'])
  })

  it("passes a step that doesn't apply whole, its gate included, and needs a reason to", async () => {
    expect((await callTool('project_sketch', { flow: 'foundation', step: 'repo', passed: '' })).isError).toBe(true)
    await callTool('project_sketch', { flow: 'foundation', step: 'repo', passed: 'nothing but an idea' })
    const s = JSON.parse((db.prepare("select sketch from project where path = '/p/basta'").get() as { sketch: string }).sketch)
    expect([s.step, s.passed]).toEqual(['repo/understood', ['repo/read', 'repo/understood']])
    expect((await callTool('project_sketch', { step: 'product/sources' })).isError).toBe(false)
  })

  it('keeps the items of a step done once per item, the one at work, and keeps them once the step is over', async () => {
    await callTool('project_sketch', { flow: 'foundation', step: 'repo', passed: 'nothing but an idea' })
    await callTool('project_sketch', { step: 'product/sources' })
    await callTool('project_sketch', { step: 'product/mockup' })
    await callTool('project_sketch', { step: 'product/product' })
    await callTool('project_sketch', { step: 'product/bricks' })
    await callTool('project_sketch', { step: 'product/brick', items: ['Onboarding', 'Paiement'] })
    await callTool('project_sketch', { item: 'Paiement' })
    const read = () => JSON.parse((db.prepare("select sketch from project where path = '/p/basta'").get() as { sketch: string }).sketch)
    expect(read().each).toEqual({ step: 'product/brick', items: ['Onboarding', 'Paiement'], at: 'Paiement' })
    await callTool('project_sketch', { step: 'product/validate' })
    expect(read().each).toEqual({ step: 'product/brick', items: ['Onboarding', 'Paiement'], at: 'Paiement' })
  })
})

describe('a discussion, its tools', () => {
  it('offers every Jarvis tool, like any session', async () => {
    const names = (await client.listTools()).tools.map((t) => t.name).sort()
    expect(names).toEqual(['ask', 'catalogue_analysis', 'catalogue_publish', 'catalogue_search', 'conversation_title', 'demo_plan', 'demo_step', 'demo_summary', 'device', 'gallery_keep', 'mcp_add', 'mcp_check', 'mcp_list', 'mcp_login', 'mcp_remove', 'mission_read', 'mission_ticket', 'mission_write', 'notify', 'phone_alert', 'phone_home', 'phone_open', 'phone_screen', 'phone_start', 'phone_stop', 'phone_swipe', 'phone_tap', 'phone_type', 'plan_check', 'plan_section', 'plan_write', 'preview', 'project_list', 'project_sketch', 'release_record', 'release_stages', 'screen_open', 'secret_list', 'secret_request', 'secret_set', 'setup_open', 'ticket_pr', 'ticket_read', 'todo_add', 'todo_list'])
  })

  it('hands an mcp_* call to Jarvis on a row, and gives back its answer as it is', async () => {
    const asking = callTool('mcp_add', { name: 'ovh', scope: 'global', server: { type: 'http', url: 'https://mcp.ovh.test/mcp' } })
    let row: { id: number; note: string } | undefined
    for (let i = 0; i < 20 && !row; i += 1) {
      await new Promise((r) => setTimeout(r, 100))
      row = db.prepare("select id, note from verdict where step = 'mcp' and handled = 0").get() as typeof row
    }
    expect(JSON.parse(row!.note)).toMatchObject({ op: 'mcp_add', args: { name: 'ovh', scope: 'global' }, project: '/p/basta', session: 's1' })
    db.prepare("update verdict set verdict = 'answered', handled = 1, note = ? where id = ?").run(JSON.stringify({ text: '{"status":"ok"}', isError: false }), row!.id)
    expect(await asking).toEqual({ text: '{"status":"ok"}', isError: false })
  })

  it('mcp_login asks Jarvis for a card, waits for the person, and gives back the sign-in result', async () => {
    const asking = callTool('mcp_login', { name: 'railway' })
    let row: { id: number; note: string } | undefined
    for (let i = 0; i < 20 && !row; i += 1) {
      await new Promise((r) => setTimeout(r, 100))
      row = db.prepare("select id, note from verdict where step = 'mcp-login' and handled = 0").get() as typeof row
    }
    expect(JSON.parse(row!.note)).toMatchObject({ name: 'railway', project: '/p/basta', session: 's1' })
    const result = { status: 'connected', tools: [{ name: 'list_projects', description: 'Lists projects.' }], message: '' }
    db.prepare("update verdict set verdict = 'answered', handled = 1, note = ? where id = ?").run(JSON.stringify(result), row!.id)
    const r = await asking
    expect(JSON.parse(r.text)).toEqual(result)
    expect(r.isError).toBe(false)
  })

  it("refuses a mission ticket's tool to a discussion that carries no mission", async () => {
    const r = await callTool('ticket_read', { ticket: 'BAS-1' })
    expect(r.isError).toBe(true)
    expect(r.text).toContain('carries no mission')
  })

  it('secret_list names the secrets with their scope, never a value, and says to source the file that is always current', async () => {
    expect((await callTool('secret_list')).text).toContain('No secret for this project')
    const add = db.prepare("insert into secret (scope, project, name, value, fingerprint, updated_at) values (?, ?, ?, ?, '', '')")
    add.run('project', '/p/basta', 'ADS_CLIENT_ID', Buffer.from('enc:fake-value'))
    add.run('global', '', 'GLOBAL_TOKEN', Buffer.from('enc:fake-value'))
    add.run('global', '', 'OFF_HERE', Buffer.from('enc:fake-value'))
    add.run('project', '/p/other', 'OTHER_PROJECT', Buffer.from('enc:fake-value'))
    db.prepare("insert into secret_off (project, name) values ('/p/basta', 'OFF_HERE')").run()
    const r = await callTool('secret_list')
    expect(r.text).toContain('- global (every project): $GLOBAL_TOKEN')
    expect(r.text).toContain('- project (this project only): $ADS_CLIENT_ID')
    expect(r.text).not.toContain('OFF_HERE')
    expect(r.text).not.toContain('OTHER_PROJECT')
    expect(r.text).not.toContain('fake-value')
    expect(r.text).toContain(`set -a; . '${join(folder, 'secrets.env')}'; set +a; <command>`)
    expect(r.text).toContain("Global first, then project: a name in both is the project's.")
    db.prepare("delete from secret where name in ('ADS_CLIENT_ID', 'GLOBAL_TOKEN', 'OFF_HERE', 'OTHER_PROJECT')").run()
    db.prepare('delete from secret_off').run()
  })

  it('secret_set seals the value with the key Jarvis published: never in clear in the base; `studio` still means global', async () => {
    db.prepare("delete from setting where key = 'secret.sealKey'").run()
    expect((await callTool('secret_set', { name: 'TEST_EMAIL', value: 'fake@test.dev', scope: 'project' })).isError).toBe(true)
    const { publicKey, privateKey } = sealKeys()
    db.prepare("insert into setting (key, value) values ('secret.sealKey', ?)").run(publicKey)
    for (const scope of ['global', 'studio', 'project']) expect((await callTool('secret_set', { name: 'TEST_EMAIL', value: 'fake@test.dev', scope })).isError).toBe(false)
    const rows = db.prepare('select scope, project, value from secret_pending order by id').all() as { scope: string; project: string; value: string }[]
    expect(rows.map((r) => r.scope)).toEqual(['global', 'global', 'project'])
    expect(rows.every((r) => r.project === '/p/basta' && !r.value.includes('fake@test.dev') && unseal(privateKey, r.value) === 'fake@test.dev')).toBe(true)
    db.prepare('delete from secret_pending').run()
  })

  it('secret_request waits for the person, and never returns the value', async () => {
    const asking = callTool('secret_request', { name: 'TEST_PASSWORD', why: 'log in for the demo' })
    // The screen answers: the value went to the store (stored by the main process).
    await new Promise((r) => setTimeout(r, 300))
    const row = db.prepare("select id from secret_request where name = 'TEST_PASSWORD'").get() as { id: number }
    db.prepare("update secret_request set answered_at = 'now', answer = 'stored' where id = ?").run(row.id)
    const r = await asking
    expect(r.isError).toBe(false)
    expect(r.text).toContain("TEST_PASSWORD is in Jarvis's vault, for this project")
    expect(r.text).toContain(`. '${join(folder, 'secrets.env')}'`)
    expect(r.text).not.toContain('next sessions')
    expect((await callTool('secret_request', { name: 'bad', why: 'x' })).isError).toBe(true)
  }, 15_000)

  it('waits again on a card left unanswered an hour, the same card, awaited once more', async () => {
    // The card went kept when the hour ran out (`keepCard`): its answer would come back as a message.
    const questions = [{ question: 'Des modes justes ?', options: [{ label: 'Oui' }] }]
    const card = join(folder, 'ask-old1.json')
    writeFileSync(card, JSON.stringify({ session_id: 's1', tool_name: 'ask', tool_input: { questions }, later: true, unanswered: true }))
    const asking = callTool('ask', { questions })
    await new Promise((r) => setTimeout(r, 300))
    expect(JSON.parse(readFileSync(card, 'utf8')).later).toBeUndefined()
    writeFileSync(join(folder, 'ask-old1.reply'), JSON.stringify({ hookSpecificOutput: { permissionDecisionReason: 'Oui' } }))
    expect((await asking).text).toBe('Oui')
    expect(existsSync(card)).toBe(false)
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
      expect(JSON.parse(r.note)).toMatchObject({ platform: 'ios', session: 's1', project: '/p/basta' })
      db.prepare("update verdict set verdict = 'answered', note = ?, handled = 1 where id = ?").run(JSON.stringify({ ok: true, url: 'http://127.0.0.1:3100', device: 'ABC-123' }), r.id)
    }, 100)
    const r = await callTool('device', { platform: 'ios' })
    clearInterval(jarvis)
    expect(r.isError).toBe(false)
    expect(r.text).toContain('ABC-123')
  })
})

describe('ask without waiting', () => {
  it('returns at once, its card id in its words: the answer comes back under it', async () => {
    const r = await callTool('ask', { wait: false, questions: [{ header: 'Go', question: 'On livre ?' }] })
    expect(r.isError).toBe(false)
    const qid = keptCardOf(r.text)
    expect(qid).toBeTruthy()
    const card = JSON.parse(readFileSync(join(folder, `ask-${qid}.json`), 'utf8'))
    expect(card).toMatchObject({ session_id: 's1', later: true })
  })
})
