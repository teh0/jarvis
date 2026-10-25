import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { agentTranscriptOf, lastAssistantText, parseHandBack } from './handBack.js'

const line = (o: unknown): string => JSON.stringify(o)
const assistant = (id: string, blocks: unknown[]): string => line({ type: 'assistant', message: { id, content: blocks } })

describe('the Status line of a hand-back', () => {
  it('reads done, failed and asks, whatever the case', () => {
    expect(parseHandBack('Status: failed\nProof: x').status).toBe('failed')
    expect(parseHandBack('Status: DONE\nCommit: b3e1b98').status).toBe('done')
    expect(parseHandBack('  Status: asks — the person decides').status).toBe('asks')
  })

  it("reads a builder's line, listed and in capitals, and a bold one", () => {
    expect(parseHandBack('- Status: DONE\n- Commit: 6640046').status).toBe('done')
    expect(parseHandBack('- Status: DONE_WITH_CONCERNS\n- Commit: e8ad63c').status).toBe('done')
    expect(parseHandBack('- Status: BLOCKED\n- The plan\'s cause does not hold').status).toBe('failed')
    expect(parseHandBack('- Status: NEEDS_CONTEXT').status).toBe('asks')
    expect(parseHandBack('**Status:** done\n\nBoth PRs are accepted.').status).toBe('done')
  })

  it('finds it below a first line, and gives null without one', () => {
    expect(parseHandBack('## Review (round 2)\nStatus: done (Accepted)').status).toBe('done')
    expect(parseHandBack('The Task 2 builder is running; I will pick up when it reports.').status).toBeNull()
    expect(parseHandBack('').status).toBeNull()
  })
})

describe('the last thing an agent said', () => {
  it('joins the blocks of the last message, written on separate lines', () => {
    const jsonl = [
      line({ type: 'user', message: { content: 'Ticket 5: APP-33' } }),
      assistant('m1', [{ type: 'text', text: 'Reading the plan.' }]),
      assistant('m2', [{ type: 'thinking', thinking: 'hmm' }]),
      assistant('m2', [{ type: 'text', text: 'Status: done' }]),
      assistant('m2', [{ type: 'text', text: 'Proof: npm test 5/5' }]),
    ].join('\n')
    expect(lastAssistantText(jsonl)).toBe('Status: done\nProof: npm test 5/5')
  })

  it('skips a damaged line and an empty file', () => {
    expect(lastAssistantText('{not json\n' + assistant('m', [{ type: 'text', text: 'ok' }]))).toBe('ok')
    expect(lastAssistantText('')).toBe('')
  })
})

describe('the transcript of the agent a call started', () => {
  it('is named by the meta file that carries the call', () => {
    const dir = mkdtempSync(join(tmpdir(), 'subagents-'))
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, 'agent-a1.meta.json'), JSON.stringify({ toolUseId: 'toolu_1' }))
    writeFileSync(join(dir, 'agent-a1.jsonl'), assistant('m', [{ type: 'text', text: 'Status: done' }]))
    writeFileSync(join(dir, 'agent-a2.meta.json'), JSON.stringify({ toolUseId: 'toolu_2' }))
    expect(agentTranscriptOf(dir, 'toolu_1')).toBe(join(dir, 'agent-a1.jsonl'))
    // Its meta file is there, its transcript not yet.
    expect(agentTranscriptOf(dir, 'toolu_2')).toBeNull()
    expect(agentTranscriptOf(dir, 'toolu_9')).toBeNull()
    expect(agentTranscriptOf(join(dir, 'missing'), 'toolu_1')).toBeNull()
  })
})
