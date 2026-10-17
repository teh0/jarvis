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

describe('plan_section: the plan written part by part, as each is settled', () => {
  it('adds parts in order, a task after the last task, and replaces one by its heading or number', async () => {
    await callTool('plan_write', { plan: '## Où ça se passe\n\nLe catalogue.' })
    expect((await callTool('plan_section', { section: '## Fini quand\n\n- 5 cartes' })).isError).toBe(false)
    await callTool('plan_section', { section: '## Tâches' })
    await callTool('plan_section', { section: '### Tâche 1 : la section\n\n- [ ] 5 cartes\n- [ ] Commité' })
    await callTool('plan_section', { section: '### Tâche 2 : le squelette\n\n- [ ] Commité' })
    await callTool('plan_section', { section: '## Hors périmètre\n\n- le BO' })
    // the place changes: replaced where it stands, its old text gone
    await callTool('plan_section', { section: '## Où ça se passe\n\nL’onglet Nos recettes.' })
    // a task rewritten by its number, even with another title
    await callTool('plan_section', { section: '### Tâche 1 : la section des recettes récentes\n\n- [x] 5 cartes\n- [ ] Commité' })
    const plan = row().plan
    expect(plan).not.toContain('Le catalogue.')
    expect(plan.indexOf('L’onglet Nos recettes.')).toBeLessThan(plan.indexOf('## Fini quand'))
    expect(plan.indexOf('### Tâche 1 : la section des recettes récentes')).toBeLessThan(plan.indexOf('### Tâche 2'))
    expect(plan.match(/### Tâche 1/g)).toHaveLength(1)
    expect(plan).toContain('- [x] 5 cartes')
    expect(plan.indexOf('### Tâche 2')).toBeLessThan(plan.indexOf('## Hors périmètre'))
  })

  it('keeps the tasks when the part they follow is rewritten (ANI-1, 2026-10-17: a replan rewrote the verdict and tasks 1 and 2 went with it)', async () => {
    await callTool('plan_write', { plan: '## Verdict\n\nIl manque une information.\n\n### Tâche 1 : le fichier\n\n- [x] Commité\n\n### Tâche 2 : les images\n\n- [x] Commité' })
    await callTool('plan_section', { section: '## Verdict\n\nPrêt.' })
    await callTool('plan_section', { section: '### Tâche 3 : la fourchette\n\n- [ ] Commité' })
    const plan = row().plan
    expect(plan).not.toContain('Il manque une information.')
    expect(plan).toContain('Prêt.')
    expect(plan.indexOf('### Tâche 1')).toBeLessThan(plan.indexOf('### Tâche 2'))
    expect(plan.indexOf('### Tâche 2')).toBeLessThan(plan.indexOf('### Tâche 3'))
  })

  it('ticks a box under the task itself, not under a part that names it (ANI-1, 2026-10-17)', async () => {
    await callTool('plan_write', { plan: '## Où ça se passe\n\n### Après la revue (tâche 3)\n\nLe code tel qu’il est.\n\n### Tâche 3 : la fourchette\n\n- [ ] `sheet.spec.ts` : le moineau passe\n- [ ] Commité' })
    const r = await callTool('plan_check', { task: '3', box: '`sheet.spec.ts`', note: '17 pass' })
    expect(r.isError).toBe(false)
    expect(row().plan).toContain('- [x] `sheet.spec.ts` : le moineau passe : 17 pass')
  })

  it('refuses a part without its heading', async () => {
    expect((await callTool('plan_section', { section: 'juste du texte' })).isError).toBe(true)
  })
})

