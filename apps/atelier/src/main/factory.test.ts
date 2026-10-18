import { describe, expect, it } from 'vitest'
import { SILENT_AFTER, STALL_AFTER, stalled, answersOf, factoryCost, movesOf, overBudget, wakeAction, wakeMessage, type FactoryTicket } from './factory.js'

const now = Date.parse('2026-10-18T12:00:00Z')
const ago = (ms: number): string => new Date(now - ms).toISOString()
const ticket = (o: Partial<FactoryTicket>): FactoryTicket => ({
  id: 't1',
  number: 1,
  title: 'Login',
  life_state: 'working',
  life_note: '',
  life_at: ago(1000),
  origin_seen: '',
  alive: true,
  active_at: 0,
  ...o,
})

describe('the factory’s moves', () => {
  it('reports a ticket at test or waiting, once per move', () => {
    const t = ticket({ life_state: 'to_test', life_note: 'Demo passed.' })
    expect(movesOf([t], now)).toEqual([{ id: 't1', number: 1, title: 'Login', state: 'to_test', note: 'Demo passed.', silent: false, at: t.life_at }])
    expect(movesOf([{ ...t, origin_seen: t.life_at ?? '' }], now)).toEqual([])
    expect(movesOf([ticket({ life_state: 'waiting' })], now)).toHaveLength(1)
  })

  it('leaves out a ticket at work, ready, or never started', () => {
    expect(movesOf([ticket({}), ticket({ life_state: 'ready' }), ticket({ life_state: '', life_at: null })], now)).toEqual([])
  })

  it('reports a working ticket whose session stopped long enough ago as silent', () => {
    expect(movesOf([ticket({ alive: false, life_at: ago(SILENT_AFTER - 1000) })], now)).toEqual([])
    expect(movesOf([ticket({ alive: true, life_at: ago(SILENT_AFTER * 2) })], now)).toEqual([])
    const [m] = movesOf([ticket({ alive: false, life_at: ago(SILENT_AFTER) })], now)
    expect(m.silent).toBe(true)
  })

  it('leaves out an idle ticket whose subagents still write in the background', () => {
    const idle = ticket({ alive: false, life_at: ago(SILENT_AFTER * 3) })
    expect(movesOf([{ ...idle, active_at: now - 2 * 60_000 }], now)).toEqual([])
    expect(movesOf([{ ...idle, active_at: now - SILENT_AFTER }], now)).toHaveLength(1)
  })
})

describe('the factory’s budget', () => {
  it('pauses once the cost reaches the budget', () => {
    expect(overBudget(49.99, 50)).toBe(false)
    expect(overBudget(50, 50)).toBe(true)
  })
  it('counts each session once', () => {
    expect(factoryCost(['a', 'b', 'a', ''], (s) => (s === 'a' ? 1.5 : 2))).toBe(3.5)
  })
})

describe('the wake', () => {
  it('lists each move, then the routine', () => {
    const text = wakeMessage([
      { id: 'a', number: 3, title: 'Login', state: 'to_test', note: 'Ready to test.', silent: false, at: '' },
      { id: 'b', number: 4, title: 'Feed', state: 'waiting', note: '', silent: false, at: '' },
      { id: 'c', number: 5, title: 'Profile', state: 'working', note: 'x', silent: true, at: '' },
    ])
    expect(text).toBe(
      [
        'Ticket n°3 « Login » is now to_test: Ready to test.',
        'Ticket n°4 « Feed » is now waiting.',
        'Ticket n°5 « Profile » has gone silent: its session stopped without saying where it stands.',
        '',
        'Follow your wake routine.',
      ].join('\n'),
    )
  })

  it('brings back the person’s answers first, several in one wake', () => {
    expect(wakeMessage([], [{ question: 'Stripe ou RevenueCat ?', answer: 'RevenueCat' }, { question: 'Quel nom ?', answer: 'Ritmo' }])).toBe(
      [
        'The person answered your question « Stripe ou RevenueCat ? »: RevenueCat',
        'The person answered your question « Quel nom ? »: Ritmo',
        '',
        'Follow your wake routine.',
      ].join('\n'),
    )
  })

  it('splits a round’s answer by question, as the screen writes it', () => {
    const reply = 'Paiement — Stripe ou RevenueCat ?\nRéponse : RevenueCat\n\nNom — Quel nom ?\nRéponse : Ritmo\n\nsur deux paragraphes'
    expect(answersOf(['Stripe ou RevenueCat ?', 'Quel nom ?'], reply)).toEqual([
      { question: 'Stripe ou RevenueCat ?', answer: 'RevenueCat' },
      { question: 'Quel nom ?', answer: 'Ritmo\n\nsur deux paragraphes' },
    ])
    expect(answersOf(['Quel nom ?'], 'Ritmo')).toEqual([{ question: 'Quel nom ?', answer: 'Ritmo' }])
  })

  it('joins a working site manager, restarts an idle one, opens one that stopped', () => {
    expect(wakeAction(true, true)).toBe('send')
    expect(wakeAction(true, false)).toBe('restart')
    expect(wakeAction(false, false)).toBe('open')
  })
})

describe('stalled', () => {
  const now = Date.parse('2026-10-18T20:00:00Z')
  it('wakes when nothing works and nothing moved for a quarter of an hour', () => {
    expect(stalled(['to_test', 'ready'], false, now - STALL_AFTER, now)).toBe(true)
  })
  it('lets a working ticket, a busy site manager or a recent event be', () => {
    expect(stalled(['working', 'to_test'], false, 0, now)).toBe(false)
    expect(stalled(['to_test'], true, 0, now)).toBe(false)
    expect(stalled(['to_test'], false, now - 60_000, now)).toBe(false)
  })
})
