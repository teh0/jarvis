// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import { Taskbar } from './taskbar'
import type { Views } from './placeView'
import type { Place } from './place'
import type { Tab } from './tabs'

const kept = (place: Place): Tab => ({ place, kept: true, pinned: false, seen: 0 })

vi.mock('../../lib/plan', () => ({ usePlan: () => null, planName: () => '' }))
vi.mock('@/components/shell/player', () => ({ Player: () => null }))
vi.mock('@/components/shell/aiGauge', () => ({ AiGauge: () => null }))
vi.mock('@/components/project/projectSquare', () => ({ ProjectSquare: () => null }))

afterEach(cleanup)

const v = { projects: [], talks: [{ session: 's1', title: 'Design' }, { session: 's2', title: 'Paiement' }], missionsOf: () => [] } as unknown as Views
const a: Place = { kind: 'channel', project: '/p', session: 's1' }
const b: Place = { kind: 'channel', project: '/p', session: 's2' }

const bar = (shown: Place[]): HTMLElement[] => {
  render(
    <Taskbar tabs={[a, b].map(kept)} place={shown[0] ?? { kind: 'home' }} v={v} waiting={() => true} shown={(p) => shown.includes(p)} onShow={vi.fn()} onClose={vi.fn()} onKeep={vi.fn()} onPin={vi.fn()} onSweep={vi.fn()} account={null} onSettings={vi.fn()} />,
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

describe('what each tab says', () => {
  const views = {
    projects: [{ path: '/aso', name: 'aso-trendy' }],
    talks: [{ session: 'd1', title: 'Design refonte' }],
    home: { missions: [{ session: 'm1', title: 'Jauge de l’IA' }] },
    missionsOf: () => null,
  } as unknown as Views
  const tabs: Place[] = [
    { kind: 'list', project: '/aso', of: 'discussions' },
    { kind: 'list', project: '/aso', of: 'missions' },
    { kind: 'overview', project: '/aso' },
    { kind: 'tool', project: '/aso', tool: 'secrets' },
    { kind: 'channel', project: '/aso', session: 'd1' },
    // A mission of a project folded in the sidebar: its title from Home's missions.
    { kind: 'channel', project: '/aso', session: 'm1' },
    // A discussion not named yet.
    { kind: 'channel', project: '/aso', session: 'fresh' },
  ]

  it('names a project’s page by the page and its project, a conversation by its title, never « Sans titre »', () => {
    render(<Taskbar tabs={tabs.map(kept)} place={{ kind: 'home' }} v={views} waiting={() => false} shown={() => false} onShow={vi.fn()} onClose={vi.fn()} onKeep={vi.fn()} onPin={vi.fn()} onSweep={vi.fn()} account={null} onSettings={vi.fn()} />)
    const named = [...document.querySelectorAll('nav button[title]')].filter((b) => b.getAttribute('title') !== 'Fermer')
    expect(named.map((b) => b.getAttribute('title'))).toEqual([
      'Discussions · aso-trendy',
      'Missions · aso-trendy',
      'Aperçu · aso-trendy',
      'Secrets · aso-trendy',
      'Design refonte · aso-trendy',
      'Jauge de l’IA · aso-trendy',
      'Nouvelle discussion · aso-trendy',
    ])
    // The page first, then its project; a conversation by its title alone.
    expect(named.map((b) => b.textContent)).toEqual(['Discussionsaso-trendy', 'Missionsaso-trendy', 'Aperçuaso-trendy', 'Secretsaso-trendy', 'Design refonte', 'Jauge de l’IA', 'Nouvelle discussion'])
  })
})
