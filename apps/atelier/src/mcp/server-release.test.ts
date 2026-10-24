import { DatabaseSync } from 'node:sqlite'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { migrate } from '../main/db.js'
import { SHIPMENT_LINK_KINDS } from '../shared/shipmentLinks.mjs'

/**
 * What reached where, as a mission's release agent declares it: the project's tracks from `.jarvis/release.md`
 * (release_stages), then each shipment as it happens (release_record), read back by the brain (mission_read).
 */
const folder = mkdtempSync(join(tmpdir(), 'mcp-release-'))
const dbPath = join(folder, 'atelier.db')
const client = new Client({ name: 'test', version: '1' })
let db: DatabaseSync

const callTool = async (name: string, args: Record<string, unknown> = {}) => {
  const r = (await client.callTool({ name, arguments: args })) as { content: { text: string }[]; isError?: boolean }
  return { text: r.content[0]?.text ?? '', isError: r.isError === true }
}
const stages = (part: string) =>
  db.prepare('select key, label, gate, irreversible, retired, position from release_stage where project = ? and part = ? order by position, retired').all('/p/basta', part)
const shipment = (id: string) => db.prepare('select * from release_shipment where id = ?').get(id) as Record<string, unknown>
const carried = (id: string) =>
  (db.prepare('select t.number from release_shipment_ticket st join ticket t on t.id = st.ticket where st.shipment = ? order by t.number').all(id) as { number: number }[]).map((t) => t.number)
const idOf = (text: string): string => /Shipment (\S+):/.exec(text)![1]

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
  await callTool('mission_write', { title: 'Les coupons' })
  await callTool('mission_ticket', { position: 1, title: 'Le coupon' })
  await callTool('mission_ticket', { position: 2, title: 'L’affichage' })
}, 20_000)

afterAll(async () => {
  await client.close()
})

describe('release_stages: the tracks of release.md', () => {
  it('declares each part with its stages in order', async () => {
    const r = await callTool('release_stages', {
      parts: [
        { part: 'API', stages: [{ key: 'recette', label: 'Recette', gate: 'auto' }, { key: 'prod', label: 'Prod', gate: 'person', irreversible: true }] },
        { part: 'App iOS', stages: [{ key: 'testflight', label: 'TestFlight', gate: 'auto' }, { key: 'store', label: 'App Store', gate: 'external' }] },
      ],
    })
    expect(r.isError).toBe(false)
    expect(r.text).toContain('API: Recette → Prod')
    expect(stages('API')).toEqual([
      { key: 'recette', label: 'Recette', gate: 'auto', irreversible: 0, retired: 0, position: 1 },
      { key: 'prod', label: 'Prod', gate: 'person', irreversible: 1, retired: 0, position: 2 },
    ])
  })

  it('refuses a stage without key or with an unknown gate', async () => {
    expect((await callTool('release_stages', { parts: [{ part: 'API', stages: [{ key: '', label: 'x', gate: 'auto' }] }] })).isError).toBe(true)
    expect((await callTool('release_stages', { parts: [{ part: 'API', stages: [{ key: 'x', label: 'x', gate: 'maybe' }] }] })).isError).toBe(true)
  })

  it('replaces a part whole, retires the stage it no longer lists, leaves the others', async () => {
    const r = await callTool('release_stages', {
      parts: [{ part: 'API', stages: [{ key: 'staging', label: 'Préprod', gate: 'auto' }, { key: 'prod', label: 'Prod', gate: 'person', irreversible: true }] }],
    })
    expect(r.text).toContain('Retired, kept for history: API « Recette »')
    expect(stages('API')).toEqual([
      { key: 'staging', label: 'Préprod', gate: 'auto', irreversible: 0, retired: 0, position: 1 },
      { key: 'recette', label: 'Recette', gate: 'auto', irreversible: 0, retired: 1, position: 1 },
      { key: 'prod', label: 'Prod', gate: 'person', irreversible: 1, retired: 0, position: 2 },
    ])
    expect(stages('App iOS')).toHaveLength(2)
  })
})

describe('release_record: one shipment at a time', () => {
  let staging = ''

  it('opens a shipment by its tickets, then updates it by its id', async () => {
    const r = await callTool('release_record', { part: 'API', stage: 'staging', tickets: ['BAS-1', 'BAS-2'], state: 'running', ref: 'abc123' })
    expect(r.isError).toBe(false)
    staging = idOf(r.text)
    expect(r.text).toContain('API → Préprod, running, carrying BAS-1, BAS-2')
    expect(shipment(staging)).toMatchObject({ project: '/p/basta', part: 'API', stage: 'staging', state: 'running', ref: 'abc123', session: 's1', ended_at: null })
    expect(carried(staging)).toEqual([1, 2])
    const done = await callTool('release_record', { id: staging, state: 'done', proof: 'curl /health → 200', link: 'https://deploy/1' })
    expect(done.isError).toBe(false)
    expect(shipment(staging)).toMatchObject({ state: 'done', ref: 'abc123', proof: 'curl /health → 200', ended_at: expect.any(String) })
    expect(carried(staging)).toEqual([1, 2])
  })

  it('refuses an undeclared or retired stage, and says to ask for release.md', async () => {
    const r = await callTool('release_record', { part: 'API', stage: 'canary', tickets: ['BAS-1'], state: 'running' })
    expect(r.isError).toBe(true)
    expect(r.text).toContain('asks')
    expect(r.text).toContain('release.md')
    expect((await callTool('release_record', { part: 'API', stage: 'recette', tickets: ['BAS-1'], state: 'running' })).isError).toBe(true)
  })

  it('refuses an unknown ticket, done without proof, and an ended shipment moving again', async () => {
    expect((await callTool('release_record', { part: 'API', stage: 'staging', tickets: ['BAS-9'], state: 'running' })).text).toBe('Unknown ticket: BAS-9.')
    expect((await callTool('release_record', { part: 'API', stage: 'staging', tickets: ['BAS-1'], state: 'done' })).isError).toBe(true)
    expect((await callTool('release_record', { id: staging, state: 'running' })).isError).toBe(true)
  })

  it('a stage behind the person opens waiting for their yes, never straight to running or done', async () => {
    expect((await callTool('release_record', { part: 'API', stage: 'prod', tickets: ['BAS-1'], state: 'running' })).isError).toBe(true)
    expect((await callTool('release_record', { part: 'API', stage: 'prod', tickets: ['BAS-1'], state: 'done', proof: 'x' })).isError).toBe(true)
    const r = await callTool('release_record', { part: 'API', stage: 'prod', tickets: ['BAS-1'], state: 'waiting_person' })
    expect(r.isError).toBe(false)
    const prod = idOf(r.text)
    expect((await callTool('release_record', { id: prod, state: 'running' })).isError).toBe(false)
    expect((await callTool('release_record', { id: prod, state: 'done', proof: 'v1.4.0 live', rollout: 100 })).isError).toBe(false)
    expect(shipment(prod)).toMatchObject({ state: 'done', rollout: 100 })
  })

  it('a store review waits on the outside', async () => {
    const r = await callTool('release_record', { part: 'App iOS', stage: 'store', tickets: ['BAS-2'], state: 'waiting_external', ref: 'build 42' })
    expect(r.isError).toBe(false)
  })
})

describe('mission_read: what reached where', () => {
  it('shows the tracks and, per ticket, the furthest stage reached and what waits', async () => {
    const text = (await callTool('mission_read')).text
    expect(text).toContain('## Releases')
    expect(text).toContain('- API: Préprod (staging) → Prod (prod, person, irreversible)')
    expect(text).toContain('- App iOS: TestFlight (testflight) → App Store (store, external)')
    expect(text).toMatch(/- BAS-1: API: reached Prod, 100 %/)
    expect(text).toMatch(/- BAS-2: API: reached Préprod \(abc123\); App iOS: nothing reached yet, waiting_external at App Store \(shipment \S+\)/)
  })
})

describe("release_record: a shipment's links, typed", () => {
  const pr = { kind: 'pr', label: 'PR #12', url: 'https://github.com/b/basta/pull/12' }
  const ci = { kind: 'ci', label: 'Run CI #482', url: 'https://github.com/b/basta/actions/runs/482' }
  const deploy = { kind: 'deploy', label: 'ArgoCD staging', url: 'https://argocd.example.com/applications/api-staging' }
  const links = (id: string): unknown => JSON.parse(String(shipment(id).links))

  it('offers the closed kinds the screen knows, and calls the old link deprecated', async () => {
    const tool = (await client.listTools()).tools.find((x) => x.name === 'release_record')!
    const props = tool.inputSchema.properties as Record<string, { items?: { properties: { kind: { enum: string[] } } }; description?: string }>
    expect(props.links.items!.properties.kind.enum).toEqual([...SHIPMENT_LINK_KINDS])
    expect(props.link.description).toMatch(/deprecated/)
  })

  it('records the links declared, then adds to them as the shipment moves', async () => {
    const r = await callTool('release_record', { part: 'API', stage: 'staging', tickets: ['BAS-2'], state: 'running', links: [pr, ci] })
    expect(r.isError).toBe(false)
    expect(r.text).toContain('Links: PR #12 (pr), Run CI #482 (ci).')
    const id = idOf(r.text)
    expect(links(id)).toEqual([pr, ci])
    expect((await callTool('release_record', { id, state: 'done', proof: 'curl /health → 200', links: [deploy] })).isError).toBe(false)
    expect(links(id)).toEqual([pr, ci, deploy])
    expect((await callTool('release_record', { id, state: 'done' })).isError).toBe(false)
    expect(links(id)).toEqual([pr, ci, deploy])
  })

  it('refuses a link out of the rule, and writes nothing', async () => {
    const bad = [
      [{ ...pr, kind: 'other' }],
      [{ ...pr, url: 'http://github.com/b/basta/pull/12' }],
      [{ ...pr, label: '' }],
      [{ ...pr, label: 'x'.repeat(41) }],
      Array.from({ length: 7 }, (_, i) => ({ ...ci, url: `https://ci.example.com/${i}` })),
    ]
    for (const l of bad) {
      const r = await callTool('release_record', { part: 'API', stage: 'staging', tickets: ['BAS-2'], state: 'running', links: l })
      expect(r.isError).toBe(true)
      expect(r.text).toMatch(/^Refused/)
    }
  })

  it('still takes the old link, and says to give links instead', async () => {
    const r = await callTool('release_record', { part: 'API', stage: 'staging', tickets: ['BAS-2'], state: 'running', link: 'https://deploy.example.com/1' })
    expect(r.isError).toBe(false)
    expect(r.text).toContain('link is deprecated')
    expect(shipment(idOf(r.text))).toMatchObject({ link: 'https://deploy.example.com/1', links: '[]' })
  })
})
