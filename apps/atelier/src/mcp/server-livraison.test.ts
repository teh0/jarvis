import { DatabaseSync } from 'node:sqlite'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { migrate } from '../main/db.js'

/** Le serveur MCP tel qu'une session de livraison le voit. */
const dossier = mkdtempSync(join(tmpdir(), 'mcp-livraison-'))
const base = join(dossier, 'atelier.db')
const client = new Client({ name: 'test', version: '1' })
let db: DatabaseSync

const appeler = async (name: string, args: Record<string, unknown> = {}): Promise<{ texte: string; erreur: boolean }> => {
  const r = (await client.callTool({ name, arguments: args })) as { content: { text: string }[]; isError?: boolean }
  return { texte: r.content[0]?.text ?? '', erreur: r.isError === true }
}

beforeAll(async () => {
  db = new DatabaseSync(base)
  migrate(db)
  const ticket = db.prepare(
    `insert into ticket (id, project, slug, type, title, phase, created_at, updated_at, body, pr, pr_url, pr_etat, pr_ci, numero)
     values (?, '/projets/basta', 'b/basta', ?, ?, 'pret', '', '', '', ?, ?, ?, ?, ?)`,
  )
  ticket.run('t1', 'bug', 'Le minuteur ne repart plus', 215, 'https://github.com/o/basta/pull/215', 'OPEN', 'verte', 44)
  ticket.run('t2', 'bug', 'Texte de la page Abonnement', 207, 'https://github.com/o/basta/pull/207', 'MERGED', '', 39)
  db.prepare("insert into project (path, slug, name, added_at) values ('/projets/basta', 'o/basta', 'basta', '')").run()
  db.prepare("insert into livraison (id, projet, etat, cree_le) values (1, '/projets/basta', 'en_cours', '2026-10-11T00:00:00Z')").run()
  db.prepare("insert into livraison_ticket (livraison, ticket) values (1, 't1'), (1, 't2')").run()
  db.prepare(
    "insert into fiche_projet (projet, voir, lancer, garde_fous, livraison, maj_le) values ('/projets/basta', 'simulateur-ios', 'flutter run', 'Aucun paiement réel.', 'Tag app-v<version>, Codemagic.', '')",
  ).run()
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: [
        join(import.meta.dirname, 'server.mjs'),
        '--ticket', 'livraison-1', '--phase', 'livraison', '--db', base, '--dossier', dossier, '--session', 's1',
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
    const noms = (await client.listTools()).tools.map((t) => t.name).sort()
    expect(noms).toEqual(['demander', 'fiche_projet_lire', 'fiche_projet_proposer', 'livraison_finir', 'livraison_lire'])
  })

  it('lit la livraison : ses tickets, leurs PR, et la fiche du projet', async () => {
    const t = (await appeler('livraison_lire')).texte
    expect(t).toContain('BAS-44')
    expect(t).toContain('Le minuteur ne repart plus')
    expect(t).toContain('https://github.com/o/basta/pull/215 (ouverte, CI verte)')
    expect(t).toContain('https://github.com/o/basta/pull/207 (déjà fusionnée dans main)')
    expect(t).toContain('Livraison : Tag app-v<version>, Codemagic.')
    expect(t).toContain('Garde-fous : Aucun paiement réel.')
  })

  it('lit la fiche du projet de la livraison', async () => {
    expect((await appeler('fiche_projet_lire')).texte).toContain('Lancer : flutter run')
  })

  it('finit la livraison, une seule fois', async () => {
    expect((await appeler('livraison_finir', { etat: 'faite', resume: 'Sur TestFlight.' })).erreur).toBe(false)
    expect(db.prepare('select etat, raison from livraison where id = 1').get()).toEqual({ etat: 'faite', raison: 'Sur TestFlight.' })
    expect((await appeler('livraison_finir', { etat: 'echouee', resume: 'x' })).erreur).toBe(true)
  })
})
