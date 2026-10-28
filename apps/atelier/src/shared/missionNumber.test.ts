import { describe, expect, it } from 'vitest'
import { missionTicketNumber, missionTicketTag } from './missionNumber.js'

const ticket = (id: string, created_at: string, number: number | null, status = 'upcoming') => ({ id, created_at, number, status })

describe('missionTicketNumber', () => {
  it('numbers a mission\'s tickets from 1, in the order they were created', () => {
    const n = missionTicketNumber({ tickets: [ticket('c', '2026-10-28 10:02', 57), ticket('a', '2026-10-28 10:00', 55), ticket('b', '2026-10-28 10:01', 56)] })
    expect([n.get('a'), n.get('b'), n.get('c')]).toEqual([1, 2, 3])
  })

  it('breaks a tie on the creation time by the global number, then the id', () => {
    const n = missionTicketNumber({ tickets: [ticket('y', '2026-10-28 10:00', 9), ticket('x', '2026-10-28 10:00', 8), ticket('w', '2026-10-28 10:00', null)] })
    expect([n.get('x'), n.get('y'), n.get('w')]).toEqual([1, 2, 3])
  })

  it('keeps a dropped ticket\'s number and never shifts the others when a state changes', () => {
    const before = missionTicketNumber({ tickets: [ticket('a', '1', 1), ticket('b', '2', 2), ticket('c', '3', 3)] })
    const after = missionTicketNumber({ tickets: [ticket('c', '3', 3, 'shipped'), ticket('a', '1', 1, 'running'), ticket('b', '2', 2, 'dropped')] })
    expect([...after]).toEqual([...before].sort())
    expect(after.get('b')).toBe(2)
  })

  it('gives nothing for a mission without tickets', () => {
    expect(missionTicketNumber({ tickets: [] }).size).toBe(0)
  })
})

describe('missionTicketTag', () => {
  it('writes the number as « #3 », nothing for a ticket outside the mission', () => {
    const m = { tickets: [ticket('a', '1', 55), ticket('b', '2', 56)] }
    expect(missionTicketTag(m, 'b')).toBe('#2')
    expect(missionTicketTag(m, 'z')).toBe('')
  })
})
