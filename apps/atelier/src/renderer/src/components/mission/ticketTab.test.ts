import { describe, expect, it } from 'vitest'
import type { TicketRow } from '../../../../shared/entities'
import { ticketTab } from './ticketTab'

const at = (over: Partial<TicketRow>): Pick<TicketRow, 'status' | 'step' | 'wait_kind' | 'plan'> => ({ status: 'running', step: '', wait_kind: '', plan: '1. Le total', ...over })

describe('ticketTab', () => {
  it('opens a ticket not started, or dropped, on the ticket', () => {
    expect(ticketTab(at({ status: 'upcoming' }))).toBe('ticket')
    expect(ticketTab(at({ status: '' }))).toBe('ticket')
    expect(ticketTab(at({ status: 'dropped', step: 'code' }))).toBe('ticket')
  })

  it('opens the plan while it is planned, coded and reviewed — the ticket while there is no plan yet', () => {
    expect(ticketTab(at({ step: 'plan' }))).toBe('plan')
    expect(ticketTab(at({ step: 'code' }))).toBe('plan')
    expect(ticketTab(at({ step: 'review' }))).toBe('plan')
    expect(ticketTab(at({ step: 'plan', plan: '  ' }))).toBe('ticket')
  })

  it('opens the demo at its demo and while it waits for your test', () => {
    expect(ticketTab(at({ step: 'demo' }))).toBe('demo')
    expect(ticketTab(at({ status: 'waiting', step: 'test', wait_kind: 'test' }))).toBe('demo')
    expect(ticketTab(at({ status: 'waiting', step: 'review', wait_kind: 'test' }))).toBe('demo')
  })

  it('opens the release while it ships and once shipped', () => {
    expect(ticketTab(at({ step: 'release' }))).toBe('release')
    expect(ticketTab(at({ status: 'waiting', step: 'test', wait_kind: 'release' }))).toBe('release')
    expect(ticketTab(at({ status: 'shipped', step: 'release' }))).toBe('release')
  })

  it('opens a question where its step is, the ticket without a step', () => {
    expect(ticketTab(at({ status: 'waiting', step: 'code', wait_kind: 'question' }))).toBe('plan')
    expect(ticketTab(at({ status: 'waiting', step: '', wait_kind: 'question' }))).toBe('ticket')
    expect(ticketTab(at({ step: '' }))).toBe('ticket')
  })
})
