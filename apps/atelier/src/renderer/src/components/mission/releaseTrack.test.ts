import { describe, expect, it } from 'vitest'
import type { ReleaseStage, ShipmentWithTickets } from '../../../../shared/releases'
import { latestAt, releasesOf, trackOf } from './releaseTrack'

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
