import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { dbPath, deliveryOf, lastShipmentOf, open } from './db.js'

/** A project's last shipment, for its window's facts: the latest that reached its stage, whatever the mission; none before the first. */
describe("a project's last shipment", () => {
  it('takes the latest shipment done, by its end else its update, and nothing for a project without one', () => {
    process.env['ATELIER_BASE'] = join(mkdtempSync(join(tmpdir(), 'base-shipment-')), 'atelier.db')
    open(dbPath()).exec(`
      insert into release_shipment (id, project, part, stage, state, started_at, updated_at, ended_at) values
        ('a', '/p', 'API', 'staging', 'done', '2026-10-20T09:00:00Z', '2026-10-20T09:10:00Z', '2026-10-20T09:12:00Z'),
        ('b', '/p', 'API', 'prod', 'done', '2026-10-21T09:00:00Z', '2026-10-21T09:30:00Z', null),
        ('c', '/p', 'API', 'prod', 'failed', '2026-10-24T09:00:00Z', '2026-10-24T09:30:00Z', '2026-10-24T09:31:00Z'),
        ('d', '/q', 'web', 'prod', 'running', '2026-10-25T09:00:00Z', '2026-10-25T09:30:00Z', null);
    `)
    expect(lastShipmentOf('/p')).toBe('2026-10-21T09:30:00Z')
    expect(lastShipmentOf('/q')).toBeNull()
    expect(lastShipmentOf('/none')).toBeNull()
  })
})

/** A project's last delivery for its overview: the end of its track only, with its stage's word and its links. */
describe("a project's last delivery", () => {
  it('takes the latest done at the last stage of its part, and counts what is on its way', () => {
    process.env['ATELIER_BASE'] = join(mkdtempSync(join(tmpdir(), 'base-delivery-')), 'atelier.db')
    open(dbPath()).exec(`
      insert into release_stage (project, part, position, key, label, gate, irreversible, retired, updated_at) values
        ('/r', 'Web', 0, 'main', 'Fusion dans main', 'auto', 0, 0, ''),
        ('/r', 'Web', 1, 'prod', 'Production', 'person', 1, 0, '');
      insert into release_shipment (id, project, part, stage, state, links, started_at, updated_at, ended_at) values
        ('ra', '/r', 'Web', 'prod', 'done', '[{"kind":"deploy","label":"Vercel","url":"https://p.example.com"}]', '2026-10-20T09:00:00Z', '2026-10-20T09:10:00Z', '2026-10-20T09:12:00Z'),
        ('rb', '/r', 'Web', 'main', 'done', '[]', '2026-10-22T09:00:00Z', '2026-10-22T09:30:00Z', '2026-10-22T09:31:00Z'),
        ('rc', '/r', 'Web', 'prod', 'waiting_person', '[]', '2026-10-23T09:00:00Z', '2026-10-23T09:30:00Z', null);
    `)
    expect(deliveryOf('/r')).toEqual({
      last: { at: '2026-10-20T09:12:00Z', stage: 'Production', part: 'Web', links: [{ kind: 'deploy', label: 'Vercel', url: 'https://p.example.com' }] },
      pending: 1,
    })
    expect(deliveryOf('/none')).toEqual({ last: null, pending: 0 })
  })
})
