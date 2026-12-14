// @vitest-environment happy-dom
// A run of work: its actions one per line, in order; a long run folded, the action going on kept in sight.
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render } from '@testing-library/react'
import type { ToolCall } from '../../../../shared/chat'
import type { Block, Ctx } from './blocks'
import { TurnWork } from './turnWork'

afterEach(cleanup)

const ctx: Ctx = { cwd: '/p', links: {}, chatKey: 'k', project: '/p' }
const bash = (id: string, command: string, description: string, status: ToolCall['status'] = 'done', result = ''): ToolCall => ({ id, name: 'Bash', input: { command, description }, status, result }) as ToolCall
const work = (calls: ToolCall[], live = false): Extract<Block, { kind: 'work' }> => ({ kind: 'work', id: 'w', items: [{ kind: 'tools', id: 'x', calls }], durationMs: 125_000, files: 0, live, since: 0 })

describe('a run of work', () => {
  it('a few actions: one line each, in order, in words — the command itself a click further', () => {
    const r = render(<TurnWork block={work([bash('a', 'railway variable set OPENAI_API_KEY', 'Ajouter la clé sur Railway'), bash('b', 'gh pr create', 'Ouvrir la PR', 'done', 'https://github.com/a/b/pull/17')])} ctx={ctx} />)
    expect(r.container.querySelector('[data-turn-work]')).toBeNull()
    expect(r.container.textContent!.indexOf('Ajouter la clé')).toBeLessThan(r.container.textContent!.indexOf('Ouvrir la PR'))
    expect(r.container.textContent).not.toContain('gh pr create')
    fireEvent.click(r.getByText('Ouvrir la PR'))
    expect(r.container.textContent).toContain('gh pr create')
  })

  const many = (status: ToolCall['status']): ToolCall[] => [1, 2, 3, 4, 5].map((n) => bash(`c${n}`, n === 3 ? 'gh pr create' : `step ${n}`, `Étape ${n}`, n === 5 ? status : 'done', n === 3 ? 'https://github.com/a/b/pull/17' : ''))

  it('a long run folds into one line that says what came out of it, and opens flat', () => {
    const r = render(<TurnWork block={work(many('done'))} ctx={ctx} />)
    const line = r.container.querySelector<HTMLElement>('[data-turn-work]')!
    expect(line.textContent).toContain('5 actions · PR #17')
    expect(r.queryByText('Étape 1')).toBeNull()
    fireEvent.click(line)
    expect(r.getByText('Étape 1')).toBeTruthy()
  })

  it('while I work, the action going on stays in sight under the fold', () => {
    const r = render(<TurnWork block={work(many('running'), true)} ctx={ctx} />)
    expect(r.container.querySelector('[data-turn-work]')!.textContent).toContain('4 actions')
    expect(r.getByText('Étape 5')).toBeTruthy()
    expect(r.queryByText('Étape 4')).toBeNull()
  })
})
