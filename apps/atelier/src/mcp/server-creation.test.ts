import { DatabaseSync } from 'node:sqlite'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { migrate } from '../main/db.js'

/**
 * The MCP server as a creation session sees it (ticket 15): it writes the
 * project draft decision by decision, and never rewrites what you kept.
 */
const folder = mkdtempSync(join(tmpdir(), 'mcp-creation-'))
const dbPath = join(folder, 'atelier.db')

const client = new Client({ name: 'test', version: '1' })
let db: DatabaseSync

const callTool = async (name: string, args: Record<string, unknown> = {}): Promise<{ text: string; isError: boolean }> => {
  const r = (await client.callTool({ name, arguments: args })) as { content: { text: string }[]; isError?: boolean }
  return { text: r.content[0]?.text ?? '', isError: r.isError === true }
}

type Row = { key: string; label: string; value: string; why: string; state: string; by: string }
const rows = (): Row[] =>
  db.prepare('select key, label, value, why, state, by from creation_decision where creation = 1 order by position').all() as Row[]
const row = (key: string): Row | undefined => rows().find((r) => r.key === key)

beforeAll(async () => {
  db = new DatabaseSync(dbPath)
  migrate(db)
  db.prepare("insert into creation (id, state, session, folder, created_at, updated_at) values (1, 'open', 's1', '', '', '')").run()
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: [
        join(import.meta.dirname, 'server.mjs'),
        '--ticket', 'creation-1', '--phase', 'creation', '--db', dbPath, '--folder', folder, '--session', 's1',
      ],
      stderr: 'ignore',
    }),
  )
}, 20_000)

afterAll(async () => {
  await client.close()
})

describe('the MCP server, for a creation session', () => {
  it('shows only the creation tools and ask', async () => {
    const names = (await client.listTools()).tools.map((t) => t.name).sort()
    expect(names).toEqual(
      [
        'ask', 'creation_read', 'creation_project_set', 'creation_part_set', 'creation_part_remove',
        'creation_choice_set', 'creation_mcp_set', 'creation_manifest_set',
      ].sort(),
    )
    expect((await callTool('ticket_write', { body: '# x' })).isError).toBe(true)
  })

  it('writes the project, each field with its why, and checks the value', async () => {
    expect((await callTool('creation_project_set', { field: 'name', value: 'fitcoach', why: 'Tiré de ta description.' })).isError).toBe(false)
    expect(row('project.name')).toMatchObject({ value: 'fitcoach', why: 'Tiré de ta description.', state: 'proposed', by: 'ai' })
    const bad = await callTool('creation_project_set', { field: 'name', value: 'Fit Coach', why: 'x' })
    expect(bad.isError).toBe(true)
    expect(bad.text).toContain('minuscules')
    expect((await callTool('creation_project_set', { field: 'visibility', value: 'secret', why: 'x' })).isError).toBe(true)
    expect((await callTool('creation_project_set', { field: 'colour', value: 'bleu', why: 'x' })).isError).toBe(true)
    const noWhy = await callTool('creation_project_set', { field: 'org', value: 'Les-Ignobles', why: ' ' })
    expect(noWhy).toMatchObject({ isError: true })
    expect(noWhy.text).toContain('pourquoi')
  })

  it('writes a part with its stack and architecture, then updates only what is given', async () => {
    const r = await callTool('creation_part_set', {
      id: 'mobile',
      label: 'App mobile',
      folder: 'apps/mobile',
      why: 'Les clients suivent leurs programmes.',
      stack: { value: 'Flutter', why: 'iOS et Android en un seul code.' },
      architecture: { value: 'À concevoir', why: 'Pas de recette évidente.' },
    })
    expect(r.isError).toBe(false)
    expect(row('part.mobile')).toMatchObject({ label: 'App mobile', value: 'apps/mobile' })
    expect(row('part.mobile.stack')).toMatchObject({ value: 'Flutter', why: 'iOS et Android en un seul code.' })
    expect((await callTool('creation_part_set', { id: 'mobile', architecture: { value: 'Clean Architecture', why: 'Recette connue.' } })).isError).toBe(false)
    expect(row('part.mobile.architecture')?.value).toBe('Clean Architecture')
    expect(row('part.mobile')?.value).toBe('apps/mobile')
  })

  it('refuses a new part without its folder, a bad id or a folder outside the project', async () => {
    expect((await callTool('creation_part_set', { id: 'api', label: 'API', why: 'x' })).isError).toBe(true)
    expect((await callTool('creation_part_set', { id: 'Mon API', label: 'API', folder: 'services/api', why: 'x' })).isError).toBe(true)
    expect((await callTool('creation_part_set', { id: 'api', label: 'API', folder: '../api', why: 'x' })).isError).toBe(true)
    expect(row('part.api')).toBeUndefined()
  })

  it('never rewrites a decision you kept without saying so', async () => {
    db.prepare("update creation_decision set value = 'Expo', state = 'kept', by = 'you', why = '' where key = 'part.mobile.stack'").run()
    const r = await callTool('creation_part_set', { id: 'mobile', stack: { value: 'Flutter', why: 'Mieux.' } })
    expect(r.isError).toBe(true)
    expect(r.text).toContain('ask')
    expect(row('part.mobile.stack')).toMatchObject({ value: 'Expo', state: 'kept' })
    // Nothing of the call is written when one decision is refused.
    expect((await callTool('creation_part_set', { id: 'mobile', folder: 'apps/app', stack: { value: 'Flutter', why: 'x' } })).isError).toBe(true)
    expect(row('part.mobile')?.value).toBe('apps/mobile')
    // Agreed through ask: it goes through, and stays kept.
    expect((await callTool('creation_part_set', { id: 'mobile', stack: { value: 'Flutter', why: 'Accepté.' }, confirmed: true })).isError).toBe(false)
    expect(row('part.mobile.stack')).toMatchObject({ value: 'Flutter', state: 'kept' })
    // The same value again: nothing to refuse.
    expect((await callTool('creation_part_set', { id: 'mobile', stack: { value: 'Flutter', why: 'x' } })).isError).toBe(false)
  })

  it('writes choices, servers and the manifest, and removes them', async () => {
    expect((await callTool('creation_choice_set', { id: 'payments', title: 'Stripe', value: 'sur la landing', why: 'Ta réponse.' })).isError).toBe(false)
    expect(row('choice.payments')).toMatchObject({ label: 'Stripe', value: 'sur la landing' })
    expect((await callTool('creation_mcp_set', { name: 'stripe', why: 'Les abonnements de test.' })).isError).toBe(false)
    expect(row('mcp.stripe')?.value).toBe('stripe')
    expect((await callTool('creation_manifest_set', { part: 'product', text: 'Une app de coaching sportif.', why: 'x' })).isError).toBe(false)
    expect(row('manifest.product')?.value).toBe('Une app de coaching sportif.')
    expect((await callTool('creation_manifest_set', { part: 'history', text: 'x' })).isError).toBe(true)
    expect((await callTool('creation_mcp_set', { name: 'stripe', remove: true, why: 'Plus besoin.' })).isError).toBe(false)
    expect(row('mcp.stripe')).toBeUndefined()
    expect((await callTool('creation_choice_set', { id: 'payments', remove: true, why: 'x' })).isError).toBe(false)
    expect(row('choice.payments')).toBeUndefined()
  })

  it('removes a part with its stack and architecture, unless you kept it', async () => {
    expect((await callTool('creation_part_remove', { id: 'mobile', why: 'x' })).isError).toBe(true)
    expect((await callTool('creation_part_set', { id: 'api', label: 'API', folder: 'services/api', why: 'x', stack: { value: 'NestJS', why: 'x' } })).isError).toBe(false)
    expect((await callTool('creation_part_remove', { id: 'api', why: 'Un seul backend.' })).isError).toBe(false)
    expect(rows().filter((r) => r.key.startsWith('part.api'))).toEqual([])
    expect((await callTool('creation_part_remove', { id: 'ghost', why: 'x' })).isError).toBe(true)
  })

  it('reads the draft back, with what you kept marked', async () => {
    const r = await callTool('creation_read')
    expect(r.text).toContain('fitcoach')
    expect(r.text).toContain('apps/mobile')
    expect(r.text).toMatch(/Flutter.*retenue/)
  })

  it('refuses everything once the draft is closed', async () => {
    db.prepare("update creation set state = 'abandoned' where id = 1").run()
    expect((await callTool('creation_project_set', { field: 'name', value: 'autre', why: 'x' })).isError).toBe(true)
  })
})
