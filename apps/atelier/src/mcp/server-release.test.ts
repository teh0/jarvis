import { DatabaseSync } from 'node:sqlite'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { migrate } from '../main/db.js'

/** The MCP server as a release session sees it. */
const folder = mkdtempSync(join(tmpdir(), 'mcp-livraison-'))
const dbPath = join(folder, 'atelier.db')
// The release's worktree, with the project's foundation in it.
const worktree = mkdtempSync(join(tmpdir(), 'mcp-livraison-wt-'))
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
    `insert into ticket (id, project, slug, type, title, phase, created_at, updated_at, body, number)
     values (?, '/projets/basta', 'b/basta', ?, ?, 'ready', '', '', '', ?)`,
  )
  ticket.run('t1', 'bug', 'Le minuteur ne repart plus', 44)
  ticket.run('t2', 'bug', 'Texte de la page Abonnement', 39)
  const pr = db.prepare(
    `insert into pull_request (ticket, repo, number, url, state, ci, own, opened_at) values (?, ?, ?, ?, ?, ?, ?, ?)`,
  )
  pr.run('t1', 'o/basta', 215, 'https://github.com/o/basta/pull/215', 'OPEN', 'green', 1, '2026-10-11T01:00:00Z')
  // The same ticket's PR in another repo: they ship together.
  pr.run('t1', 'o/infra', 42, 'https://github.com/o/infra/pull/42', 'OPEN', '', 0, '2026-10-11T02:00:00Z')
  pr.run('t2', 'o/basta', 207, 'https://github.com/o/basta/pull/207', 'MERGED', '', 1, '2026-10-11T01:00:00Z')
  db.prepare("insert into project (path, slug, name, added_at) values ('/projets/basta', 'o/basta', 'basta', '')").run()
  db.prepare("insert into releases (id, project, state, created_at, worktree) values (1, '/projets/basta', 'running', '2026-10-11T00:00:00Z', ?)").run(worktree)
  db.prepare("insert into release_tickets (release_id, ticket) values (1, 't1'), (1, 't2')").run()
  db.prepare("update ticket set release_note = 'Aucune migration. La PR infra #42 passe avant.' where id = 't1'").run()
  mkdirSync(join(worktree, '.jarvis'))
  writeFileSync(join(worktree, '.jarvis', 'jarvis.yaml'), 'jarvis: 3\nbase: dev\n')
  writeFileSync(join(worktree, '.jarvis', 'release.md'), 'Tag app-v<version>, Codemagic.\n')
  writeFileSync(join(worktree, '.jarvis', 'guardrails.md'), 'Aucun paiement réel.\n')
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
  it('offers every Jarvis tool, like any session', async () => {
    const names = (await client.listTools()).tools.map((t) => t.name).sort()
    expect(names).toEqual(['ask', 'board_read', 'demo_plan', 'demo_step', 'demo_summary', 'device', 'figma_current', 'mission_read', 'mission_ticket', 'mission_write', 'notify', 'plan_check', 'plan_section', 'plan_write', 'preview', 'project_list', 'project_sketch', 'release_finish', 'release_progress', 'release_read', 'release_start', 'screen_open', 'secret_list', 'secret_request', 'secret_set', 'setup_open', 'ticket_answer', 'ticket_create', 'ticket_pr', 'ticket_read', 'ticket_start', 'ticket_state', 'ticket_write'])
  })

  it('reads the board of its project, and creates a ticket there', async () => {
    expect((await callTool('board_read')).text).toContain('Le minuteur ne repart plus')
    const r = await callTool('ticket_create', { body: '# Un souci vu pendant la livraison', type: 'bug' })
    expect(r.isError).toBe(false)
    expect(db.prepare("select project from ticket where title = 'Un souci vu pendant la livraison'").get()).toEqual({ project: '/projets/basta' })
  })

  it('reads the release: its tickets, their PRs, what each ticket left for the release, and the foundation', async () => {
    const t = (await callTool('release_read')).text
    expect(t).toContain('BAS-44')
    expect(t).toContain('Le minuteur ne repart plus')
    expect(t).toContain('https://github.com/o/basta/pull/215 (open, CI green) + https://github.com/o/infra/pull/42 (open)')
    // Merged into the branch tickets go to, not into prod (Theo, 2026-10-19).
    expect(t).toContain('https://github.com/o/basta/pull/207 (merged into dev)')
    expect(t).toContain('For the release: Aucune migration. La PR infra #42 passe avant.')
    expect(t).toContain('How it ships: Tag app-v<version>, Codemagic.')
    expect(t).toContain('Guardrails: Aucun paiement réel.')
  })

  it('knows its project for the secrets: a release is not a ticket', async () => {
    const r = await callTool('secret_list')
    expect(r.isError).toBe(false)
    expect(r.text).not.toContain('No project')
  })

  it('records where the release stands, field by field, points and parts matched by name', async () => {
    await callTool('release_progress', {
      stages: ['Lire', 'Plan validé', 'Stores'],
      stage: 'Plan validé',
      note: 'build · 44 tests',
      path: [
        { name: 'main', kind: 'branch', state: 'done' },
        { name: 'app-v1.4.0', kind: 'tag', state: 'pending' },
      ],
      parts: [
        { name: 'API', from: 'main', state: 'pending' },
        { name: 'App', from: 'app-v1.4.0', state: 'unchanged' },
      ],
      shipping: [{ ticket: 'BAS-44', change: 'Le minuteur repart.' }],
    })
    await callTool('release_progress', { stage: 'Stores', path: [{ name: 'app-v1.4.0', state: 'active', line: 'build 102' }], parts: [{ name: 'API', state: 'done', line: 'deployed' }] })
    await callTool('release_progress', { stage: 'Plan validé', path: [{ name: 'oops', state: 'pending' }], parts: [{ name: 'Web', state: 'pending' }] })
    await callTool('release_progress', { path: [{ name: 'oops', state: 'removed' }], parts: [{ name: 'Web', state: 'removed' }] })
    const p = JSON.parse(String((db.prepare('select progress from releases where id = 1').get() as { progress: string }).progress))
    expect(p.stages).toEqual(['Lire', 'Plan validé', 'Stores'])
    expect(p.stage).toBe('Plan validé')
    expect(Object.keys(p.at)).toEqual(['Plan validé', 'Stores'])
    expect(p.notes).toEqual({ 'Plan validé': 'build · 44 tests' })
    expect(p.path).toEqual([
      { name: 'main', kind: 'branch', state: 'done', line: '', url: '' },
      { name: 'app-v1.4.0', kind: 'tag', state: 'active', line: 'build 102', url: '' },
    ])
    expect(p.parts).toEqual([
      { name: 'API', from: 'main', state: 'done', line: 'deployed' },
      { name: 'App', from: 'app-v1.4.0', state: 'unchanged', line: '' },
    ])
    expect(p.shipping).toEqual([{ ticket: 'BAS-44', change: 'Le minuteur repart.' }])
  })

  it('finishes the release, only once', async () => {
    expect((await callTool('release_finish', { state: 'done', summary: 'Sur TestFlight.' })).isError).toBe(false)
    expect(db.prepare('select state, reason from releases where id = 1').get()).toEqual({ state: 'done', reason: 'Sur TestFlight.' })
    expect((await callTool('release_finish', { state: 'failed', summary: 'x' })).isError).toBe(true)
  })
})
