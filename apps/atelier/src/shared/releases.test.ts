import { describe, expect, it } from 'vitest'
import { awaitingShipments, releaseCells, type ReleaseGate, type ReleaseStage, type ShipmentState, type ShipmentWithTickets } from './releases.js'

const stage = (part: string, position: number, key: string, gate: ReleaseGate = 'auto', more: Partial<ReleaseStage> = {}): ReleaseStage => ({
  project: '/p', part, position, key, label: key, gate, irreversible: 0, retired: 0, updated_at: '', ...more,
})

let clock = 0
/** A shipment, each one later than the one before. */
const ship = (part: string, stageKey: string, state: ShipmentState, tickets: string[], more: Partial<ShipmentWithTickets> = {}): ShipmentWithTickets => {
  clock += 1
  const at = `2026-10-22T10:00:${String(clock).padStart(2, '0')}Z`
  return {
    id: `s${clock}`, project: '/p', part, stage: stageKey, state, ref: '', rollout: null, proof: '', links: [], retries: null,
    session: 'brain', run: null, started_at: at, updated_at: at, ended_at: null, tickets, ...more,
  }
}
const states = (r: ReturnType<typeof releaseCells>, ticket: string, part: string): Record<string, string> =>
  Object.fromEntries(r.cells.find((c) => c.ticket === ticket && c.part === part)!.cells.map((c) => [c.stage, c.state]))

describe('where a ticket is on its way', () => {
  it('a simple project: its branch merged on main is everything', () => {
    const r = releaseCells([stage('App', 1, 'main')], [ship('App', 'main', 'done', ['T1'], { proof: 'merged' })])
    expect(r.cells).toEqual([{ ticket: 'T1', part: 'App', cells: [{ stage: 'main', state: 'done', shipment: expect.any(String), rollout: null, ref: '' }], reached: 'main', atLast: true }])
    expect(r.summary.shipped).toEqual(['T1'])
  })

  it('staging then prod behind the person: waiting for a yes is not shipped', () => {
    const stages = [stage('API', 1, 'staging'), stage('API', 2, 'prod', 'person')]
    const r = releaseCells(stages, [ship('API', 'staging', 'done', ['T1']), ship('API', 'prod', 'waiting_person', ['T1'])])
    expect(states(r, 'T1', 'API')).toEqual({ staging: 'done', prod: 'waiting_person' })
    expect(r.cells[0].reached).toBe('staging')
    expect(r.summary).toMatchObject({ waitingPerson: 1, shipped: [] })
  })

  it('several parts with their own stages: shipped once at the end of each part it touches', () => {
    const stages = [stage('API', 1, 'prod'), stage('iOS', 1, 'testflight'), stage('iOS', 2, 'store', 'external')]
    const r = releaseCells(stages, [ship('API', 'prod', 'done', ['T1', 'T2']), ship('iOS', 'testflight', 'done', ['T1'])])
    expect(r.cells.map((c) => [c.ticket, c.part, c.atLast])).toEqual([['T1', 'API', true], ['T1', 'iOS', false], ['T2', 'API', true]])
    expect(states(r, 'T1', 'iOS')).toEqual({ testflight: 'done', store: 'todo' })
    expect(r.summary.shipped).toEqual(['T2'])
  })

  it('one shipment carrying several tickets counts once', () => {
    const r = releaseCells([stage('API', 1, 'prod')], [ship('API', 'prod', 'running', ['T1', 'T2', 'T3'])], ['T1', 'T2'])
    expect(r.cells.map((c) => c.ticket)).toEqual(['T1', 'T2'])
    expect(r.summary.running).toBe(1)
  })

  it('waiting on the person and on the outside are told apart', () => {
    const stages = [stage('API', 1, 'prod', 'person'), stage('iOS', 1, 'store', 'external')]
    const r = releaseCells(stages, [ship('API', 'prod', 'waiting_person', ['T1']), ship('iOS', 'store', 'waiting_external', ['T1', 'T2'])])
    expect(r.summary).toMatchObject({ waitingPerson: 1, waitingExternal: 1, running: 0 })
  })

  it('a failure then its retry: the retry is what the cell says', () => {
    const failed = ship('API', 'prod', 'failed', ['T1'])
    const stages = [stage('API', 1, 'prod')]
    expect(states(releaseCells(stages, [failed]), 'T1', 'API')).toEqual({ prod: 'failed' })
    const retry = ship('API', 'prod', 'done', ['T1'], { retries: failed.id, proof: 'ok' })
    const r = releaseCells(stages, [retry, failed])
    expect(r.cells[0].cells[0]).toMatchObject({ state: 'done', shipment: retry.id })
    expect(r.summary.failed).toBe(0)
  })

  it('a rollback takes back only the tickets it carries', () => {
    const stages = [stage('API', 1, 'staging'), stage('API', 2, 'prod')]
    const r = releaseCells(stages, [
      ship('API', 'staging', 'done', ['T1', 'T2']),
      ship('API', 'prod', 'done', ['T1', 'T2']),
      ship('API', 'prod', 'rolled_back', ['T2']),
    ])
    expect(states(r, 'T1', 'API').prod).toBe('done')
    expect(states(r, 'T2', 'API').prod).toBe('rolled_back')
    expect(r.cells.find((c) => c.ticket === 'T2')!.reached).toBe('staging')
    expect(r.summary.shipped).toEqual(['T1'])
  })

  it('ties on the last change are settled by the start', () => {
    const a = ship('API', 'prod', 'done', ['T1'], { started_at: '1', updated_at: '5' })
    const b = ship('API', 'prod', 'rolled_back', ['T1'], { started_at: '2', updated_at: '5' })
    expect(states(releaseCells([stage('API', 1, 'prod')], [a, b]), 'T1', 'API').prod).toBe('rolled_back')
  })

  it('a partial rollout is done, not yet everyone', () => {
    const stages = [stage('Android', 1, 'play')]
    const partial = releaseCells(stages, [ship('Android', 'play', 'done', ['T1'], { rollout: 10 })])
    expect(partial.cells[0]).toMatchObject({ reached: 'play', atLast: false, cells: [{ state: 'done', rollout: 10 }] })
    const full = releaseCells(stages, [ship('Android', 'play', 'done', ['T1'], { rollout: 100 })])
    expect(full.cells[0].atLast).toBe(true)
  })

  it('an irreversible stage reads like any other', () => {
    const stages = [stage('DB', 1, 'migrate', 'person', { irreversible: 1 })]
    const r = releaseCells(stages, [ship('DB', 'migrate', 'done', ['T1'])])
    expect(r.cells[0]).toMatchObject({ reached: 'migrate', atLast: true })
  })

  it('an intermediate prod then the final one: shipped only at the final', () => {
    const stages = [stage('Web', 1, 'beta'), stage('Web', 2, 'prod')]
    const r = releaseCells(stages, [ship('Web', 'beta', 'done', ['T1'])])
    expect(r.cells[0]).toMatchObject({ reached: 'beta', atLast: false })
    expect(states(r, 'T1', 'Web')).toEqual({ beta: 'done', prod: 'todo' })
  })

  it('a retired stage stays in the history of the tickets that reached it, and nowhere else', () => {
    const stages = [stage('API', 1, 'preprod', 'auto', { retired: 1 }), stage('API', 2, 'prod')]
    const r = releaseCells(stages, [ship('API', 'preprod', 'done', ['T1']), ship('API', 'prod', 'done', ['T1', 'T2'])])
    expect(states(r, 'T1', 'API')).toEqual({ preprod: 'done', prod: 'done' })
    expect(states(r, 'T2', 'API')).toEqual({ prod: 'done' })
    expect(r.summary.shipped).toEqual(['T1', 'T2'])
  })
})

describe('the shipments still waiting on the yes', () => {
  const open = (): boolean => false
  it('drops one a later shipment to the same stage passed, with one of its tickets', () => {
    const asked = ship('API', 'prod', 'waiting_person', ['a', 'b'])
    const shipped = ship('API', 'prod', 'done', ['a'])
    expect(awaitingShipments([asked, shipped], open)).toEqual([])
  })

  it('keeps one whose stage nothing passed since, or only with other tickets or elsewhere', () => {
    const asked = ship('API', 'prod', 'waiting_person', ['a'])
    const others = [ship('API', 'prod', 'done', ['z']), ship('Web', 'prod', 'done', ['a']), ship('API', 'staging', 'done', ['a'])]
    expect(awaitingShipments([asked, ...others], open)).toEqual([asked])
  })

  it('drops one whose tickets are all shipped or dropped, renamed parts and all', () => {
    const asked = ship('SDKs', 'publish', 'waiting_person', ['a', 'b'])
    expect(awaitingShipments([asked], (x) => x === 'a' || x === 'b')).toEqual([])
    expect(awaitingShipments([asked], (x) => x === 'a')).toEqual([asked])
  })
})
