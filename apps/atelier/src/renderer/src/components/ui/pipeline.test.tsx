// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render } from '@testing-library/react'
import { Pipeline, type PipelineNode } from './pipeline'
import { GitCommitFill, RocketLaunchFill } from './icons'

afterEach(cleanup)

const nodes: PipelineNode[] = [
  { id: 'main', label: 'Fusion dans main', state: 'done', icon: GitCommitFill, status: '10:58', proof: '12 tests passés' },
  { id: 'staging', label: 'Staging', state: 'running', icon: GitCommitFill, status: 'en cours · 2 min' },
  { id: 'prod', label: 'Production', state: 'waiting', icon: RocketLaunchFill, status: 'ton oui', action: <button type="button">Me le demander</button> },
  { id: 'store', label: 'App Store', state: 'todo', icon: RocketLaunchFill },
]

describe('Pipeline', () => {
  it('draws each stage in its state, joined by a line green once the stage before passed', () => {
    const { container, getByText } = render(<Pipeline nodes={nodes} label="Les étapes" />)
    const stages = [...container.querySelectorAll('li')] as HTMLElement[]
    expect(stages.map((li) => li.dataset.state)).toEqual(['done', 'running', 'waiting', 'todo'])
    // A line out of every stage but the last.
    const lines = [...container.querySelectorAll('li > span[aria-hidden]')] as HTMLElement[]
    expect(lines.map((l) => l.hasAttribute('data-done'))).toEqual([true, false, false])
    // Flat discs. At work: the release's colour with its sweep; to come: dashed.
    const discs = [...container.querySelectorAll('li .size-10')] as HTMLElement[]
    for (const d of discs) expect(d.className).not.toMatch(/relief|shadow/)
    expect(discs[1].className).toContain('skin-sweep')
    expect(discs[1].dataset.skin).toBe('release')
    expect(discs[3].className).toContain('border-dashed')
    expect(getByText('12 tests passés')).toBeTruthy()
    expect(getByText('Me le demander')).toBeTruthy()
    expect(container.querySelector('[style*="color"], [style*="background"]')).toBeNull()
  })

  it('opens a stage on a click when asked, the chosen one pressed, its detail under it alone', () => {
    const onSelect = vi.fn()
    const withDetail = nodes.map((n) => ({ ...n, detail: <p>détail {n.id}</p> }))
    const { getAllByRole, queryByText } = render(<Pipeline nodes={withDetail} label="Les étapes" selected="staging" onSelect={onSelect} />)
    expect(queryByText('détail staging')).toBeTruthy()
    expect(queryByText('détail main')).toBeNull()
    const buttons = getAllByRole('button').filter((b) => b.hasAttribute('aria-pressed'))
    expect(buttons.map((b) => b.getAttribute('aria-pressed'))).toEqual(['false', 'true', 'false', 'false'])
    fireEvent.click(buttons[0])
    expect(onSelect).toHaveBeenCalledWith('main')
  })
})
