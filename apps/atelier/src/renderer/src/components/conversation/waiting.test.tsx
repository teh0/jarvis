// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render } from '@testing-library/react'
import { chatOf, reduceChat } from '../../../../shared/chat'
import { sendNow, Waiting } from './waiting'

afterEach(cleanup)

const sent = (uuid: string, text: string, images: string[] = []) => ({
  type: 'user',
  uuid,
  queued: true,
  message: { role: 'user', content: [{ type: 'text', text }, ...images.map((data) => ({ type: 'image', source: { type: 'base64', media_type: 'image/png', data } }))] },
})

describe('what waits above the box', () => {
  it('shows nothing when nothing waits', () => {
    const { container } = render(<Waiting s={chatOf([])} />)
    expect(container.textContent).toBe('')
  })

  it('stacks the messages in the order sent, their images small, and says I read them at my next step', () => {
    const s = chatOf([{ type: 'jarvis', event: 'busy' }, sent('a', 'first'), sent('b', 'second', ['AAAA'])])
    const { container } = render(<Waiting s={s} chat={{ key: 'k', cwd: '/p' }} />)
    expect([...container.querySelectorAll('.flex-1.truncate')].map((x) => x.textContent)).toEqual(['first', 'second'])
    expect(container.querySelectorAll('img')).toHaveLength(1)
    expect(container.querySelector('[title="Je les lis à ma prochaine étape"]')).not.toBeNull()
  })

  it('lets a read one go', () => {
    const s = chatOf([{ type: 'jarvis', event: 'busy' }, sent('a', 'first')])
    const { container, rerender } = render(<Waiting s={s} />)
    expect(container.textContent).toContain('En attente')
    reduceChat(s, { type: 'command_lifecycle', command_uuid: 'a', state: 'started' })
    rerender(<Waiting s={{ ...s }} />)
    expect(container.querySelectorAll('.stream-in')).toHaveLength(0)
  })

  it('says what it waits behind — the command running — and reads you now, the command left running in the background', () => {
    const moved: [string, string | undefined][] = []
    Object.assign(window, { atelier: { chat: { background: async (key: string, id?: string) => (moved.push([key, id]), true), stop: async () => undefined } } })
    const s = chatOf([
      { type: 'jarvis', event: 'busy' },
      { type: 'assistant', uuid: 'r', message: { role: 'assistant', content: [{ type: 'tool_use', id: 'run', name: 'Bash', input: { command: 'pnpm test', description: 'Lancer les tests' } }] } },
      sent('a', 'tu en es où ?'),
    ])
    const { getByText } = render(<Waiting s={s} chat={{ key: 'k', cwd: '/p' }} />)
    getByText('En attente · Lancer les tests')
    fireEvent.click(getByText('Envoyer maintenant'))
    expect(moved).toEqual([['k', 'run']])
  })

  it('sends now as Claude Code does: a command goes on in the background, a subagent is left as it is, anything else is cut', () => {
    const did: string[] = []
    Object.assign(window, { atelier: { chat: { background: async (_k: string, id?: string) => (did.push(`background ${id}`), true), stop: async () => void did.push('stop') } } })
    const call = (id: string, name: string, input: object) => ({ type: 'assistant', uuid: id, message: { role: 'assistant', content: [{ type: 'tool_use', id, name, input }] } })
    sendNow('k', chatOf([{ type: 'jarvis', event: 'busy' }, call('run', 'Bash', { command: 'pnpm test' })]))
    sendNow('k', chatOf([{ type: 'jarvis', event: 'busy' }, call('sub', 'Agent', { description: 'Lire', prompt: 'x' })]))
    sendNow('k', chatOf([{ type: 'jarvis', event: 'busy' }, { type: 'assistant', uuid: 'w', message: { role: 'assistant', content: [{ type: 'text', text: 'Petite histoire…' }] } }]))
    expect(did).toEqual(['background run', 'stop'])
  })
})
