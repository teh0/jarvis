// The live line at the end of my message (Theo, 2026-12-04: the band's face « fait doublon »): only what the thread doesn't already show.
import { describe, expect, it } from 'vitest'
import { chatOf, type ChatRecord, type ChatState, type ToolCall } from '../../../../shared/chat'
import { blocksOf, groupsOf } from './blocks'
import { liveOf } from './liveModel'

const at = (n: number): string => new Date(Date.UTC(2026, 11, 4, 13, 0, n)).toISOString()
const asked: ChatRecord = { type: 'user', uuid: 'u', timestamp: at(0), message: { role: 'user', content: 'Mets en prod' } }
const busy = (records: ChatRecord[] = [asked], more: Partial<ChatState> = {}): ChatState => ({ ...chatOf(records), busy: true, ...more })
const live = (s: ChatState, voice = ''): ReturnType<typeof liveOf> => liveOf(s, blocksOf(s, '/p'), voice)

describe('the live line', () => {
  it('says nothing at rest', () => expect(live(chatOf([asked]))).toBeNull())

  it('its turn over, says it waits on what it left running in the background, and since when', () => {
    const ci = { id: 'b1', description: 'Attendre la fin de la CI de la PR 19', since: 1000 }
    expect(live({ ...chatOf([asked]), background: [ci] })).toEqual({ kind: 'background', said: 'J’attends un résultat en fond', detail: 'Attendre la fin de la CI de la PR 19', since: 1000 })
    expect(live({ ...chatOf([asked]), background: [ci, { ...ci, id: 'b2', since: 500 }] })).toMatchObject({ said: 'J’attends 2 résultats en fond', detail: '', since: 500 })
  })

  it('before anything shows, says it thinks, since your words', () =>
    expect(live(busy())).toEqual({ kind: 'thinking', said: 'Je réfléchis', detail: '', since: Date.parse(at(0)) }))

  it('says nothing while words are written, a turn works or an agent runs: they show it', () => {
    expect(live(busy([asked], { streaming: 'Bon' }))).toBeNull()
    const ran: ChatRecord = { type: 'assistant', uuid: 'a', timestamp: at(1), message: { content: [{ type: 'tool_use', id: 'c1', name: 'Bash', input: { command: 'pnpm test' } }] } }
    expect(live(busy([asked, ran]))).toBeNull()
    const s = busy()
    const call: ToolCall = { id: 'g1', name: 'Agent', input: { subagent_type: 'jarvis:reviewer' }, status: 'running', result: '' }
    s.agents.set('g1', { kind: 'agent', id: 'g1', call, items: [], progress: null })
    expect(live(s)).toBeNull()
  })

  it('speaks in a subagent’s name in its thread, never of the background', () => {
    expect(live(busy(), 'le Relecteur')).toMatchObject({ said: 'Le Relecteur travaille' })
    expect(live({ ...chatOf([asked]), background: [{ id: 'b', description: 'x', since: 1 }] }, 'le Relecteur')).toBeNull()
  })

  it('opens my message as its head when you spoke last — one face, not two', () => {
    const s = busy()
    const blocks = blocksOf(s, '/p')
    const line = liveOf(s, blocks)
    if (line) blocks.push({ kind: 'live', id: 'live', live: line })
    const groups = groupsOf(blocks, null, '')
    expect(groups.map((g) => g.author.kind)).toEqual(['you', 'jarvis'])
    expect(groups.at(-1)?.blocks.map((b) => b.kind)).toEqual(['live'])
  })
})
