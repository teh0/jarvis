import { DatabaseSync } from 'node:sqlite'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { STEP_NAMES, migrate, releasesOfMission } from './db.js'

/**
 * A shipment's typed links: a base from before them, its shipments recorded with the old untyped `link`, then
 * migrated when Jarvis opens it — what the screen reads of a mission's releases.
 */
describe("a shipment's links in the base", () => {
  it('adds the links column, reads an old link as kind `other` and the declared links as they are', () => {
    const path = join(mkdtempSync(join(tmpdir(), 'base-releases-')), 'atelier.db')
    const old = new DatabaseSync(path)
    migrate(old, STEP_NAMES.indexOf('a shipment has typed links'))
    old.exec(`
      insert into mission (id, project, number, session, created_at, updated_at) values ('m1', '/p', 1, 's1', '', '');
      insert into ticket (id, project, slug, type, created_at, updated_at, mission, position) values ('t1', '/p', 't1', 'feature', '', '', 'm1', 1);
      insert into release_shipment (id, project, part, stage, state, link, started_at, updated_at)
        values ('a', '/p', 'API', 'prod', 'done', 'https://www.vercel.com/acme/api/x', '2026-10-22T10:00:00Z', '2026-10-22T10:00:00Z'),
               ('b', '/p', 'API', 'staging', 'done', '', '2026-10-22T09:00:00Z', '2026-10-22T09:00:00Z');
      insert into release_shipment_ticket (shipment, ticket) values ('a', 't1'), ('b', 't1');
    `)
    old.close()

    process.env['ATELIER_BASE'] = path
    const before = releasesOfMission('m1')!.shipments
    expect(before.map((s) => [s.id, s.links])).toEqual([
      ['b', []],
      ['a', [{ kind: 'other', label: 'vercel.com', url: 'https://www.vercel.com/acme/api/x' }]],
    ])
    expect(before[0]).not.toHaveProperty('link')

    const links = [
      { kind: 'pr', label: 'PR #12', url: 'https://github.com/o/r/pull/12' },
      { kind: 'deploy', label: 'ArgoCD staging', url: 'https://argocd.example.com/applications/api-staging' },
    ]
    const d = new DatabaseSync(path)
    d.prepare("update release_shipment set links = ? where id = 'b'").run(JSON.stringify(links))
    d.close()
    expect(releasesOfMission('m1')!.shipments.find((s) => s.id === 'b')!.links).toEqual(links)
  })
})
