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
  // Each titled by its conversation, then what it says of it: it waits on you.
  return ['Design', 'Paiement'].map((title) => document.querySelector<HTMLElement>(`nav [title="${title} · T'attend"]`)!)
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

describe('the sign of each tab', () => {
  const mission = (session: string, status: string, shipped: number, total: number) => ({ session, title: session, status, state: '', shipped, total })
  const views = {
    projects: [],
    talks: [
      { session: 'busy', title: 'Réflexion', state: 'working' },
      { session: 'said', title: 'Réponse', state: '' },
      { session: 'calm', title: 'Calme', state: '' },
    ],
    home: { missions: [mission('run', 'running', 3, 5), mission('rest', 'paused', 1, 4), mission('end', 'done', 5, 5), mission('talked', 'discussion', 0, 0)] },
    missionsOf: () => null,
  } as unknown as Views
  const at = (session: string): Place => ({ kind: 'channel', project: '/p', session })
  const sessions = ['ask', 'busy', 'said', 'calm', 'run', 'rest', 'end', 'talked']
  const draw = (extra: { pinned?: boolean; shown?: string[] } = {}): Record<string, HTMLElement> => {
    const tabs = sessions.map((s): Tab => ({ ...kept(at(s)), pinned: !!extra.pinned, ...(s === 'said' && { unseen: true as const }) }))
    render(
      <Taskbar
        tabs={tabs}
        place={{ kind: 'home' }}
        v={views}
        waiting={(p) => 'session' in p && p.session === 'ask'}
        shown={(p) => 'session' in p && (extra.shown ?? []).includes(p.session)}
        onShow={vi.fn()}
        onClose={vi.fn()}
        onKeep={vi.fn()}
        onPin={vi.fn()}
        onSweep={vi.fn()}
        account={null}
        onSettings={vi.fn()}
      />,
    )
    const buttons = [...document.querySelectorAll<HTMLElement>('nav button[title]')].filter((b) => b.getAttribute('title') !== 'Fermer')
    return Object.fromEntries(sessions.map((s, i) => [s, buttons[i]]))
  }

  it('shows the red dot of what waits on you, a ring turning for what works, the accent dot and the strong ink for a new answer', () => {
    const tab = draw()
    expect(tab.ask.querySelector('[aria-label="T\'attend"]')).not.toBeNull()
    expect(tab.busy.querySelector('[data-slot="progress-ring"][data-turning]')).not.toBeNull()
    expect(tab.busy.title).toBe('Réflexion · Je travaille…')
    expect(tab.said.querySelector('[data-sign="unseen"]')).not.toBeNull()
    expect(tab.said.className).toContain('text-strong')
    expect(tab.said.title).toBe('Réponse · Nouvelle réponse')
    expect(tab.calm.querySelector('[data-slot="progress-ring"], [data-sign]')).toBeNull()
    expect(tab.calm.className).not.toContain('text-strong')
  })

  it('puts out a new answer once its tab is shown', () => {
    const tab = draw({ shown: ['said'] })
    expect(tab.said.querySelector('[data-sign="unseen"]')).toBeNull()
    expect(tab.said.title).toBe('Réponse')
  })

  it('tells a mission’s state: its ring turning at work, frozen at rest, its check once done, its icon while talked; its count after its name', () => {
    const tab = draw()
    expect(tab.run.querySelector('[data-slot="progress-ring"][data-turning]')).not.toBeNull()
    expect(tab.run.title).toBe('run · Mission en cours · 3 tickets livrés sur 5')
    expect(tab.run.textContent).toContain('3/5')
    const rest = tab.rest.querySelector('[data-slot="progress-ring"]')
    expect(rest).not.toBeNull()
    expect(rest!.hasAttribute('data-turning')).toBe(false)
    expect(tab.rest.title).toContain('En pause')
    expect(tab.end.querySelector('[data-sign="done"]')).not.toBeNull()
    expect(tab.end.title).toContain('Mission livrée')
    expect(tab.talked.querySelector('[data-slot="progress-ring"], [data-sign]')).toBeNull()
    expect(tab.talked.textContent).not.toContain('/')
  })

  it('shows the same signs on pinned tabs, their icon alone', () => {
    const tab = draw({ pinned: true })
    expect(tab.busy.querySelector('[data-turning]')).not.toBeNull()
    expect(tab.said.querySelector('[data-sign="unseen"]')).not.toBeNull()
    expect(tab.end.querySelector('[data-sign="done"]')).not.toBeNull()
    expect(tab.run.textContent).toBe('')
  })
})
