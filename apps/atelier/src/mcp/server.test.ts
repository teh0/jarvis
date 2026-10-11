import { DatabaseSync } from 'node:sqlite'
import { mkdtempSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { migrate } from '../main/db.js'

/**
 * Le serveur MCP tel qu'une session de démo le voit : lancé comme Claude Code
 * le lance, sur une base de test, et appelé outil par outil.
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
        '--ticket', 't1', '--phase', 'demo', '--db', dbPath, '--dossier', folder, '--session', 's1',
      ],
      stderr: 'ignore',
    }),
  )
}, 20_000)

afterAll(async () => {
  await client.close()
})

describe('le serveur MCP, pour une session de démo', () => {
  it('ne montre que les outils de la démo', async () => {
    const names = (await client.listTools()).tools.map((t) => t.name).sort()
    expect(names).toEqual(
      [
        'apercu', 'appareil', 'demander', 'demo_etape', 'demo_plan',
        'fiche_projet_ecrire', 'fiche_projet_lire', 'fiche_projet_proposer', 'ticket_read', 'workflow_lire',
      ].sort(),
    )
    expect((await callTool('ticket_write', { body: '# x' })).isError).toBe(true)
  })

  it('sans fiche, dit de la construire', async () => {
    expect((await callTool('fiche_projet_lire')).text).toContain("n'a pas encore de fiche")
  })

  it('refuse une fiche jamais essayée, ou qui porte un secret', async () => {
    const f = { voir: 'ios-simulator', lancer: 'flutter run' }
    expect((await callTool('fiche_projet_ecrire', { ...f, essai: '' })).isError).toBe(true)
    const r = await callTool('fiche_projet_ecrire', { ...f, entrer: 'mot de passe : Basta2026!', essai: 'lancée' })
    expect(r).toMatchObject({ isError: true })
    expect(r.text).toContain('secret')
  })

  it('enregistre une fiche essayée, et la relit', async () => {
    const r = await callTool('fiche_projet_ecrire', {
      voir: 'ios-simulator',
      lancer: 'flutter run -d "iPhone 16"',
      entrer: 'compte test@basta.fr, mot de passe dans .env.local (TEST_PASSWORD)',
      garde_fous: 'Aucun paiement réel.',
      essai: "lancée, connectée, capture de l'accueil",
    })
    expect(r.isError).toBe(false)
    expect(db.prepare("select view, tried_at is not null as essayee from project_sheet where project = '/projets/basta'").get()).toEqual({
      view: 'ios-simulator',
      essayee: 1,
    })
    const sheetText = (await callTool('fiche_projet_lire')).text
    expect(sheetText).toContain('Lancer : flutter run')
    expect(sheetText).toContain('Garde-fous : Aucun paiement réel.')
    expect(sheetText).toContain('Livraison : (non dit)')
  })

  it('ne réécrit pas une fiche qui existe : elle se modifie par proposition', async () => {
    const r = await callTool('fiche_projet_ecrire', { voir: 'ios-simulator', lancer: 'flutter run', essai: 'lancée' })
    expect(r.isError).toBe(true)
    expect(r.text).toContain('fiche_projet_proposer')
  })

  /** Répond à la carte que l'outil a posée, comme l'interface le fait. */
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

  it('propose une modification en carte : acceptée, elle s’écrit et entre dans l’historique', async () => {
    const pendingCall = callTool('fiche_projet_proposer', {
      champ: 'launch', valeur: 'flutter run --flavor prod', pourquoi: "l'ancienne commande échoue", preuve: 'lancée, capture',
    })
    await answerCard('Accepter')
    const r = await pendingCall
    expect(r.text).toContain('acceptée')
    expect((await callTool('fiche_projet_lire')).text).toContain('Lancer : flutter run --flavor prod')
    expect(sheetHistory().at(-1)).toEqual({ field: 'launch', value_before: 'flutter run -d "iPhone 16"', value_after: 'flutter run --flavor prod', source: 'demo' })
  })

  it('refusée, rien ne change ; modifiée, c’est le texte de l’utilisateur qui s’écrit', async () => {
    const n = sheetHistory().length
    let pendingCall = callTool('fiche_projet_proposer', { champ: 'guardrails', valeur: 'rien', pourquoi: 'x' })
    await answerCard('Refuser')
    expect((await pendingCall).text).toContain('refusée')
    expect(sheetHistory().length).toBe(n)
    pendingCall = callTool('fiche_projet_proposer', { champ: 'release_process', valeur: 'tag app-v', pourquoi: 'lu dans codemagic.yaml' })
    await answerCard('Tag app-v<version>, puis Codemagic')
    expect((await pendingCall).text).toContain('modifiée')
    expect((await callTool('fiche_projet_lire')).text).toContain('Livraison : Tag app-v<version>, puis Codemagic')
  })

  it('refuse un champ inconnu ou un secret, sans poser de carte', async () => {
    expect((await callTool('fiche_projet_proposer', { champ: 'essai', valeur: 'x', pourquoi: 'x' })).isError).toBe(true)
    const r = await callTool('fiche_projet_proposer', { champ: 'sign_in', valeur: 'token: abcd1234efgh', pourquoi: 'x' })
    expect(r.isError).toBe(true)
  })

  it('le plan : 3 à 6 étapes, chacune une action et un attendu', async () => {
    expect((await callTool('demo_plan', { etapes: [{ action: 'a', attendu: 'b' }] })).isError).toBe(true)
    const etapes = [1, 2, 3].map((n) => ({ action: `geste ${n}`, attendu: `écran ${n}` }))
    expect((await callTool('demo_plan', { etapes })).isError).toBe(false)
    expect(db.prepare('select count(*) as n from demo_step').get()).toEqual({ n: 3 })
  })

  it('une étape rapportée garde sa capture en base', async () => {
    const r = await callTool('demo_etape', { n: 1, statut: 'ok', capture: 'etape-1.png', note: 'la liste est juste' })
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

  it('refuse une capture qui n’est pas un PNG, et un échec sans note', async () => {
    expect((await callTool('demo_etape', { n: 2, statut: 'ok', capture: join(folder, 'pas-une-image.png'), note: 'x' })).isError).toBe(true)
    expect((await callTool('demo_etape', { n: 2, statut: 'failed', note: '' })).isError).toBe(true)
  })

  it('le plan ne se réécrit plus une fois une étape rapportée', async () => {
    const etapes = [1, 2, 3].map((n) => ({ action: `autre ${n}`, attendu: `x ${n}` }))
    expect((await callTool('demo_plan', { etapes })).isError).toBe(true)
  })

  it('la dernière étape rapportée dit de s’arrêter', async () => {
    await callTool('demo_etape', { n: 2, statut: 'failed', note: 'une ligne à 0' })
    expect((await callTool('demo_etape', { n: 3, statut: 'ok', note: 'ok' })).text).toContain('Arrête-toi')
  })

  it('lit ce que le workflow a écrit, dernière version de chaque document', async () => {
    const ins = db.prepare(
      "insert into document (ticket, path, type, content, hash, written_at) values ('t1', ?, ?, ?, '', ?)",
    )
    ins.run('docs/plan.md', 'plan', 'plan v1', '2026-10-10T10:00:00Z')
    ins.run('docs/plan.md', 'plan', 'plan v2', '2026-10-10T11:00:00Z')
    ins.run('progress.md', 'journal', 'Ruling: on filtre les 0', '2026-10-10T11:00:00Z')
    const t = (await callTool('workflow_lire')).text
    expect(t).toContain('plan v2')
    expect(t).not.toContain('plan v1')
    expect(t).toContain('Ruling: on filtre les 0')
  })

  it('donne la maquette Figma à suivre : l’écran du ticket, puis les fichiers du projet', async () => {
    expect((await callTool('ticket_read')).text).not.toContain('FIGMA')
    db.prepare("update ticket set figma = ? where id = 't1'").run('https://www.figma.com/design/AbC/Basta?node-id=1-2')
    db.prepare(
      "insert into figma_file (project, name, link, added_at) values ('/projets/basta', 'Basta', 'https://www.figma.com/design/AbC/Basta', '')",
    ).run()
    const t = (await callTool('ticket_read')).text
    expect(t).toContain("L'écran de ce ticket : https://www.figma.com/design/AbC/Basta?node-id=1-2")
    expect(t).toContain('- Basta : https://www.figma.com/design/AbC/Basta')
    expect((await callTool('workflow_lire')).text).toContain('LA MAQUETTE FIGMA')
  })
})

describe('le serveur MCP, pour une mise au propre', () => {
  const cleanupClient = new Client({ name: 'test-brut', version: '1' })

  beforeAll(async () => {
    await cleanupClient.connect(
      new StdioClientTransport({
        command: process.execPath,
        args: [
          join(import.meta.dirname, 'server.mjs'),
          '--ticket', 't1', '--phase', 'brut', '--db', dbPath, '--dossier', folder, '--session', 's2',
        ],
        stderr: 'ignore',
      }),
    )
  }, 20_000)

  afterAll(async () => {
    await cleanupClient.close()
  })

  it('accepte « Quand c’est réglé », ce que le client a dit vouloir voir', async () => {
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
