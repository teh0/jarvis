import { DatabaseSync } from 'node:sqlite'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { migrate } from '../main/db.js'

/** Le serveur MCP tel qu'une session de livraison le voit. */
const folder = mkdtempSync(join(tmpdir(), 'mcp-livraison-'))
const dbPath = join(folder, 'atelier.db')
const client = new Client({ name: 'test', version: '1' })
let db: DatabaseSync

const callTool = async (name: string, args: Record<string, unknown> = {}): Promise<{ text: string; isError: boolean }> => {
  const r = (await client.callTool({ name, arguments: args })) as { content: { text: string }[]; isError?: boolean }
  return { text: r.content[0]?.text ?? '', isError: r.isError === true }
}

beforeAll(async () => {
  db = new DatabaseSync(dbPath)
  migrate(db)
  const ticket = db.prepare(
    `insert into ticket (id, project, slug, type, title, phase, created_at, updated_at, body, pr, pr_url, pr_state, pr_ci, number)
     values (?, '/projets/basta', 'b/basta', ?, ?, 'ready', '', '', '', ?, ?, ?, ?, ?)`,
  )
  ticket.run('t1', 'bug', 'Le minuteur ne repart plus', 215, 'https://github.com/o/basta/pull/215', 'OPEN', 'verte', 44)
  ticket.run('t2', 'bug', 'Texte de la page Abonnement', 207, 'https://github.com/o/basta/pull/207', 'MERGED', '', 39)
  db.prepare("insert into project (path, slug, name, added_at) values ('/projets/basta', 'o/basta', 'basta', '')").run()
  db.prepare("insert into releases (id, project, state, created_at) values (1, '/projets/basta', 'running', '2026-10-11T00:00:00Z')").run()
  db.prepare("insert into release_tickets (release_id, ticket) values (1, 't1'), (1, 't2')").run()
  db.prepare(
    "insert into project_sheet (project, view, launch, guardrails, release_process, updated_at) values ('/projets/basta', 'ios-simulator', 'flutter run', 'Aucun paiement réel.', 'Tag app-v<version>, Codemagic.', '')",
  ).run()
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: [
        join(import.meta.dirname, 'server.mjs'),
        '--ticket', 'release-1', '--phase', 'release', '--db', dbPath, '--dossier', folder, '--session', 's1',
      ],
      stderr: 'ignore',
    }),
  )
}, 20_000)

afterAll(async () => {
  await client.close()
})

describe('le serveur MCP, pour une session de livraison', () => {
  it('ne montre que les outils de la livraison', async () => {
    const names = (await client.listTools()).tools.map((t) => t.name).sort()
    expect(names).toEqual(['demander', 'fiche_projet_lire', 'fiche_projet_proposer', 'livraison_finir', 'livraison_lire'])
  })

  it('lit la livraison : ses tickets, leurs PR, et la fiche du projet', async () => {
    const t = (await callTool('livraison_lire')).text
    expect(t).toContain('BAS-44')
    expect(t).toContain('Le minuteur ne repart plus')
    expect(t).toContain('https://github.com/o/basta/pull/215 (ouverte, CI verte)')
    expect(t).toContain('https://github.com/o/basta/pull/207 (déjà fusionnée dans main)')
    expect(t).toContain('Livraison : Tag app-v<version>, Codemagic.')
    expect(t).toContain('Garde-fous : Aucun paiement réel.')
  })

  it('lit la fiche du projet de la livraison', async () => {
    expect((await callTool('fiche_projet_lire')).text).toContain('Lancer : flutter run')
  })

  it('finit la livraison, une seule fois', async () => {
    expect((await callTool('livraison_finir', { etat: 'done', resume: 'Sur TestFlight.' })).isError).toBe(false)
    expect(db.prepare('select state, reason from releases where id = 1').get()).toEqual({ state: 'done', reason: 'Sur TestFlight.' })
    expect((await callTool('livraison_finir', { etat: 'failed', resume: 'x' })).isError).toBe(true)
  })
})
