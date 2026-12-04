// @vitest-environment happy-dom
// My thought in the thread (Theo, 2026-12-04: « on voit très peu sa réflexion ») — visible while I think, in grey under my
// head, then folded into one line: its last sentence, its time.
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { act, cleanup, fireEvent, render } from '@testing-library/react'
import { newChat, reduceChat, type ChatRecord } from '../../../../shared/chat'
import type { Ctx } from './blocks'
import { Stream } from './stream'

afterEach(cleanup)
beforeEach(() => {
  ;(window as unknown as { atelier: unknown }).atelier = { chat: {} }
})

const ctx: Ctx = { cwd: '/p', links: {}, chatKey: 'k', project: '/p' }
const at = (x: number): string => new Date(Date.UTC(2026, 11, 4, 10, 0, x)).toISOString()
const ev = (event: Record<string, unknown>, x: number): ChatRecord => ({ type: 'stream_event', timestamp: at(x), event })
const THOUGHT = 'Le ticket parle du paiement, mais le bug vient du coupon : il est appliqué deux fois quand on revient en arrière. Je vérifie d’abord le test existant…'

describe('my thought, in the thread', () => {
  it('shows live in grey under my head, then folds into its last sentence and its time; a click opens all of it', async () => {
    const s = newChat()
    reduceChat(s, { type: 'user', uuid: 'u', timestamp: at(0), message: { role: 'user', content: 'Le coupon ?' } })
    reduceChat(s, { type: 'jarvis', event: 'busy' })
    reduceChat(s, ev({ type: 'message_start' }, 1))
    reduceChat(s, ev({ type: 'content_block_start', index: 0, content_block: { type: 'thinking', thinking: '' } }, 2))
    reduceChat(s, ev({ type: 'content_block_delta', index: 0, delta: { type: 'thinking_delta', thinking: THOUGHT } }, 3))
    const known = new Set(s.items.map((i) => i.id))
    const r = render(<Stream s={s} known={known} ctx={ctx} />)
    // Its words come out at the writing's pace: wait for them.
    await act(async () => new Promise((ok) => setTimeout(ok, 600)))
    const live = r.container.querySelector('.chat-prose[data-streaming]')
    expect(live?.className).toContain('text-muted')
    expect(live?.textContent).toContain('Le ticket parle du paiement')
    // Under my head, not yours: the second group.
    expect(r.container.querySelectorAll('.stream-group')).toHaveLength(2)
    expect(r.container.querySelectorAll('.stream-group')[1].contains(live)).toBe(true)

    reduceChat(s, { type: 'assistant', uuid: 't', timestamp: at(14), message: { model: 'claude-opus-5-5', content: [{ type: 'thinking', thinking: THOUGHT }] } })
    r.rerender(<Stream s={{ ...s }} known={known} ctx={ctx} />)
    expect(r.container.querySelector('.chat-prose[data-streaming]')).toBeNull()
    const row = r.container.querySelector<HTMLButtonElement>('button[data-state]')
    expect(row?.textContent).toBe('Je vérifie d’abord le test existant12 s')
    expect(r.container.textContent).not.toContain('Le ticket parle du paiement')
    fireEvent.click(row!)
    expect(r.container.textContent).toContain('Le ticket parle du paiement')
  })

  it('says « J’ai réfléchi » when no sentence reads out of the thought', () => {
    const s = newChat()
    reduceChat(s, { type: 'assistant', uuid: 't', message: { content: [{ type: 'thinking', thinking: '…' }] } })
    const r = render(<Stream s={s} known={new Set()} ctx={ctx} />)
    expect(r.container.querySelector('button[data-state]')?.textContent).toBe('J\'ai réfléchi')
  })
})
