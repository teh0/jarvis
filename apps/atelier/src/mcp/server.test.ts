import { DatabaseSync } from 'node:sqlite'
import { mkdtempSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { migrate } from '../main/db.js'

/**
 * The MCP server as a demo session sees it: launched the way Claude Code
 * launches it, on a test database, and called tool by tool.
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
        '--ticket', 't1', '--phase', 'demo', '--db', dbPath, '--folder', folder, '--session', 's1',
      ],
      stderr: 'ignore',
    }),
  )
}, 20_000)

afterAll(async () => {
  await client.close()
})

describe('the MCP server, for a demo session', () => {
  it('shows only the demo tools', async () => {
    const names = (await client.listTools()).tools.map((t) => t.name).sort()
    expect(names).toEqual(
      [
        'preview', 'device', 'ask', 'demo_step', 'demo_plan', 'demo_summary', 'figma_current',
        'project_sheet_write', 'project_sheet_read', 'project_sheet_propose', 'ticket_read', 'workflow_read',
        'secret_request', 'secret_list',
      ].sort(),
    )
    expect((await callTool('ticket_write', { body: '# x' })).isError).toBe(true)
  })

  it('without a sheet, says to build one', async () => {
    expect((await callTool('project_sheet_read')).text).toContain("n'a pas encore de fiche")
  })

  it('refuses a sheet never tried, or one carrying a secret', async () => {
    const f = { view: 'ios-simulator', launch: 'flutter run' }
    expect((await callTool('project_sheet_write', { ...f, trial: '' })).isError).toBe(true)
    const r = await callTool('project_sheet_write', { ...f, sign_in: 'mot de passe : Basta2026!', trial: 'lancée' })
    expect(r).toMatchObject({ isError: true })
    expect(r.text).toContain('secret')
  })

  it('still takes an old call with « view » as a list', async () => {
    const list = await callTool('project_sheet_write', { view: ['ios-simulator', 'browser'], launch: 'x', trial: '' })
    expect(list.text).toContain('trial')
  })

  it('saves a tried sheet, and reads it back', async () => {
    const r = await callTool('project_sheet_write', {
      view: 'ios-simulator',
      launch: 'flutter run -d "iPhone 16"',
      url: 'http://localhost:5173',
      sign_in: 'compte test@basta.fr, mot de passe dans .env.local (TEST_PASSWORD)',
      guardrails: 'Aucun paiement réel.',
      trial: "lancée, connectée, capture de l'accueil",
    })
    expect(r.isError).toBe(false)
    // An old call — « view » as a value, an « url » — still works: a sentence, and the address in « Lancer ».
    expect(
      db.prepare("select view, launch, tried_at is not null as tried from project_sheet where project = '/projets/basta'").get(),
    ).toEqual({
      view: 'Simulateur iOS',
      launch: 'flutter run -d "iPhone 16"\n\nAdresse : http://localhost:5173',
      tried: 1,
    })
    const sheetText = (await callTool('project_sheet_read')).text
    expect(sheetText).toContain('Voir : Simulateur iOS')
    expect(sheetText).toContain('Lancer : flutter run')
    expect(sheetText).toContain('Garde-fous : Aucun paiement réel.')
    expect(sheetText).toContain('Livraison : (non dit)')
  })

  it('reads a single part when asked', async () => {
    expect((await callTool('project_sheet_read', { part: 'guardrails' })).text).toBe('Garde-fous : Aucun paiement réel.')
    expect((await callTool('project_sheet_read', { part: 'release_process' })).text).toBe('Livraison : (non dit)')
    expect((await callTool('project_sheet_read', { part: 'url' })).isError).toBe(true)
  })

  it('does not rewrite an existing sheet: it changes through proposals', async () => {
    const r = await callTool('project_sheet_write', { view: 'ios-simulator', launch: 'flutter run', trial: 'lancée' })
    expect(r.isError).toBe(true)
    expect(r.text).toContain('project_sheet_propose')
  })

  /** Answers the card the tool posted, the way the interface does. */
  const answerCard = async (answer: string): Promise<void> => {
    for (let i = 0; i < 40; i += 1) {
      const ask = readdirSync(folder).find((n) => n.startsWith('ask-') && n.endsWith('.json'))
      if (ask) {
        const text = `Réponse de l'utilisateur, recueillie par l'atelier dans son interface : Fiche projet — Modifier ?\nRéponse : ${answer}`
        writeFileSync(
          join(folder, ask.replace(/\.json$/, '.reply')),
          JSON.stringify({ hookSpecificOutput: { permissionDecisionReason: text } }),
        )
        return
      }
      await new Promise((f) => setTimeout(f, 100))
    }
    throw new Error('aucune carte posée')
  }
  const sheetHistory = (): { field: string; value_before: string; value_after: string; source: string }[] =>
    db.prepare("select field, value_before, value_after, source from sheet_history where project = '/projets/basta' order by id").all() as never

  it('proposes a change as a card: accepted, it is written and enters the history', async () => {
    const pendingCall = callTool('project_sheet_propose', {
      field: 'launch', value: 'flutter run --flavor prod', reason: "l'ancienne commande échoue", evidence: 'lancée, capture',
    })
    await answerCard('Accepter')
    const r = await pendingCall
    expect(r.text).toContain('acceptée')
    expect((await callTool('project_sheet_read')).text).toContain('Lancer : flutter run --flavor prod')
    expect(sheetHistory().at(-1)).toEqual({
      field: 'launch',
      value_before: 'flutter run -d "iPhone 16"\n\nAdresse : http://localhost:5173',
      value_after: 'flutter run --flavor prod',
      source: 'demo',
    })
  })

  it('refused, nothing changes; edited, the user’s text is written', async () => {
    const n = sheetHistory().length
    let pendingCall = callTool('project_sheet_propose', { field: 'guardrails', value: 'rien', reason: 'x' })
    await answerCard('Refuser')
    expect((await pendingCall).text).toContain('refusée')
    expect(sheetHistory().length).toBe(n)
    pendingCall = callTool('project_sheet_propose', { field: 'release_process', value: 'tag app-v', reason: 'lu dans codemagic.yaml' })
    await answerCard('Tag app-v<version>, puis Codemagic')
    expect((await pendingCall).text).toContain('modifiée')
    expect((await callTool('project_sheet_read')).text).toContain('Livraison : Tag app-v<version>, puis Codemagic')
  })

  it('proposes « Voir » as text: the app and its back-office', async () => {
    const value = "L'app sur le simulateur iOS, le back-office dans le navigateur."
    const pendingCall = callTool('project_sheet_propose', { field: 'view', value, reason: 'le back-office se voit dans le navigateur' })
    await answerCard('Accepter')
    expect((await pendingCall).text).toContain('acceptée')
    expect(db.prepare("select view from project_sheet where project = '/projets/basta'").get()).toEqual({ view: value })
    expect(sheetHistory().at(-1)).toEqual({ field: 'view', value_before: 'Simulateur iOS', value_after: value, source: 'demo' })
    expect((await callTool('project_sheet_read', { part: 'view' })).text).toBe(`Voir : ${value}`)
  })

  it('refuses an unknown part, the old « url », or a secret, without posting a card', async () => {
    expect((await callTool('project_sheet_propose', { field: 'essai', value: 'x', reason: 'x' })).isError).toBe(true)
    expect((await callTool('project_sheet_propose', { field: 'url', value: 'http://x', reason: 'x' })).isError).toBe(true)
    const r = await callTool('project_sheet_propose', { field: 'sign_in', value: 'token: abcd1234efgh', reason: 'x' })
    expect(r.isError).toBe(true)
  })

  it('the plan: 3 to 6 steps, each an action and an expected result', async () => {
    expect((await callTool('demo_plan', { steps: [{ action: 'a', expected: 'b' }] })).isError).toBe(true)
    const steps = [1, 2, 3].map((n) => ({ action: `geste ${n}`, expected: `écran ${n}` }))
    expect((await callTool('demo_plan', { steps: steps })).isError).toBe(false)
    expect(db.prepare('select count(*) as n from demo_step').get()).toEqual({ n: 3 })
  })

  it('a reported step keeps its screenshot in the database', async () => {
    const r = await callTool('demo_step', { n: 1, status: 'ok', screenshot: 'etape-1.png', note: 'la liste est juste' })
    expect(r.text).toContain('capture gardée')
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
    const steps = [1, 2, 3].map((n) => ({ action: `autre ${n}`, expected: `x ${n}` }))
    expect((await callTool('demo_plan', { steps: steps })).isError).toBe(true)
  })

  it('the last reported step says to stop', async () => {
    await callTool('demo_step', { n: 2, status: 'failed', note: 'une ligne à 0' })
    expect((await callTool('demo_step', { n: 3, status: 'ok', note: 'ok' })).text).toContain('demo_summary')
  })

  it('a demo that did not pass ends with its summary: why, and what the person has to do', async () => {
    expect((await callTool('demo_summary', { why: ' ', todo: [] })).isError).toBe(true)
    const r = await callTool('demo_summary', { why: 'La liste garde une ligne à 0.', todo: ['Rien : le code repart corriger.', ' '] })
    expect(r.text).toContain('Arrête-toi')
    expect(db.prepare('select summary, todo from demo order by id desc limit 1').get()).toEqual({
      summary: 'La liste garde une ligne à 0.',
      todo: '["Rien : le code repart corriger."]',
    })
  })

  it('reads what the workflow wrote, latest version of each document', async () => {
    const ins = db.prepare(
      "insert into document (ticket, path, type, content, hash, written_at) values ('t1', ?, ?, ?, '', ?)",
    )
    ins.run('docs/plan.md', 'plan', 'plan v1', '2026-10-10T10:00:00Z')
    ins.run('docs/plan.md', 'plan', 'plan v2', '2026-10-10T11:00:00Z')
    ins.run('progress.md', 'journal', 'Ruling: on filtre les 0', '2026-10-10T11:00:00Z')
    const t = (await callTool('workflow_read')).text
    expect(t).toContain('plan v2')
    expect(t).not.toContain('plan v1')
    expect(t).toContain('Ruling: on filtre les 0')
  })

  it('gives the Figma design to follow: the ticket’s screen, then the project’s files', async () => {
    expect((await callTool('ticket_read')).text).not.toContain('FIGMA')
    db.prepare("update ticket set figma = ? where id = 't1'").run('https://www.figma.com/design/AbC/Basta?node-id=1-2')
    db.prepare(
      "insert into figma_file (project, name, link, added_at) values ('/projets/basta', 'Basta', 'https://www.figma.com/design/AbC/Basta', '')",
    ).run()
    const t = (await callTool('ticket_read')).text
    expect(t).toContain("L'écran de ce ticket : https://www.figma.com/design/AbC/Basta?node-id=1-2")
    expect(t).toContain('- Basta : https://www.figma.com/design/AbC/Basta')
    expect((await callTool('workflow_read')).text).toContain('LA MAQUETTE FIGMA')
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
    expect((await callTool('figma_current')).text).toContain("n'a pas ouvert")
    db.prepare(
      "insert into figma_view (ticket, link, file_key, node_id, account, updated_at) values ('t1', 'https://www.figma.com/design/AbC/Basta?node-id=5-620', 'AbC', '5:620', 1, '')",
    ).run()
    const t = (await callTool('figma_current')).text
    expect(t).toContain('fileKey : AbC')
    expect(t).toContain('nodeId : 5:620')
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
          '--ticket', 't1', '--phase', 'brut', '--db', dbPath, '--folder', folder, '--session', 's2',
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
    expect(r.content[0]?.text).not.toContain('inconnue')
    expect(r.isError).not.toBe(true)
  })
})
