import { describe, expect, it } from 'vitest'
import { asksOf, asksUser, ticketsAsking } from './asks.js'

const ticket = (status: string, wait_kind = '', wait_text = '') => ({ status, wait_kind, wait_text }) as Parameters<typeof asksUser>[0]

describe('asksUser', () => {
  it('asks the user for a test or a question it waits on', () => {
    expect(asksUser(ticket('waiting', 'test'), 0)).toBe(true)
    expect(asksUser(ticket('waiting', 'question'), 0)).toBe(true)
  })

  it('asks for a release only while a shipment of its mission waits on the user\'s yes', () => {
    expect(asksUser(ticket('waiting', 'release', 'livré à la fin de la mission'), 0)).toBe(false)
    expect(asksUser(ticket('waiting', 'release'), 1)).toBe(true)
  })

  it('asks nothing when it waits on nothing named, unless it wrote the user a sentence', () => {
    expect(asksUser(ticket('waiting'), 0)).toBe(false)
    expect(asksUser(ticket('waiting', '', 'Lequel des deux écrans ?'), 0)).toBe(true)
  })

  it('asks nothing when it is not waiting: ready, at work, shipped', () => {
    for (const s of ['ready', 'running', 'shipped', 'upcoming', 'dropped', '']) expect(asksUser(ticket(s, 'test'), 1)).toBe(false)
  })
})

describe('ticketsAsking', () => {
  it('keeps a mission\'s tickets that ask, with its pending gates', () => {
    const a = { id: 'a', ...ticket('waiting', 'release') }
    const b = { id: 'b', ...ticket('waiting', 'test') }
    const c = { id: 'c', ...ticket('ready') }
    expect(ticketsAsking({ tickets: [a, b, c] }).map((x) => x.id)).toEqual(['b'])
    expect(ticketsAsking({ tickets: [a, b, c], gates: 1 }).map((x) => x.id)).toEqual(['a', 'b'])
  })
})

describe('what a mission asks, once per ask', () => {
  const t = (id: string, wait_text: string, wait_kind = 'question') => ({ id, status: 'waiting', wait_kind, wait_text }) as never
  it('counts the same words on several tickets once, and different ones apart', () => {
    const m = { tickets: [t('a', 'Dis-moi quand les builds sont passés.'), t('b', 'Dis-moi quand les builds sont passés. '), t('c', 'À toi de tester', 'test')] }
    expect(asksOf(m).map((g) => g.tickets.length)).toEqual([2, 1])
  })
  it('keeps a wait with no words its ticket own', () => {
    expect(asksOf({ tickets: [t('a', '', 'test'), t('b', '', 'test')] })).toHaveLength(2)
  })
})
