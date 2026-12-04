// A turn's work folded in one line (Theo, 2026-12-04: « ça devient très verbeux visuellement »): its words, its counts, where it stands.
import { describe, expect, it } from 'vitest'
import { chatOf, type ChatRecord, type ToolCall } from '../../../../shared/chat'
import { actionsOf, turnSummary, looksSummary, type WorkItem } from './turnModel'
import { blocksOf } from './blocks'

const call = (id: string, name: string, input: Record<string, unknown> = {}, status: ToolCall['status'] = 'done'): ToolCall => ({ id, name, input, status, result: '' }) as ToolCall
const tools = (id: string, ...calls: ToolCall[]): WorkItem => ({ kind: 'tools', id, calls })

describe('the folded line of a turn', () => {
  it('says how long I worked, the commands and the files changed', () => {
    const calls = [call('a', 'Bash'), call('b', 'Bash'), call('c', 'Read'), call('d', 'Edit')]
    expect(turnSummary({ calls, files: 3, durationMs: 4 * 60_000, live: false })).toEqual({ head: "J'ai travaillé 4 min · 2 commandes · 3 fichiers modifiés", failed: '' })
  })

  it('says what only looked when nothing else was done, and what failed apart', () => {
    const calls = [call('a', 'Read'), call('b', 'Read'), call('c', 'Grep', {}, 'error')]
    expect(turnSummary({ calls, files: 0, durationMs: 12_000, live: false })).toEqual({ head: "J'ai travaillé 12 s · 2 fichiers lus · 1 recherche", failed: '1 en échec' })
  })

  it('while I work, says it without a time', () => {
    expect(turnSummary({ calls: [call('a', 'Bash', {}, 'running')], files: 0, durationMs: 0, live: true }).head).toBe('Je travaille · 1 commande')
  })
})

describe('the detail of a turn', () => {
  it('folds the reads in a row into one line, merges the thoughts in a row, keeps each command', () => {
    const items: WorkItem[] = [
      { kind: 'thinking', id: 't1', text: 'un', seconds: 3 },
      { kind: 'thinking', id: 't2', text: 'deux', seconds: 4 },
      tools('x', call('r1', 'Read', { file_path: '/p/a.ts' }), call('r2', 'Grep', { pattern: 'foo' }), call('b1', 'Bash', { command: 'pnpm test' }), call('r3', 'Read')),
    ]
    const actions = actionsOf(items)
    expect(actions.map((a) => a.kind)).toEqual(['thinking', 'looks', 'call', 'call'])
    expect(actions[0]).toMatchObject({ item: { text: 'un\n\ndeux', seconds: 7 } })
    expect(actions[1].kind === 'looks' && looksSummary(actions[1].calls)).toBe('1 fichier lu · 1 recherche')
  })
})

const at = (n: number): string => new Date(Date.UTC(2026, 11, 4, 13, 0, n)).toISOString()
const said = (uuid: string, n: number, text: string): ChatRecord => ({ type: 'assistant', uuid, timestamp: at(n), message: { content: [{ type: 'text', text }] } })
const ran = (uuid: string, n: number, id: string): ChatRecord[] => [
  { type: 'assistant', uuid, timestamp: at(n), message: { content: [{ type: 'tool_use', id, name: 'Bash', input: { command: `echo ${id}` } }] } },
  { type: 'user', uuid: `${uuid}r`, timestamp: at(n), message: { content: [{ type: 'tool_result', tool_use_id: id, content: 'ok' }] } },
]

describe('a turn in the stream', () => {
  const records: ChatRecord[] = [
    { type: 'user', uuid: 'u', timestamp: at(0), message: { role: 'user', content: 'Mets en prod' } },
    said('a1', 1, 'Je regarde.'),
    ...ran('c1', 2, 'b1'),
    said('a2', 3, 'Clé ajoutée.'),
    ...ran('c2', 4, 'b2'),
    said('a3', 60, 'La PR attend sa CI.'),
  ]

  it('keeps my words and folds all its work in one block, where its last action came', () => {
    const blocks = blocksOf(chatOf(records), '/p')
    expect(blocks.map((b) => (b.kind === 'item' ? b.item.kind : b.kind))).toEqual(['you', 'ai', 'ai', 'work', 'ai'])
    expect(blocks[3]).toMatchObject({ kind: 'work', durationMs: 60_000, live: false })
    expect(blocks[3].kind === 'work' && blocks[3].items.flatMap((x) => (x.kind === 'tools' ? x.calls.map((c) => c.id) : []))).toEqual(['b1', 'b2'])
  })

  it('begins a turn again where I woke on my own (a background task came back)', () => {
    const woke: ChatRecord = { type: 'user', uuid: 'n', timestamp: at(100), message: { content: '<task-notification><task-id>x</task-id><status>completed</status></task-notification>' } }
    const blocks = blocksOf(chatOf([...records, woke, said('a4', 101, 'CI verte.'), ...ran('c3', 102, 'b3'), said('a5', 103, 'Fusionné.')]), '/p')
    expect(blocks.filter((b) => b.kind === 'work')).toHaveLength(2)
  })

  it('while I work, its block is live', () => {
    const s = chatOf(records.slice(0, -1))
    s.busy = true
    expect(blocksOf(s, '/p').find((b) => b.kind === 'work')).toMatchObject({ live: true })
  })
})
