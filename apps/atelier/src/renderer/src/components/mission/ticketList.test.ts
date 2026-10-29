// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import type { MissionView } from '../../../../shared/entities'
import { ticketOrder } from './ticketList'

/** A mission's tickets, numbered in the order given; only what the list reads of them. */
const mission = (tickets: { id: string; status: string; wait_kind?: string; wait_text?: string }[], gates = 0): MissionView =>
  ({
    gates,
    tickets: tickets.map((x, k) => ({ wait_kind: '', wait_text: '', number: k + 1, created_at: `2026-10-29 10:0${k}`, ...x })),
  }) as unknown as MissionView

describe("a mission's ticket list", () => {
  it('groups to do, in progress, ready, shipped, dropped — what asks you something first in progress', () => {
    const m = mission([
      { id: 'dropped', status: 'dropped' },
      { id: 'shipped', status: 'shipped' },
      { id: 'ready', status: 'ready' },
      { id: 'running', status: 'running' },
      { id: 'asks', status: 'waiting', wait_kind: 'test' },
      { id: 'todo', status: 'upcoming' },
    ])
    expect(ticketOrder(m).map((x) => x.id)).toEqual(['todo', 'asks', 'running', 'ready', 'shipped', 'dropped'])
  })

  it('puts a ticket that waits but asks nothing — a release held for later — with the ready ones', () => {
    const held = mission([
      { id: 'running', status: 'running' },
      { id: 'held', status: 'waiting', wait_kind: 'release' },
      { id: 'shipped', status: 'shipped' },
    ])
    expect(ticketOrder(held).map((x) => x.id)).toEqual(['running', 'held', 'shipped'])
    // A shipment of the mission waiting on your yes: the same release wait asks you, first in progress.
    expect(ticketOrder({ ...held, gates: 1 }).map((x) => x.id)).toEqual(['held', 'running', 'shipped'])
  })
})
