// @vitest-environment happy-dom
// A long conversation streaming: only its tail draws again (Theo, 2026-11-09: « ça freeze de plus en plus quand j'ajoute
// une image ou un message »). Counts the lines drawn while 60 pieces of text stream in, a reply lands, then a message
// with an image — the 500 lines above never draw again.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render } from '@testing-library/react'
import { chatOf, reduceChat, type ChatRecord, type ChatState } from '../../../../shared/chat'
import type { Ctx } from './blocks'

/** Each line of the thread (BlockLine) and of the team view (TeamLine) asks one of these once per drawing. */
const drawn = vi.hoisted(() => ({ lines: 0, team: 0 }))
vi.mock('@/components/conversation/members', async (original) => {
  const m = await original<typeof import('./members')>()
  return { ...m, useAuthorName: (a: Parameters<typeof m.useAuthorName>[0]) => (drawn.lines++, m.useAuthorName(a)) }
})
vi.mock('@/components/conversation/agents', async (original) => {
  const m = await original<typeof import('./agents')>()
  return { ...m, useAgentModel: (...a: Parameters<typeof m.useAgentModel>) => (drawn.team++, m.useAgentModel(...a)) }
})

const { Stream } = await import('./stream')
const { TeamStream } = await import('./teamView')

afterEach(cleanup)
beforeEach(() => {
  ;(window as unknown as { atelier: unknown }).atelier = { chat: {} }
  drawn.lines = 0
  drawn.team = 0
})

const PNG = `data:image/png;base64,${'iVBORw0KGgo'.repeat(200)}`
const at = (n: number): string => new Date(Date.UTC(2026, 10, 9, 8, 0, 0) + n * 20_000).toISOString()

/** A conversation of `turns` turns: your words (an image now and then), my thought, my reads and edits, my answer in Markdown, a subagent sometimes. */
function longConversation(turns: number): ChatRecord[] {
  const out: ChatRecord[] = []
  let n = 0
  for (let k = 0; k < turns; k++) {
    const content: unknown[] = [{ type: 'text', text: `Question ${k} : peux-tu regarder **ça** ?` }]
    if (k % 6 === 0) content.push({ type: 'image', source: { type: 'base64', media_type: 'image/png', data: PNG.slice(22) } })
    out.push({ type: 'user', uuid: `u${k}`, timestamp: at(n++), message: { role: 'user', content } })
    out.push({ type: 'assistant', uuid: `t${k}`, timestamp: at(n++), message: { model: 'claude-opus-5-5', content: [{ type: 'thinking', thinking: `Je réfléchis ${k}` }] } })
    out.push({ type: 'assistant', uuid: `c${k}`, timestamp: at(n++), message: { content: [{ type: 'text', text: `Je lis le fichier ${k}.` }, { type: 'tool_use', id: `r${k}`, name: 'Read', input: { file_path: `/p/src/f${k}.ts` } }, { type: 'tool_use', id: `e${k}`, name: 'Edit', input: { file_path: `/p/src/f${k}.ts`, old_string: 'a\nb\nc', new_string: 'a\nB\nc' } }] } })
    out.push({ type: 'user', uuid: `rr${k}`, timestamp: at(n++), message: { content: [{ type: 'tool_result', tool_use_id: `r${k}`, content: 'ok' }, { type: 'tool_result', tool_use_id: `e${k}`, content: 'ok' }] } })
    if (k % 10 === 0) {
      out.push({ type: 'assistant', uuid: `g${k}`, timestamp: at(n++), message: { content: [{ type: 'tool_use', id: `ag${k}`, name: 'Agent', input: { subagent_type: 'reviewer', description: `Relire ${k}`, prompt: 'Review it.' } }] } })
      out.push({ type: 'user', uuid: `gr${k}`, timestamp: at(n++), message: { content: [{ type: 'tool_result', tool_use_id: `ag${k}`, content: 'Status: done\n\nFor the person: Rien à reprendre.' }] } })
    }
    out.push({ type: 'assistant', uuid: `a${k}`, timestamp: at(n++), message: { content: [{ type: 'text', text: `## Fait ${k}\n\n- un point\n- un autre, avec \`du code\`\n\n| a | b |\n|---|---|\n| 1 | 2 |` }] } })
  }
  return out
}

const ctx: Ctx = { cwd: '/p', links: {}, chatKey: 'k', project: '/p' }
const delta = (text: string): ChatRecord => ({ type: 'stream_event', event: { type: 'content_block_delta', delta: { type: 'text_delta', text } } })

/**
 * The conversation drawn as useChat hands it: one state, reduced into in place, drawn again after each record. Returns
 * the lines drawn by each step, after the first drawing.
 */
function stream(view: 'thread' | 'team', s: ChatState): { step: (r: ChatRecord) => number; lines: () => number } {
  const known = new Set(s.items.map((i) => i.id))
  const count = (): number => (view === 'thread' ? drawn.lines : drawn.team)
  const draw = (): React.JSX.Element => (view === 'thread' ? <Stream s={s} known={known} ctx={ctx} /> : <TeamStream s={s} ctx={ctx} jump={null} />)
  const r = render(draw())
  return {
    lines: count,
    step: (record) => {
      const before = count()
      reduceChat(s, record)
      act(() => r.rerender(draw()))
      return count() - before
    },
  }
}

describe('a long conversation as it streams', () => {
  it('in the thread: a piece of text, a reply landing, a message with an image draw only the tail', () => {
    const s = chatOf(longConversation(100))
    s.busy = true
    const t0 = performance.now()
    const view = stream('thread', s)
    const first = view.lines()
    expect(first).toBeGreaterThan(500)
    const t1 = performance.now()
    let streamed = 0
    for (let k = 0; k < 60; k++) streamed += view.step(delta(`mot${k} `))
    const t2 = performance.now()
    const landed = view.step({ type: 'assistant', uuid: 'final', timestamp: at(9000), message: { content: [{ type: 'text', text: 'mot0 mot1 et la suite.' }] } })
    const sent = view.step({ type: 'user', uuid: 'img', timestamp: at(9001), message: { content: [{ type: 'text', text: 'Et ça ?' }, { type: 'image', source: { type: 'base64', media_type: 'image/png', data: PNG.slice(22) } }] } })
    console.info(`[thread] ${first} lines first (${Math.round(t1 - t0)} ms); 60 deltas: ${streamed} lines (${Math.round(t2 - t1)} ms); reply landed: ${landed}; image sent: ${sent}`)
    // The line being written only, each time; then the reply that takes its place (and the run of work above it, no
    // longer the one going on), then your new message (and the line before it, whose run now closes) and my live line
    // under it, « Je réfléchis » (live.tsx).
    expect(streamed).toBeLessThanOrEqual(62)
    expect(landed).toBeLessThanOrEqual(4)
    expect(sent).toBeLessThanOrEqual(5)
  })

  it('in the team view: the same, the messages above never drawn again', () => {
    const s = chatOf(longConversation(100))
    s.busy = true
    const view = stream('team', s)
    const first = view.lines()
    expect(first).toBeGreaterThan(200)
    let streamed = 0
    for (let k = 0; k < 60; k++) streamed += view.step(delta(`mot${k} `))
    const landed = view.step({ type: 'assistant', uuid: 'final', timestamp: at(9000), message: { content: [{ type: 'text', text: 'La suite.' }] } })
    const sent = view.step({ type: 'user', uuid: 'img', timestamp: at(9001), message: { content: [{ type: 'text', text: 'Et ça ?' }, { type: 'image', source: { type: 'base64', media_type: 'image/png', data: PNG.slice(22) } }] } })
    console.info(`[team] ${first} lines first; 60 deltas: ${streamed} lines; reply landed: ${landed}; image sent: ${sent}`)
    expect(streamed).toBe(0)
    expect(landed).toBeLessThanOrEqual(2)
    expect(sent).toBeLessThanOrEqual(2)
  })

  it('a call answered deep in the thread draws its own line again, not the others', () => {
    const records = longConversation(100)
    // The last turn's read left running: its answer comes now.
    const last = records.findLastIndex((r) => r.uuid === 'rr99')
    records.splice(last, 1)
    const s = chatOf(records)
    const view = stream('thread', s)
    const answered = view.step({ type: 'user', uuid: 'rr99', timestamp: at(8000), message: { content: [{ type: 'tool_result', tool_use_id: 'r99', content: 'ok' }, { type: 'tool_result', tool_use_id: 'e99', content: 'ok' }] } })
    expect(answered).toBeGreaterThan(0)
    expect(answered).toBeLessThanOrEqual(3)
  })

  it("a subagent's work growing draws its line again, not the others", () => {
    const records = longConversation(100)
    records.push({ type: 'assistant', uuid: 'late', timestamp: at(8000), message: { content: [{ type: 'tool_use', id: 'late-agent', name: 'Agent', input: { subagent_type: 'implementer', description: 'Coder la suite' } }] } })
    const s = chatOf(records)
    s.busy = true
    const view = stream('thread', s)
    const grew = view.step({ type: 'assistant', uuid: 'inside', parent_tool_use_id: 'late-agent', timestamp: at(8001), message: { content: [{ type: 'tool_use', id: 'inner', name: 'Read', input: { file_path: '/p/x.ts' } }] } })
    expect(grew).toBeGreaterThan(0)
    expect(grew).toBeLessThanOrEqual(2)
  })
})
