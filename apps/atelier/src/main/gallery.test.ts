import { DatabaseSync } from 'node:sqlite'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import { migrate } from './db.js'
import { dropFromGallery, galleryImage, galleryOf, keepInGallery } from './gallery.js'
import { mediaKey } from '../shared/gallery.mjs'

/** A mission's gallery as the person fills it from the conversation, and as its pane reads it. */
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3])

beforeAll(() => {
  const path = join(mkdtempSync(join(tmpdir(), 'base-gallery-')), 'atelier.db')
  const d = new DatabaseSync(path)
  migrate(d)
  d.exec("insert into mission (id, project, number, session, created_at, updated_at) values ('m1', '/p', 1, 's1', '', '')")
  d.close()
  process.env['ATELIER_BASE'] = path
})

describe("a mission's gallery", () => {
  it('keeps a diagram, a chart and a picture, each with a copy of what it shows, the newest first', () => {
    const diagram = keepInGallery({ mission: 'm1', kind: 'diagram', title: '  Architecture\n validée ', source: 'flowchart LR\n  A --> B\n' }, 'person', '2026-10-29T10:00:00Z')
    const chart = keepInGallery({ mission: 'm1', kind: 'chart', title: 'Temps de réponse', source: '{"x":["lun","mar"],"series":[{"name":"ms","data":[120,90]}]}' }, 'jarvis', '2026-10-29T11:00:00Z')
    const image = keepInGallery({ mission: 'm1', kind: 'image', title: 'Capture', image: { bytes: PNG, src: 'atelier://demo/4' } }, 'person', '2026-10-29T12:00:00Z')
    for (const r of [diagram, chart, image]) expect(r).not.toHaveProperty('error')
    const items = galleryOf('m1')
    expect(items.map((x) => [x.kind, x.title, x.kept_by])).toEqual([
      ['image', 'Capture', 'person'],
      ['chart', 'Temps de réponse', 'jarvis'],
      ['diagram', 'Architecture validée', 'person'],
    ])
    // Found again in the conversation by what it shows.
    expect(items[2].anchor).toBe(mediaKey('flowchart LR\n  A --> B'))
    expect(items[0].anchor).toBe(mediaKey('atelier://demo/4'))
    expect(items[2].source).toBe('flowchart LR\n  A --> B')
    const bytes = galleryImage(items[0].id)
    expect(bytes?.type).toBe('image/png')
    expect([...(bytes?.bytes ?? [])]).toEqual([...PNG])
    expect(galleryImage(items[2].id)).toBeNull()
  })

  it('keeps the same media once', () => {
    const before = galleryOf('m1').length
    const again = keepInGallery({ mission: 'm1', kind: 'diagram', title: 'Encore', source: 'flowchart LR\n  A --> B' })
    expect('item' in again && again.item.title).toBe('Architecture validée')
    expect(galleryOf('m1')).toHaveLength(before)
  })

  it('refuses what is not a media of a known mission', () => {
    expect(keepInGallery({ mission: 'nope', kind: 'diagram', title: 'x', source: 'a' })).toHaveProperty('error')
    expect(keepInGallery({ mission: 'm1', kind: 'code', title: 'x', source: 'a' })).toHaveProperty('error')
    expect(keepInGallery({ mission: 'm1', kind: 'diagram', title: '  ', source: 'a' })).toHaveProperty('error')
    expect(keepInGallery({ mission: 'm1', kind: 'chart', title: 'x', source: '{"x":1}' })).toHaveProperty('error')
    expect(keepInGallery({ mission: 'm1', kind: 'image', title: 'x', image: { bytes: new Uint8Array([1, 2, 3]), src: 'a.txt' } })).toHaveProperty('error')
  })

  it('removes an item', () => {
    const [first] = galleryOf('m1')
    dropFromGallery(first.id)
    expect(galleryOf('m1').some((x) => x.id === first.id)).toBe(false)
  })
})
