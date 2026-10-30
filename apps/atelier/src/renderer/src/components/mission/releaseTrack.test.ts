import { describe, expect, it } from 'vitest'
import type { ReleaseStage, ShipmentWithTickets } from '../../../../shared/releases'
import { awaitingYes, byDay, latestAt, releasesOf, standingOf, trackOf } from './releaseTrack'

const stage = (key: string, position: number, more: Partial<ReleaseStage> = {}): ReleaseStage =>
  ({ project: 'p', part: 'App', position, key, label: key.toUpperCase(), gate: 'auto', irreversible: 0, retired: 0, updated_at: '', ...more }) as ReleaseStage
const shipment = (id: string, key: string, at: string, more: Partial<ShipmentWithTickets> = {}): ShipmentWithTickets =>
  ({ id, project: 'p', part: 'App', stage: key, state: 'done', ref: '', rollout: null, proof: '', links: [], retries: null, session: '', run: null, started_at: at, updated_at: at, ended_at: at, tickets: ['t1'], ...more }) as ShipmentWithTickets

describe('releasesOf', () => {
  it('groups the shipments of the same tickets and part, the latest release first', () => {
    const all = releasesOf([shipment('a', 'main', '1'), shipment('b', 'prod', '3'), shipment('c', 'main', '2', { tickets: ['t2'] })])
    expect(all.map((r) => r.shipments.map((s) => s.id))).toEqual([['a', 'b'], ['c']])
  })
})

describe('trackOf', () => {
  it('draws the declared stages in order, a retired one only if the release reached it', () => {
    const [r] = releasesOf([shipment('a', 'old', '1')])
    const stages = [stage('prod', 3), stage('main', 1), stage('old', 2, { retired: 1 }), stage('gone', 4, { retired: 1 }), stage('api', 1, { part: 'API' })]
    expect(trackOf(r, stages).map((s) => s.key)).toEqual(['main', 'old', 'prod'])
  })

  it('keeps a stage reached but declared nowhere, after the declared ones, and draws a release whose part declares none', () => {
    const [r] = releasesOf([shipment('b', 'canary', '2'), shipment('a', 'preview', '1'), shipment('c', 'canary', '3')])
    expect(trackOf(r, [stage('main', 1)]).map((s) => [s.key, s.label, s.declared])).toEqual([['main', 'MAIN', true], ['preview', 'preview', false], ['canary', 'canary', false]])
    expect(trackOf(r, []).map((s) => s.key)).toEqual(['preview', 'canary'])
    expect(latestAt(r, 'canary')?.id).toBe('c')
  })
})

describe('standingOf', () => {
  it('says failed before anything else, then waiting on your yes, at work, waiting on the outside, done', () => {
    const one = (...xs: ShipmentWithTickets[]) => standingOf(releasesOf(xs)[0])
    expect(one(shipment('a', 'main', '1'), shipment('b', 'staging', '2', { state: 'failed' }))).toBe('failed')
    expect(one(shipment('a', 'main', '1', { state: 'running' }), shipment('b', 'prod', '2', { state: 'waiting_person' }))).toBe('waiting')
    expect(one(shipment('a', 'main', '1', { state: 'running' }), shipment('b', 'prod', '2', { state: 'waiting_external' }))).toBe('running')
    expect(one(shipment('a', 'main', '1'), shipment('b', 'prod', '2', { state: 'waiting_external' }))).toBe('external')
    expect(one(shipment('a', 'main', '1'), shipment('b', 'prod', '2'))).toBe('done')
  })

  it('reads a stage redone since its failure by its new shipment', () => {
    expect(standingOf(releasesOf([shipment('a', 'staging', '1', { state: 'failed' }), shipment('b', 'staging', '2')])[0])).toBe('done')
  })
})

describe('awaitingYes', () => {
  it("counts each stage's latest shipment waiting on your yes, once", () => {
    const rs = releasesOf([
      shipment('a', 'prod', '1', { state: 'waiting_person' }),
      shipment('b', 'prod', '2', { state: 'waiting_person' }),
      shipment('c', 'publish', '3', { state: 'waiting_person', tickets: ['t2'] }),
      shipment('d', 'main', '4', { tickets: ['t2'] }),
    ])
    expect(awaitingYes(rs).map((s) => s.id).sort()).toEqual(['b', 'c'])
  })
})

describe('byDay', () => {
  it('groups by the local day of their last change, the latest day first', () => {
    const days = byDay([shipment('a', 'x', '2026-10-30T10:00:00'), shipment('b', 'x', '2026-10-29T18:00:00'), shipment('c', 'x', '2026-10-30T08:00:00')])
    expect(days.map((d) => [d.day, d.shipments.map((s) => s.id)])).toEqual([['2026-10-30', ['a', 'c']], ['2026-10-29', ['b']]])
  })
})
