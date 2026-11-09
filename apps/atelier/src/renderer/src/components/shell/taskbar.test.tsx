// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import { Taskbar } from './taskbar'
import type { Views } from './placeView'
import type { Place } from './place'

vi.mock('../../lib/plan', () => ({ usePlan: () => null, planName: () => '' }))
vi.mock('@/components/shell/player', () => ({ Player: () => null }))
vi.mock('@/components/shell/aiGauge', () => ({ AiGauge: () => null }))

afterEach(cleanup)

const v = { projects: [], talks: [{ session: 's1', title: 'Design' }, { session: 's2', title: 'Paiement' }], missionsOf: () => [] } as unknown as Views
const a: Place = { kind: 'channel', project: '/p', session: 's1' }
const b: Place = { kind: 'channel', project: '/p', session: 's2' }

const bar = (shown: Place[]): HTMLElement[] => {
  render(
    <Taskbar tabs={[a, b]} place={shown[0] ?? { kind: 'home' }} v={v} waiting={() => true} shown={(p) => shown.includes(p)} onShow={vi.fn()} onClose={vi.fn()} account={null} onSettings={vi.fn()} />,
  )
  return ['Design', 'Paiement'].map((title) => document.querySelector<HTMLElement>(`nav [title="${title}"]`)!)
}

describe('Taskbar', () => {
  it('blinks the tab of a conversation waiting on you while you are elsewhere, never the one on screen', () => {
    const [first, second] = bar([a])
    expect(first.className).not.toContain('anim-tab-calls')
    expect(second.className).toContain('anim-tab-calls')
  })
})
