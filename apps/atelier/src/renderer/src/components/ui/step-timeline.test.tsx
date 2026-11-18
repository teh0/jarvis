// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render } from '@testing-library/react'
import { t } from '../../../../shared/i18n'
import type { TimelineStage } from '../../../../shared/stepTimeline'
import { StepTimeline } from './step-timeline'

afterEach(cleanup)

const stages: TimelineStage[] = [
  { id: 'repo', title: 'Le dépôt', state: 'done', steps: [{ id: 'repo/read', title: 'La lecture', state: 'done' }, { id: 'repo/ok', title: 'Ce que j’ai compris', state: 'done', human: true }] },
  {
    id: 'tech',
    title: 'La technique',
    state: 'current',
    steps: [
      { id: 'tech/parts', title: 'Les parties', state: 'done' },
      { id: 'tech/layers', title: 'L’organisation du code', state: 'current', items: [{ label: 'App iOS', state: 'done' }, { label: 'Serveur IA', state: 'current' }] },
      { id: 'tech/ok', title: 'Ta validation', state: 'todo', human: true },
    ],
  },
  { id: 'rules', title: 'Tester et livrer', state: 'todo', steps: [{ id: 'rules/a', title: 'Les comptes', state: 'todo' }] },
]

describe('StepTimeline', () => {
  it('folds the finished stage into its line and count, opens the one at work, keeps those to come folded', () => {
    const { getByRole, queryByText, container } = render(<StepTimeline stages={stages} label="steps" title="La mise en place" />)
    expect(container.textContent).toContain('3/6')
    expect(getByRole('button', { name: /Le dépôt/ }).getAttribute('aria-expanded')).toBe('false')
    expect(getByRole('button', { name: /Le dépôt/ }).textContent).toContain('2/2')
    expect(queryByText('La lecture')).toBeNull()
    expect(getByRole('button', { name: /La technique/ }).getAttribute('aria-expanded')).toBe('true')
    expect(queryByText('Les comptes')).toBeNull()
    // A click reopens a finished stage.
    fireEvent.click(getByRole('button', { name: /Le dépôt/ }))
    expect(queryByText('La lecture')).not.toBeNull()
  })

  it('draws the step at work as a card: its items as chips, what I do now, amber only when a question waits', () => {
    const { container, getByText, rerender } = render(<StepTimeline stages={stages} label="steps" now="Je lis le dépôt du serveur…" />)
    const card = container.querySelector('.step-tl-card')!
    expect(card.textContent).toContain('L’organisation du code')
    expect([...card.querySelectorAll('.step-tl-chip')].map((c) => `${c.textContent}:${c.getAttribute('data-state')}`)).toEqual(['App iOS:done', 'Serveur IA:current'])
    expect(getByText('Je lis le dépôt du serveur…').className).toContain('shimmer-text')
    expect(card.hasAttribute('data-waiting')).toBe(false)
    expect(container.textContent).not.toContain(t('stepTimeline.waiting'))
    rerender(<StepTimeline stages={stages} label="steps" waiting />)
    expect(container.querySelector('.step-tl-card')!.hasAttribute('data-waiting')).toBe(true)
    expect(container.textContent).toContain(t('stepTimeline.waiting'))
  })

  it('marks a person’s steps, and only theirs', () => {
    const { getAllByRole } = render(<StepTimeline stages={stages} label="steps" />)
    // the stage at work is open: its person's step is there, the finished stage's is folded away
    expect(getAllByRole('img', { name: t('stepTimeline.human') })).toHaveLength(1)
  })

  it('opens every stage of a workflow described, a step clicked showing its card and detail', () => {
    const onSelect = vi.fn()
    const { getByRole, getByText, rerender, container } = render(<StepTimeline stages={stages} label="steps" map onSelect={onSelect} detail={(id) => <p>detail of {id}</p>} />)
    expect(getByText('La lecture')).toBeTruthy()
    expect(getByText('Les comptes')).toBeTruthy()
    expect(container.querySelector('.step-tl-card')).toBeNull()
    expect(container.textContent).not.toContain('3/6')
    fireEvent.click(getByRole('button', { name: /Les comptes/ }))
    expect(onSelect).toHaveBeenCalledWith('rules/a')
    rerender(<StepTimeline stages={stages} label="steps" map selected="rules/a" onSelect={onSelect} detail={(id) => <p>detail of {id}</p>} />)
    expect(getByText('detail of rules/a')).toBeTruthy()
  })
})
