// @vitest-environment happy-dom
// A turn's folded line opens on its actions; while I work, only the action going on shows under it.
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render } from '@testing-library/react'
import type { ToolCall } from '../../../../shared/chat'
import type { Block, Ctx } from './blocks'
import { TurnWork } from './turnWork'

afterEach(cleanup)

const ctx: Ctx = { cwd: '/p', links: {}, chatKey: 'k', project: '/p' }
const bash = (id: string, command: string, description: string, status: ToolCall['status'] = 'done', result = ''): ToolCall => ({ id, name: 'Bash', input: { command, description }, status, result }) as ToolCall
const work = (calls: ToolCall[], live = false): Extract<Block, { kind: 'work' }> => ({ kind: 'work', id: 'w', items: [{ kind: 'tools', id: 'x', calls }], durationMs: 125_000, files: 0, live, since: 0 })

describe('a turn folded', () => {
  it('says what came out of its work in one line, and opens on one line per command, in words — the command itself a click further', () => {
    const r = render(<TurnWork block={work([bash('a', 'railway variable set OPENAI_API_KEY', 'Ajouter la clé sur Railway'), bash('b', 'gh pr create', 'Ouvrir la PR', 'done', 'https://github.com/a/b/pull/17')])} ctx={ctx} />)
    const line = r.container.querySelector<HTMLElement>('[data-turn-work]')!
    expect(line.textContent).toContain("J'ai travaillé 2 min 5 s · PR #17")
    expect(r.queryByText('Ouvrir la PR')).toBeNull()
    fireEvent.click(line)
    expect(r.getByText('Ajouter la clé sur Railway')).toBeTruthy()
    expect(r.container.textContent).not.toContain('gh pr create')
    fireEvent.click(r.getByText('Ouvrir la PR'))
    expect(r.container.textContent).toContain('gh pr create')
  })

  it('while I work, shows only the command going on', () => {
    const r = render(<TurnWork block={work([bash('a', 'git push', 'Envoyer la branche'), bash('b', 'gh pr checks 17 --watch', 'Attendre la CI', 'running')], true)} ctx={ctx} />)
    expect(r.container.querySelector('[data-turn-work]')!.textContent).toContain('Je travaille')
    expect(r.getByText('Attendre la CI')).toBeTruthy()
    expect(r.queryByText('Envoyer la branche')).toBeNull()
  })
})
