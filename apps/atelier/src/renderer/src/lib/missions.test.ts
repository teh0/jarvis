import { describe, expect, it } from 'vitest'
import { groupOf, missionDetail, missionNow, missionWaits, shippedOf, type Mission } from './missions'

const ticket = (id: string, status: string, extra: object = {}): object => ({ id, status, created_at: `2026-11-0${id}T10:00:00Z`, number: null, title: `Ticket ${id}`, step: '', ...extra })
const mission = (tickets: object[], extra: object = {}): Mission => ({ id: 'm', title: 'Coupon', status: 'running', goal: 'Le but', brief: '', tickets, runs: [], state: '', ...extra }) as unknown as Mission

describe('a mission’s line in its list', () => {
  it('counts its tickets shipped, the dropped ones aside', () => {
    expect(shippedOf(mission([ticket('1', 'shipped'), ticket('2', 'running'), ticket('3', 'dropped')]))).toEqual({ shipped: 1, total: 2 })
  })

  it('says the ticket at work, its step, then how many shipped', () => {
    const m = mission([ticket('1', 'shipped'), ticket('2', 'running', { title: 'La démo', step: 'demo' }), ticket('3', 'upcoming')])
    expect(missionDetail(m, 'working')).toBe('#2 La démo · démo · 1/3 tickets')
  })

  it('says the ticket waiting on you first', () => {
    const m = mission([ticket('1', 'waiting', { title: 'Le paiement', wait_kind: 'test', step: 'test' }), ticket('2', 'running')])
    expect(missionDetail(m, 'waiting')).toBe('#1 Le paiement · ton test · 0/2 tickets')
  })

  it('says what shipped once done, and its brief before any ticket', () => {
    expect(missionDetail(mission([ticket('1', 'shipped'), ticket('2', 'shipped')], { status: 'done' }), 'done')).toBe('2/2 tickets livrés')
    expect(missionDetail(mission([], { brief: 'Payer en **centimes**.\n\n- un point' }), 'discussion')).toBe('Payer en centimes.')
  })
})

describe('what a mission is on now, on its card', () => {
  it('says the ticket and its step, without the count its ring says', () => {
    const m = mission([ticket('1', 'shipped'), ticket('2', 'running', { title: 'La démo', step: 'demo' })])
    expect(missionNow(m, 'working')).toBe('#2 La démo · démo')
  })

  it('says its brief when no ticket is on, nothing once done', () => {
    const m = mission([ticket('1', 'shipped'), ticket('2', 'upcoming')], { brief: 'Le thème sombre partout.' })
    expect(missionNow(m, 'paused')).toBe('Le thème sombre partout.')
    expect(missionDetail(m, 'paused')).toBe('1/2 tickets')
    expect(missionNow(mission([ticket('1', 'shipped')], { status: 'done' }), 'done')).toBe('')
  })
})

describe('a paused mission', () => {
  const asking = [ticket('1', 'waiting', { wait_kind: 'test' })]

  it('waits on no one: in the pause, its asks counted nowhere', () => {
    const paused = mission(asking, { status: 'paused', state: 'asks' })
    expect(groupOf(paused)).toBe('paused')
    expect(missionWaits(paused, () => 2)).toBe(0)
  })

  it('waits on you again once it goes on', () => {
    const running = mission(asking)
    expect(groupOf(running)).toBe('waiting')
    expect(missionWaits(running, () => 0)).toBe(1)
  })
})
