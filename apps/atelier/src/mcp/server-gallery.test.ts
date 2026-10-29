import { DatabaseSync } from 'node:sqlite'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { migrate } from '../main/db.js'
import { anchorOf, mediaKey } from '../shared/gallery.mjs'

/** A mission's brain keeps what the user will want to find again in the mission's gallery (gallery_keep). */
const folder = mkdtempSync(join(tmpdir(), 'mcp-gallery-'))
const dbPath = join(folder, 'atelier.db')
const client = new Client({ name: 'test', version: '1' })
let db: DatabaseSync

const callTool = async (name: string, args: Record<string, unknown> = {}) => {
  const r = (await client.callTool({ name, arguments: args })) as { content: { text: string }[]; isError?: boolean }
  return { text: r.content[0]?.text ?? '', isError: r.isError === true }
}
const items = () => db.prepare('select kind, title, source, media_type, anchor, kept_by, length(bytes) as size from gallery_item order by rowid').all()

beforeAll(async () => {
  db = new DatabaseSync(dbPath)
  migrate(db)
  db.prepare("insert into project (path, slug, name, added_at) values ('/p/basta', 'b/basta', 'Basta', '')").run()
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: [join(import.meta.dirname, 'server.mjs'), '--ticket', 'discussion-basta', '--phase', 'discussion', '--db', dbPath, '--folder', folder, '--session', 's1', '--project', '/p/basta'],
      stderr: 'ignore',
    }),
  )
}, 20_000)

afterAll(async () => {
  await client.close()
})

describe('gallery_keep', () => {
  it('needs a mission', async () => {
    const r = await callTool('gallery_keep', { kind: 'diagram', title: 'Architecture', source: 'flowchart LR\n A --> B' })
    expect(r.isError).toBe(true)
    await callTool('mission_write', { title: 'Les coupons' })
  })

  it('keeps a diagram, a chart and an image with a copy of each, by Jarvis', async () => {
    const png = join(folder, 'capture.png')
    writeFileSync(png, Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 7, 7]))
    expect((await callTool('gallery_keep', { kind: 'diagram', title: 'Architecture validée', source: 'flowchart LR\n A --> B\n' })).text).toContain('Architecture validée')
    expect((await callTool('gallery_keep', { kind: 'chart', title: 'Temps', source: '{"x":["a"],"series":[{"name":"ms","data":[3]}]}' })).isError).toBe(false)
    expect((await callTool('gallery_keep', { kind: 'image', title: 'Démo acceptée', path: png })).isError).toBe(false)
    expect(items()).toEqual([
      { kind: 'diagram', title: 'Architecture validée', source: 'flowchart LR\n A --> B', media_type: '', anchor: mediaKey('flowchart LR\n A --> B'), kept_by: 'jarvis', size: null },
      { kind: 'chart', title: 'Temps', source: '{"x":["a"],"series":[{"name":"ms","data":[3]}]}', media_type: '', anchor: expect.any(String), kept_by: 'jarvis', size: null },
      { kind: 'image', title: 'Démo acceptée', source: '', media_type: 'image/png', anchor: mediaKey(png), kept_by: 'jarvis', size: 10 },
    ])
  })

  it('keeps the same media once', async () => {
    const r = await callTool('gallery_keep', { kind: 'diagram', title: 'Encore', source: 'flowchart LR\n A --> B' })
    expect(r.text).toContain('Already in the gallery')
    expect(items()).toHaveLength(3)
  })

  it('refuses code, a chart that is not one, an image that is not a picture', async () => {
    const text = join(folder, 'notes.txt')
    writeFileSync(text, 'hello')
    for (const args of [
      { kind: 'code', title: 'x', source: 'a' },
      { kind: 'chart', title: 'x', source: 'not json' },
      { kind: 'image', title: 'x', path: text },
      { kind: 'image', title: 'x', path: join(folder, 'missing.png') },
      { kind: 'diagram', title: 'x' },
    ])
      expect((await callTool('gallery_keep', args)).isError).toBe(true)
    expect(items()).toHaveLength(3)
  })

  it("keeps a demo capture by its ticket and step, known as the screen shows it, once either way", async () => {
    const t = await callTool('mission_ticket', { position: 1, title: 'Le coupon' })
    expect(t.isError).toBe(false)
    const ticket = db.prepare('select id, number from ticket where title = ?').get('Le coupon') as { id: string; number: number }
    db.prepare("insert into demo (ticket, attempt, state, queued_at) values (?, 1, 'passed', '')").run(ticket.id)
    const demo = db.prepare('select id from demo where ticket = ?').get(ticket.id) as { id: number }
    const capture = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 9, 9, 9])
    db.prepare("insert into demo_step (demo, n, action, expected, status, screenshot) values (?, 2, 'a', 'b', 'ok', ?)").run(demo.id, capture)
    const step = db.prepare('select id from demo_step where demo = ? and n = 2').get(demo.id) as { id: number }
    const before = items().length
    const r = await callTool('gallery_keep', { kind: 'image', title: 'Coupon accepté', ticket: `#${ticket.number}`, step: 2 })
    expect(r.isError).toBe(false)
    expect(r.text).toContain(`atelier://demo/${step.id}`)
    expect(items().at(-1)).toMatchObject({ media_type: 'image/png', anchor: anchorOf('image', `atelier://demo/${step.id}?v=x`), size: capture.length })
    // The same capture by its address, as the conversation shows it: the one already kept.
    expect((await callTool('gallery_keep', { kind: 'image', title: 'Encore', path: `atelier://demo/${step.id}` })).text).toContain('Already in the gallery')
    expect(items()).toHaveLength(before + 1)
    expect((await callTool('gallery_keep', { kind: 'image', title: 'x', ticket: `#${ticket.number}`, step: 7 })).isError).toBe(true)
    expect((await callTool('gallery_keep', { kind: 'image', title: 'x', path: 'atelier://demo/999999' })).isError).toBe(true)
  })
})
