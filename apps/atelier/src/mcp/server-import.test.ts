import { DatabaseSync } from 'node:sqlite'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { migrate } from '../main/db.js'
import { catalogueForSessions } from '../shared/mcp.js'

/**
 * The MCP server as an IMPORT session sees it (ticket 17): the project is
 * described as it is — no part is created, none moves —, and the sheet is
 * proposed part by part, never written without you.
 */
const folder = mkdtempSync(join(tmpdir(), 'mcp-import-'))
const project = mkdtempSync(join(tmpdir(), 'imported-'))
const dbPath = join(folder, 'atelier.db')

const client = new Client({ name: 'test', version: '1' })
let db: DatabaseSync

const callTool = async (name: string, args: Record<string, unknown> = {}): Promise<{ text: string; isError: boolean }> => {
  const r = (await client.callTool({ name, arguments: args })) as { content: { text: string }[]; isError?: boolean }
  return { text: r.content[0]?.text ?? '', isError: r.isError === true }
}

type Row = { key: string; label: string; value: string; why: string; state: string; by: string; data: string }
const row = (key: string): Row | undefined =>
  db.prepare('select key, label, value, why, state, by, data from creation_decision where creation = 1 and key = ?').get(key) as Row | undefined

const seed = (key: string, value: string, more: Partial<Row> = {}, position = 0): void => {
  db.prepare(
    `insert into creation_decision (creation, key, label, value, why, state, by, position, data, updated_at)
     values (1, ?, ?, ?, ?, ?, ?, ?, ?, '')`,
  ).run(key, more.label ?? '', value, more.why ?? '', more.state ?? 'proposed', more.by ?? 'ai', position, more.data ?? '')
}

beforeAll(async () => {
  db = new DatabaseSync(dbPath)
  migrate(db)
  writeFileSync(join(folder, 'mcp-catalogue.json'), JSON.stringify(catalogueForSessions()))
  db.prepare(
    "insert into creation (id, state, mode, project, session, folder, created_at, updated_at) values (1, 'open', 'import', ?, 's1', ?, '', '')",
  ).run(project, project)
  seed('project.name', 'pol', {}, 1)
  seed('project.location', project, { state: 'kept', by: 'you' }, 2)
  seed('part.apps-mobile', 'apps/mobile', { label: 'mobile', why: 'pubspec.yaml', data: JSON.stringify({ scope: 'apps/mobile/', kept: true, kind: 'app', added: false }) }, 3)
  seed('part.apps-mobile.stack', 'Flutter', { why: 'pubspec.yaml' }, 4)
  seed('part.scripts', 'scripts', { label: 'scripts', data: JSON.stringify({ scope: 'scripts/', kept: false, kind: 'tool', added: false }), state: 'kept', by: 'you' }, 5)
  // Basta's case: the project already has a sheet.
  db.prepare("insert into project_sheet (project, launch, view, updated_at) values (?, 'flutter run', 'Le simulateur iOS', '')").run(project)
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: [join(import.meta.dirname, 'server.mjs'), '--ticket', 'creation-1', '--phase', 'creation', '--db', dbPath, '--folder', folder, '--session', 's1'],
      stderr: 'ignore',
    }),
  )
}, 20_000)

afterAll(async () => {
  await client.close()
})

describe('the MCP server, for an import session', () => {
  it('offers the sheet proposal next to the creation tools', async () => {
    const names = (await client.listTools()).tools.map((t) => t.name)
    expect(names).toContain('creation_sheet_propose')
  })

  it('reads the project as it is: its folder, its sub-projects kept or set aside, its current sheet', async () => {
    const r = await callTool('creation_read')
    expect(r.text).toContain(project)
    expect(r.text).toMatch(/apps-mobile.*gardé/)
    expect(r.text).toMatch(/scripts.*écarté/)
    expect(r.text).toContain('flutter run')
  })

  it('creates no part and moves none, nor the project', async () => {
    const created = await callTool('creation_part_set', { id: 'api', label: 'API', folder: 'services/api', why: 'x' })
    expect(created.isError).toBe(true)
    expect(created.text).toMatch(/tel qu.il est/)
    const moved = await callTool('creation_part_set', { id: 'apps-mobile', folder: 'mobile', why: 'x' })
    expect(moved.isError).toBe(true)
    expect((await callTool('creation_part_remove', { id: 'apps-mobile', why: 'x' })).isError).toBe(true)
    expect((await callTool('creation_project_set', { field: 'location', value: '/ailleurs', why: 'x' })).isError).toBe(true)
    expect(row('part.api')).toBeUndefined()
    expect(row('part.apps-mobile')?.value).toBe('apps/mobile')
  })

  it('describes a sub-project, and keeps or sets it aside', async () => {
    const r = await callTool('creation_part_set', { id: 'apps-mobile', label: 'App mobile', why: 'L’app des clients.', architecture: { value: 'Clean Architecture', why: 'lib/domain, lib/data' } })
    expect(r.isError).toBe(false)
    expect(row('part.apps-mobile')).toMatchObject({ label: 'App mobile', why: 'L’app des clients.', value: 'apps/mobile' })
    expect(row('part.apps-mobile.architecture')).toMatchObject({ value: 'Clean Architecture' })
    expect((await callTool('creation_part_set', { id: 'apps-mobile', kept: false, why: 'Une maquette abandonnée.' })).isError).toBe(false)
    expect(JSON.parse(row('part.apps-mobile')!.data)).toMatchObject({ kept: false, scope: 'apps/mobile/' })
  })

  it('never takes back what you decided on a sub-project without asking', async () => {
    const r = await callTool('creation_part_set', { id: 'scripts', kept: true, why: 'x' })
    expect(r.isError).toBe(true)
    expect(r.text).toContain('confirmed')
    // Its role may still be said.
    expect((await callTool('creation_part_set', { id: 'scripts', why: 'Les scripts de seed.' })).isError).toBe(false)
    expect(row('part.scripts')).toMatchObject({ why: 'Les scripts de seed.', state: 'kept' })
    expect(JSON.parse(row('part.scripts')!.data).kept).toBe(false)
    expect((await callTool('creation_part_set', { id: 'scripts', kept: true, why: 'Il l’a demandé.', confirmed: true })).isError).toBe(false)
    expect(JSON.parse(row('part.scripts')!.data).kept).toBe(true)
  })

  it('proposes a part of the sheet, without a secret, and changes nothing in the real sheet', async () => {
    const r = await callTool('creation_sheet_propose', { part: 'verify', text: 'flutter test dans apps/mobile', why: 'Le README.' })
    expect(r.isError).toBe(false)
    expect(row('sheet.verify')).toMatchObject({ value: 'flutter test dans apps/mobile', state: 'proposed', why: 'Le README.' })
    expect((await callTool('creation_sheet_propose', { part: 'sign_in', text: 'mot de passe : hunter22', why: 'x' })).isError).toBe(true)
    expect((await callTool('creation_sheet_propose', { part: 'colour', text: 'bleu', why: 'x' })).isError).toBe(true)
    expect((await callTool('creation_sheet_propose', { part: 'verify', text: 'x' })).isError).toBe(true)
    // What the sheet already says is not proposed again.
    const same = await callTool('creation_sheet_propose', { part: 'launch', text: 'flutter run', why: 'x' })
    expect(same.text).toMatch(/déjà/)
    expect(row('sheet.launch')).toBeUndefined()
    expect(db.prepare('select verify from project_sheet where project = ?').get(project)).toEqual({ verify: '' })
  })

  it('opens an accepted part again when it proposes a new text: you accept it again', async () => {
    db.prepare("update creation_decision set state = 'kept' where creation = 1 and key = 'sheet.verify'").run()
    expect((await callTool('creation_sheet_propose', { part: 'verify', text: 'flutter test', why: 'Plus court.' })).isError).toBe(false)
    expect(row('sheet.verify')).toMatchObject({ value: 'flutter test', state: 'proposed' })
  })
})
