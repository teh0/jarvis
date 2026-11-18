// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render } from '@testing-library/react'
import type { MissionView } from '../../../../shared/entities'
import { t } from '../../../../shared/i18n'
import { HeadState } from './headState'

afterEach(cleanup)

/** A mission's tickets, numbered in the order given; only what the head reads of them. */
const mission = (tickets: { id: string; status: string; title?: string; wait_kind?: string }[]): MissionView =>
  ({
    id: 'm',
    status: 'running',
    gates: 0,
    runs: [],
    tickets: tickets.map((x, k) => ({ wait_kind: '', wait_text: '', title: `Ticket ${k + 1}`, number: k + 1, position: k + 1, created_at: `2026-11-1${k}`, ...x })),
  }) as unknown as MissionView

describe("a mission's head", () => {
  it('says its tickets shipped and, waiting on you, the verb that opens the ticket where it is answered', () => {
    const onTicket = vi.fn()
    const m = mission([{ id: 'a', status: 'shipped' }, { id: 'b', status: 'waiting', wait_kind: 'test', title: 'La jauge' }, { id: 'c', status: 'running' }])
    const { container, getByRole } = render(<HeadState mission={m} asking={false} onTicket={onTicket} onAnswer={() => undefined} />)
    expect(container.textContent).toContain(t('mission.shipped', { shipped: 1, total: 3 }))
    expect(container.textContent).toContain(t('mission.state.waiting'))
    fireEvent.click(getByRole('button', { name: new RegExp(t('overview.go.demo')) }))
    expect(onTicket).toHaveBeenCalledWith('b')
  })

  it("sends the brain's own question to the conversation's box", () => {
    const onAnswer = vi.fn()
    const { getByRole } = render(<HeadState mission={mission([{ id: 'a', status: 'running' }])} asking onTicket={() => undefined} onAnswer={onAnswer} />)
    fireEvent.click(getByRole('button', { name: new RegExp(t('overview.go.question')) }))
    expect(onAnswer).toHaveBeenCalled()
  })

  it('says it works, with no gesture, when nothing waits on you', () => {
    const { container, queryByRole } = render(<HeadState mission={mission([{ id: 'a', status: 'running' }])} asking={false} onTicket={() => undefined} onAnswer={() => undefined} />)
    expect(container.textContent).toContain(t('mission.state.running'))
    expect(queryByRole('button')).toBeNull()
  })
})
