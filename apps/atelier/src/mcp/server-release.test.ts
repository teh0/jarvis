import { DatabaseSync } from 'node:sqlite'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { migrate } from '../main/db.js'

/** The MCP server as a release session sees it. */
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
    "insert into project_sheet (project, view, launch, guardrails, release_process, updated_at) values ('/projets/basta', 'Simulateur iOS', 'flutter run', 'Aucun paiement réel.', 'Tag app-v<version>, Codemagic.', '')",
  ).run()
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: [
        join(import.meta.dirname, 'server.mjs'),
        '--ticket', 'release-1', '--phase', 'release', '--db', dbPath, '--folder', folder, '--session', 's1',
      ],
      stderr: 'ignore',
    }),
  )
}, 20_000)

afterAll(async () => {
  await client.close()
})

describe('the MCP server, for a release session', () => {
  it('shows only the release tools', async () => {
    const names = (await client.listTools()).tools.map((t) => t.name).sort()
    expect(names).toEqual(['ask', 'project_sheet_propose', 'project_sheet_read', 'release_finish', 'release_read', 'secret_list', 'secret_request'])
  })

  it('reads the release: its tickets, their PRs, and the project sheet', async () => {
    const t = (await callTool('release_read')).text
    expect(t).toContain('BAS-44')
    expect(t).toContain('Le minuteur ne repart plus')
    expect(t).toContain('https://github.com/o/basta/pull/215 (ouverte, CI verte)')
    expect(t).toContain('https://github.com/o/basta/pull/207 (déjà fusionnée dans main)')
    expect(t).toContain('Livraison : Tag app-v<version>, Codemagic.')
    expect(t).toContain('Garde-fous : Aucun paiement réel.')
  })

  it('reads the release’s project sheet', async () => {
    expect((await callTool('project_sheet_read')).text).toContain('Lancer : flutter run')
  })

  it('reads one part of the sheet: Livraison alone', async () => {
    const t = (await callTool('project_sheet_read', { part: 'release_process' })).text
    expect(t).toBe('Livraison : Tag app-v<version>, Codemagic.')
  })

  it('finishes the release, only once', async () => {
    expect((await callTool('release_finish', { state: 'done', summary: 'Sur TestFlight.' })).isError).toBe(false)
    expect(db.prepare('select state, reason from releases where id = 1').get()).toEqual({ state: 'done', reason: 'Sur TestFlight.' })
    expect((await callTool('release_finish', { state: 'failed', summary: 'x' })).isError).toBe(true)
  })
})
