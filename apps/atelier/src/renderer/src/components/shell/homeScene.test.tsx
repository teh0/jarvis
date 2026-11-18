// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { HomeData, HomeMission } from '../../../../shared/home'
import { t } from '../../../../shared/i18n'
import { HomeScene } from './homeScene'

afterEach(cleanup)
// No main process here: the plan is not read.
beforeEach(() => void Object.assign(window, { atelier: {} }))

const NOW = new Date(2026, 10, 18, 10, 0).getTime()
const PROJECTS = [
  { path: '/p/ritmo', name: 'Ritmo' },
  { path: '/p/basta', name: 'Basta' },
]
const mission = (over: Partial<HomeMission>): HomeMission => ({ id: 'm', project: '/p/ritmo', projectName: 'Ritmo', session: 's', title: '', status: 'running', shipped: 1, total: 3, current: '', step: '', state: '', tokens: 0, cost: 0, ...over })
const empty: HomeData = { tickets: [], missions: [], waiting: [], discussions: [], activity: {}, tokens: {} }
const busy: HomeData = {
  ...empty,
  missions: [mission({ id: 'm1', session: 's1', title: 'Onboarding' }), mission({ id: 'm2', session: 's2', title: 'Paiement', project: '/p/basta', projectName: 'Basta' })],
  waiting: [{ kind: 'demo', mission: 'm2', project: '/p/basta', session: 's2', label: 'Paiement', projectName: 'Basta', detail: "Teste l'essai gratuit" }],
}

const home = (data: HomeData | null, projects = PROJECTS): { onOpen: ReturnType<typeof vi.fn>; onProject: ReturnType<typeof vi.fn>; onAddProject: ReturnType<typeof vi.fn> } => {
  const fns = { onOpen: vi.fn(), onProject: vi.fn(), onAddProject: vi.fn() }
  render(<HomeScene home={data} talks={[]} projects={projects} you="Theo" now={NOW} {...fns} />)
  return fns
}

describe('the home scene', () => {
  it('greets you by name and says the day in one sentence', () => {
    home(busy)
    expect(screen.getByRole('heading', { name: 'Bonjour Theo' })).toBeTruthy()
    expect(screen.getByText("Une chose t'attend, je travaille sur une autre.")).toBeTruthy()
  })

  it('opens what waits on you in one click, and a mission from its row', () => {
    const { onOpen } = home(busy)
    fireEvent.click(screen.getByRole('button', { name: /Teste l'essai gratuit/ }))
    expect(onOpen).toHaveBeenCalledWith('/p/basta', 's2')
    fireEvent.click(screen.getByRole('button', { name: /Onboarding/ }))
    expect(onOpen).toHaveBeenCalledWith('/p/ritmo', 's1')
  })

  it('keeps a calm day inviting: the sentence that asks where to start, your projects to open, adding one', () => {
    const { onProject, onAddProject } = home(empty)
    expect(screen.getByText(t('shell.recap.say.calm'))).toBeTruthy()
    expect(screen.queryByText(t('shell.recap.waiting'))).toBeNull()
    expect(screen.queryByText(t('shell.recap.missions'))).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /Basta/ }))
    expect(onProject).toHaveBeenCalledWith('/p/basta')
    fireEvent.click(screen.getByRole('button', { name: new RegExp(t('shell.addProject')) }))
    expect(onAddProject).toHaveBeenCalledTimes(1)
  })

  it('asks for a first project when there is none', () => {
    home(empty, [])
    expect(screen.getByText(t('shell.recap.say.first'))).toBeTruthy()
    expect(screen.getByRole('button', { name: new RegExp(t('shell.addProject')) })).toBeTruthy()
  })

  it('draws nothing but its ground while Home is not read yet', () => {
    home(null)
    expect(screen.queryByRole('heading')).toBeNull()
  })
})
