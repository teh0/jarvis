import { DatabaseSync } from 'node:sqlite'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { migrate } from '../main/db.js'

/**
 * The MCP server as a mission's brain sees it: a discussion turned into a mission, which writes its map and its
 * tickets, and whose steps (subagents of the same session) name the ticket they work on — « BAS-1 ».
 */
const folder = mkdtempSync(join(tmpdir(), 'mcp-mission-'))
const dbPath = join(folder, 'atelier.db')
const client = new Client({ name: 'test', version: '1' })
let db: DatabaseSync

const callTool = async (name: string, args: Record<string, unknown> = {}) => {
  const r = (await client.callTool({ name, arguments: args })) as { content: { text: string }[]; isError?: boolean }
  return { text: r.content[0]?.text ?? '', isError: r.isError === true }
}
const ticket = (position: number) =>
  db.prepare('select t.* from ticket t join mission m on m.id = t.mission where m.session = ? and t.position = ?').get('s1', position) as
    | { id: string; number: number; title: string; body: string; plan: string; status: string; step: string; detail: string }
    | undefined
const plan = (): string => ticket(1)?.plan ?? ''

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

describe('a mission and its tickets', () => {
  it('has no mission before mission_write, nor a ticket to write', async () => {
    expect((await callTool('mission_read')).isError).toBe(true)
    expect((await callTool('mission_ticket', { position: 1, title: 'Le coupon' })).isError).toBe(true)
  })

  it('writes the mission: its title, its brief, its decisions dated line by line', async () => {
    const r = await callTool('mission_write', { title: 'Les coupons', brief: 'Un coupon retire 10 % du panier.', decisions: '- Un seul coupon par panier' })
    expect(r.isError).toBe(false)
    const m = db.prepare("select * from mission where session = 's1'").get() as { title: string; brief: string; project: string; number: number; notes: string }
    expect(m).toMatchObject({ title: 'Les coupons', brief: 'Un coupon retire 10 % du panier.', project: '/p/basta', number: 1 })
    expect(JSON.parse(m.notes)).toEqual([{ kind: 'decision', text: 'Un seul coupon par panier', at: expect.any(String) }])
  })

  it('reads twice-escaped newlines as line breaks: the brief keeps its paragraphs', async () => {
    await callTool('mission_write', { brief: 'Un coupon retire 10 % du panier.\\n\\nUn seul à la fois.' })
    const m = db.prepare("select brief from mission where session = 's1'").get() as { brief: string }
    expect(m.brief).toBe('Un coupon retire 10 % du panier.\n\nUn seul à la fois.')
    await callTool('mission_write', { brief: 'Un coupon retire 10 % du panier.' })
  })

  it('keeps what to follow up and what waits on the person, each line dated like a decision', async () => {
    const r = await callTool('mission_write', { followups: '- Vérifier demain que le cache des foyers est à jour', pending: '- Les portions sur l’écran des recettes ? (ticket 2)' })
    expect(r.isError).toBe(false)
    const m = db.prepare("select followups, pending, notes from mission where session = 's1'").get() as { followups: string; pending: string; notes: string }
    expect(m.followups).toContain('cache des foyers')
    expect(m.pending).toContain('ticket 2')
    expect((JSON.parse(m.notes) as { kind: string }[]).map((e) => e.kind)).toEqual(['decision', 'followup', 'pending'])
    expect((await callTool('mission_read')).text).toContain('## To follow up\n- Vérifier demain')
    await callTool('mission_write', { followups: '', pending: '' })
    expect((await callTool('mission_write', { status: 'perdu' })).isError).toBe(true)
  })

  it('adds a ticket by its position, then changes only what is passed', async () => {
    expect((await callTool('mission_ticket', { position: 0, title: 'x' })).isError).toBe(true)
    expect((await callTool('mission_ticket', { position: 1 })).isError).toBe(true)
    expect((await callTool('mission_ticket', { position: 1, title: 'Le coupon', body: '# Le coupon\n\n## Le besoin\n\nUn coupon retire 10 %.' })).text).toContain('BAS-1')
    expect(ticket(1)).toMatchObject({ number: 1, title: 'Le coupon', status: 'upcoming', detail: 'rough' })
    await callTool('mission_ticket', { position: 1, status: 'running', step: 'plan', detail: 'precise' })
    expect(ticket(1)).toMatchObject({ title: 'Le coupon', status: 'running', step: 'plan', detail: 'precise' })
    expect((await callTool('mission_ticket', { position: 1, status: 'fini' })).isError).toBe(true)
    await callTool('mission_ticket', { position: 2, title: 'L’affichage' })
    expect(ticket(2)?.number).toBe(2)
  })
})

describe('a mission ticket named by its id', () => {
  it('refuses a ticket tool without `ticket`: the brain carries none of its own', async () => {
    const r = await callTool('plan_write', { plan: '## x' })
    expect(r.isError).toBe(true)
    expect(r.text).toContain('pass `ticket`')
    expect((await callTool('demo_plan', { steps: [] })).isError).toBe(true)
  })

  it('refuses a ticket of no mission of this session', async () => {
    db.prepare("insert into ticket (id, project, slug, type, title, phase, created_at, updated_at, number) values ('old', '/p/basta', 'old', 'feature', 'Ancien', 'ready', '', '', 9)").run()
    expect((await callTool('plan_write', { ticket: 'BAS-9', plan: '## x' })).isError).toBe(true)
    expect((await callTool('ticket_read', { ticket: 'BAS-9' })).isError).toBe(true)
  })

  it('writes the plan apart, and ticket_read gives it under the request', async () => {
    expect((await callTool('plan_write', { ticket: 'BAS-1', plan: '  ' })).isError).toBe(true)
    expect((await callTool('plan_write', { ticket: 'BAS-1', plan: '### Tâches\n\n#### Tâche 1 : le calcul\n\n- [ ] test rouge' })).isError).toBe(false)
    expect(plan()).toContain('Tâche 1')
    expect(ticket(1)?.body).not.toContain('Tâche 1')
    const read = (await callTool('ticket_read', { ticket: 'BAS-1' })).text
    expect(read).toContain('Ticket BAS-1, type: feature')
    expect(read.indexOf('Un coupon retire')).toBeLessThan(read.indexOf('# Plan'))
    expect(read).toContain('Tâche 1 : le calcul')
  })

  it('links a PR to the ticket it names', async () => {
    expect((await callTool('ticket_pr', { url: 'https://github.com/o/basta/pull/12', ticket: 'BAS-1' })).isError).toBe(false)
    expect(db.prepare('select url, state from pull_request where ticket = ?').all(ticket(1)!.id)).toEqual([{ url: 'https://github.com/o/basta/pull/12', state: 'OPEN' }])
    expect((await callTool('ticket_pr', { url: 'https://github.com/o/basta/pull/13' })).isError).toBe(true)
  })
})

describe('plan_check: one box ticked as its output is seen', () => {
  const tasks = [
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
    await callTool('plan_write', { ticket: 'BAS-1', plan: tasks })
    const r = await callTool('plan_check', { ticket: 'BAS-1', task: '2', box: 'Vert', note: '4 pass' })
    expect(r.isError).toBe(false)
    expect(r.text).toContain('3 box(es) left in task 2')
    expect(plan()).toContain('- [x] **Vert** : 4 pass')
    expect(plan()).toContain('- [ ] **Rouge** : `coupon.test.ts`')
    // accents and case don't matter
    expect((await callTool('plan_check', { ticket: 'BAS-1', task: 'Tâche 2', box: 'verif' })).isError).toBe(false)
    expect(plan()).toContain('- [x] **Vérif** : `npm test`')
  })

  it('refuses what is not in the plan, and never ticks twice', async () => {
    expect((await callTool('plan_check', { ticket: 'BAS-1', task: '9', box: 'Rouge' })).isError).toBe(true)
    expect((await callTool('plan_check', { ticket: 'BAS-1', task: '2', box: 'Relu' })).isError).toBe(true)
    expect((await callTool('plan_check', { ticket: 'BAS-1', task: '1', box: 'Rouge' })).text).toBe('Already ticked.')
  })
})

describe('the code step over, « Committed » follows the fact', () => {
  it('ticks it on every task built whole, and leaves a task with an open box as it is', async () => {
    const plan = ['### Task 1: Les quantités s’additionnent', '', '- [x] 2 × pancakes donne 400 g : 4/4', '- [ ] Committed', '', '### Task 2: Les kilos', '', '- [ ] 1000 g se lit « 1 kg »', '- [ ] Committed', '', '### Task 3: En prod', '', '- [ ] Committed'].join('\n')
    await callTool('plan_write', { ticket: 'BAS-1', plan })
    await callTool('mission_ticket', { position: 1, status: 'running', step: 'code' })
    await callTool('mission_ticket', { position: 1, step: 'review' })
    const after = ticket(1)?.plan ?? ''
    expect(after).toContain('- [x] Committed : the code step ended\n\n### Task 2')
    expect(after).toContain('- [ ] 1000 g se lit « 1 kg »\n- [ ] Committed\n\n### Task 3')
    expect(after.endsWith('- [ ] Committed')).toBe(true)
    // Set once, when the step leaves code: moving on from review changes nothing more.
    await callTool('mission_ticket', { position: 1, step: 'release' })
    expect(ticket(1)?.plan).toBe(after)
    // Back where the ticket stood for the tests that follow.
    await callTool('mission_ticket', { position: 1, step: 'plan' })
  })
})

describe('plan_section: the plan written part by part, as each is settled', () => {
  it('adds parts in order, a task after the last task, and replaces one by its heading or number', async () => {
    const section = (s: string) => callTool('plan_section', { ticket: 'BAS-1', section: s })
    await callTool('plan_write', { ticket: 'BAS-1', plan: '## Où ça se passe\n\nLe catalogue.' })
    expect((await section('## Fini quand\n\n- 5 cartes')).isError).toBe(false)
    await section('## Tâches')
    await section('### Tâche 1 : la section\n\n- [ ] 5 cartes\n- [ ] Commité')
    await section('### Tâche 2 : le squelette\n\n- [ ] Commité')
    await section('## Hors périmètre\n\n- le BO')
    await section('## Où ça se passe\n\nL’onglet Nos recettes.')
    await section('### Tâche 1 : la section des recettes récentes\n\n- [x] 5 cartes\n- [ ] Commité')
    const p = plan()
    expect(p).not.toContain('Le catalogue.')
    expect(p.indexOf('L’onglet Nos recettes.')).toBeLessThan(p.indexOf('## Fini quand'))
    expect(p.indexOf('### Tâche 1 : la section des recettes récentes')).toBeLessThan(p.indexOf('### Tâche 2'))
    expect(p.match(/### Tâche 1/g)).toHaveLength(1)
    expect(p).toContain('- [x] 5 cartes')
    expect(p.indexOf('### Tâche 2')).toBeLessThan(p.indexOf('## Hors périmètre'))
  })

  it('keeps the tasks when the part they follow is rewritten (ANI-1, 2026-10-17)', async () => {
    await callTool('plan_write', { ticket: 'BAS-1', plan: '## Verdict\n\nIl manque une information.\n\n### Tâche 1 : le fichier\n\n- [x] Commité\n\n### Tâche 2 : les images\n\n- [x] Commité' })
    await callTool('plan_section', { ticket: 'BAS-1', section: '## Verdict\n\nPrêt.' })
    await callTool('plan_section', { ticket: 'BAS-1', section: '### Tâche 3 : la fourchette\n\n- [ ] Commité' })
    const p = plan()
    expect(p).not.toContain('Il manque une information.')
    expect(p).toContain('Prêt.')
    expect(p.indexOf('### Tâche 1')).toBeLessThan(p.indexOf('### Tâche 2'))
    expect(p.indexOf('### Tâche 2')).toBeLessThan(p.indexOf('### Tâche 3'))
  })

  it('ticks a box under the task itself, not under a part that names it (ANI-1, 2026-10-17)', async () => {
    await callTool('plan_write', { ticket: 'BAS-1', plan: '## Où ça se passe\n\n### Après la revue (tâche 3)\n\nLe code tel qu’il est.\n\n### Tâche 3 : la fourchette\n\n- [ ] `sheet.spec.ts` : le moineau passe\n- [ ] Commité' })
    const r = await callTool('plan_check', { ticket: 'BAS-1', task: '3', box: '`sheet.spec.ts`', note: '17 pass' })
    expect(r.isError).toBe(false)
    expect(plan()).toContain('- [x] `sheet.spec.ts` : le moineau passe : 17 pass')
  })

  it('refuses a part without its heading', async () => {
    expect((await callTool('plan_section', { ticket: 'BAS-1', section: 'juste du texte' })).isError).toBe(true)
  })
})

describe('the demo of a mission ticket', () => {
  const steps = [
    { surface: 'iOS', title: 'Le coupon s’applique', action: 'Saisir BIENVENUE', expected: 'Le total baisse de 10 %' },
    { surface: 'iOS', title: 'Un second refusé', action: 'Saisir un autre code', expected: 'Un message le refuse' },
  ]
  const demo = () => db.prepare('select * from demo where ticket = ? order by id desc limit 1').get(ticket(1)!.id) as { id: number; state: string; attempt: number; summary: string }
  const stepsOf = (id: number) => db.prepare('select n, status, note from demo_step where demo = ? order by n').all(id)

  it('opens a running attempt as the scenario is written, which ticket_read then shows', async () => {
    expect((await callTool('demo_plan', { ticket: 'BAS-1', steps: [{ surface: 'iOS', title: 'x', action: 'a' }] })).isError).toBe(true)
    const r = await callTool('demo_plan', { ticket: 'BAS-1', steps })
    expect(r.isError).toBe(false)
    expect(demo()).toMatchObject({ state: 'running', attempt: 1 })
    expect(stepsOf(demo().id)).toEqual([{ n: 1, status: 'todo', note: '' }, { n: 2, status: 'todo', note: '' }])
    expect((await callTool('ticket_read', { ticket: 'BAS-1' })).text).toContain('# Demo scenario (attempt 1, running)')
  })

  it('reports a step by ticket id; a step reported after the attempt closed still lands', async () => {
    expect((await callTool('demo_step', { ticket: 'BAS-1', n: 3, status: 'ok', note: '' })).isError).toBe(true)
    expect((await callTool('demo_step', { ticket: 'BAS-1', n: 1, status: 'failed', note: '' })).isError).toBe(true)
    expect((await callTool('demo_step', { ticket: 'BAS-1', n: 1, status: 'ok', note: 'vu' })).text).toContain('Left: 2')
    // Whatever closed it (a turn's end, a restart), the agent that played the step can still write it down.
    db.prepare("update demo set state = 'blocked' where id = ?").run(demo().id)
    expect((await callTool('demo_step', { ticket: 'BAS-1', n: 2, status: 'failed', note: 'Accepté quand même' })).isError).toBe(false)
    expect(stepsOf(demo().id)).toEqual([{ n: 1, status: 'ok', note: 'vu' }, { n: 2, status: 'failed', note: 'Accepté quand même' }])
    expect(demo().state).toBe('failed')
  })

  it('keeps the summary of why it failed on the latest attempt', async () => {
    expect((await callTool('demo_summary', { ticket: 'BAS-1', why: ' ' })).isError).toBe(true)
    expect((await callTool('demo_summary', { ticket: 'BAS-1', why: 'Le second coupon passe.', todo: ['Refuser le cumul'] })).isError).toBe(false)
    expect(demo().summary).toBe('Le second coupon passe.')
  })
})

describe('a demo step’s screenshot', () => {
  const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4])
  const steps = [1, 2].map((n) => ({ title: `pas ${n}`, action: `geste ${n}`, expected: `écran ${n}`, surface: 'iOS' }))

  it('is kept in the database, from the session folder’s demo/', async () => {
    mkdirSync(join(folder, 'demo'), { recursive: true })
    writeFileSync(join(folder, 'demo', 'etape-1.png'), PNG)
    expect((await callTool('demo_plan', { ticket: 'BAS-2', steps })).isError).toBe(false)
    const r = await callTool('demo_step', { ticket: 'BAS-2', n: 1, status: 'ok', screenshot: 'etape-1.png', note: 'la liste est juste' })
    expect(r.text).toContain('screenshot kept')
    const e = db.prepare("select s.screenshot, s.screenshot_path from demo_step s join demo d on d.id = s.demo where d.ticket = ? and s.n = 1").get(ticket(2)!.id) as {
      screenshot: Uint8Array
      screenshot_path: string
    }
    expect(Buffer.from(e.screenshot).equals(PNG)).toBe(true)
    expect(e.screenshot_path).toBe(join(folder, 'demo', 'etape-1.png'))
  })

  it('refuses one that is not a PNG; the scenario can no longer be rewritten once a step is reported', async () => {
    writeFileSync(join(folder, 'pas-une-image.png'), 'bonjour')
    expect((await callTool('demo_step', { ticket: 'BAS-2', n: 2, status: 'ok', screenshot: join(folder, 'pas-une-image.png'), note: 'x' })).isError).toBe(true)
    expect((await callTool('demo_plan', { ticket: 'BAS-2', steps })).isError).toBe(true)
  })
})

describe('mission_read', () => {
  it('shows the brief, the tickets with their state, the plan and the PR', async () => {
    const r = await callTool('mission_read')
    expect(r.isError).toBe(false)
    expect(r.text).toContain('# Mission: Les coupons')
    expect(r.text).toContain('## Brief\nUn coupon retire 10 % du panier.')
    expect(r.text).toMatch(/## Decisions\n- Un seul coupon par panier _\(\d{4}-\d{2}-\d{2} \d{2}:\d{2} UTC\)_/)
    expect(r.text).toContain('### 1. BAS-1 — Le coupon (precise · running · step: plan)')
    expect(r.text).toMatch(/Plan: written, 1\/2 boxes ticked/)
    expect(r.text).toContain('- PR: https://github.com/o/basta/pull/12 (OPEN)')
    expect(r.text).toContain('### 2. BAS-2 — L’affichage')
  })

  it('shows what each step handed back, once its agent ended', async () => {
    const m = db.prepare("select id from mission where session = 's1'").get() as { id: string }
    db.prepare(
      "insert into run (id, mission, session, agent, step, ticket, parent, started_at, ended_at, outcome, summary) values ('r1', ?, 's1', 'planner', 'plan', ?, '', '1', '2', 'done', 'Plan prêt : 2 tâches.')",
    ).run(m.id, ticket(1)!.id)
    expect((await callTool('mission_read')).text).toContain('- plan: done — Plan prêt : 2 tâches.')
  })
})
