// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import { chatOf, reduceChat } from '../../../../shared/chat'
import { Waiting } from './waiting'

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
    const { container } = render(<Waiting s={s} onInterrupt={() => undefined} />)
    expect([...container.querySelectorAll('.truncate')].map((x) => x.textContent)).toEqual(['first', 'second'])
    expect(container.querySelectorAll('img')).toHaveLength(1)
    expect(container.textContent).toContain('Je les lis à ma prochaine étape')
  })

  it('lets a read one go', () => {
    const s = chatOf([{ type: 'jarvis', event: 'busy' }, sent('a', 'first')])
    const { container, rerender } = render(<Waiting s={s} />)
    expect(container.textContent).toContain('Je le lis à ma prochaine étape')
    reduceChat(s, { type: 'command_lifecycle', command_uuid: 'a', state: 'started' })
    rerender(<Waiting s={{ ...s }} />)
    expect(container.textContent).not.toContain('prochaine étape')
  })
})
