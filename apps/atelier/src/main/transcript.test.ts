import { appendFileSync, mkdirSync, mkdtempSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { claudeProjectDir, cutMidTurn, foldLines, lastActivity, sumUsage, windowSizeOf } from './transcript.js'

const line = (id: string, u: Record<string, number>): string =>
  JSON.stringify({ type: 'assistant', message: { id, usage: u } })

describe('sumUsage', () => {
  it('counts a message written over several lines once, and sorts each item', () => {
    const u = { input_tokens: 2, cache_creation_input_tokens: 100, cache_read_input_tokens: 5000, output_tokens: 30 }
    const raw = [
      line('m1', u),
      line('m1', u),
      line('m2', { input_tokens: 1, output_tokens: 10 }),
      JSON.stringify({ type: 'user', message: { usage: { input_tokens: 999 } } }),
      'pas du json',
    ].join('\n')
    expect(sumUsage(raw)).toEqual({ input: 3, cache: 100, cacheRead: 5000, output: 40 })
  })
})

describe('windowSizeOf: the context window a session has', () => {
  it('1 M for a model that has it natively, a "[1m]" name, or a turn past 200 k; 200 k otherwise', () => {
    expect(windowSizeOf(144_000, ['claude-opus-5-5'])).toBe(1_000_000)
    expect(windowSizeOf(50_000, ['claude-sonnet-4-5[1m]'])).toBe(1_000_000)
    expect(windowSizeOf(250_000, ['claude-sonnet-4-5'])).toBe(1_000_000)
    expect(windowSizeOf(50_000, ['claude-haiku-4-5-20251001'])).toBe(200_000)
  })
})

describe("a folder's sessions", () => {
  it('are filed as Claude Code names the folder', () => {
    expect(claudeProjectDir('/Users/t/.jarvis-dev/worktrees/basta/release-3').endsWith('/.claude/projects/-Users-t--jarvis-dev-worktrees-basta-release-3')).toBe(true)
  })
})

describe('lastActivity', () => {
  it('is the latest write of the session or of one of its subagents', () => {
    const home = mkdtempSync(join(tmpdir(), 'atelier-home-'))
    vi.stubEnv('HOME', home)
    const dir = join(home, '.claude', 'projects', '-p')
    mkdirSync(join(dir, 's1', 'subagents'), { recursive: true })
    writeFileSync(join(dir, 's1.jsonl'), '')
    writeFileSync(join(dir, 's1', 'subagents', 'a.jsonl'), '')
    utimesSync(join(dir, 's1.jsonl'), 1000, 1000)
    utimesSync(join(dir, 's1', 'subagents', 'a.jsonl'), 2000, 2000)
    expect(lastActivity('s1')).toBe(2_000_000)
    expect(lastActivity('none')).toBe(0)
    vi.unstubAllEnvs()
  })
})

describe('cutMidTurn', () => {
  it('says a conversation was cut when its last turn has no end: a tool call left without its result, a message unanswered', () => {
    const home = mkdtempSync(join(tmpdir(), 'atelier-cut-'))
    vi.stubEnv('HOME', home)
    const dir = join(home, '.claude', 'projects', '-cut')
    mkdirSync(dir, { recursive: true })
    const rec = (type: string, stop?: string): string => JSON.stringify({ type, message: { stop_reason: stop ?? null } })
    writeFileSync(join(dir, 'rest.jsonl'), [rec('user'), rec('assistant', 'end_turn'), JSON.stringify({ type: 'system' })].join('\n'))
    writeFileSync(join(dir, 'tool.jsonl'), [rec('user'), rec('assistant', 'tool_use')].join('\n'))
    writeFileSync(join(dir, 'asked.jsonl'), [rec('assistant', 'end_turn'), rec('user')].join('\n'))
    expect(cutMidTurn('rest')).toBe(false)
    expect(cutMidTurn('tool')).toBe(true)
    expect(cutMidTurn('asked')).toBe(true)
    vi.unstubAllEnvs()
  })
})

describe('foldLines', () => {
  it('reads each line once as the file grows, a line cut mid-write once it is whole, and a rewritten file from its start', () => {
    const p = join(mkdtempSync(join(tmpdir(), 'atelier-fold-')), 'a.jsonl')
    const seen: string[] = []
    const read = (): string[] => foldLines('test', p, () => [] as string[], (s, l) => void (s.push(l), seen.push(l)))
    writeFileSync(p, '{"n":1}\n{"n":2}\n')
    expect(read()).toEqual(['{"n":1}', '{"n":2}'])
    // Nothing new: nothing read again.
    expect(read()).toHaveLength(2)
    // A line being written waits for its end; a whole last line without its newline is taken, and not twice.
    appendFileSync(p, '{"n":3,"t":"é')
    expect(read()).toHaveLength(2)
    appendFileSync(p, 'té"}')
    expect(read().at(-1)).toBe('{"n":3,"t":"été"}')
    appendFileSync(p, '\n{"n":4}\n')
    expect(read()).toEqual(['{"n":1}', '{"n":2}', '{"n":3,"t":"été"}', '{"n":4}'])
    expect(seen).toHaveLength(4)
    // Rewritten shorter: from its start, in a fresh state.
    writeFileSync(p, '{"n":9}\n')
    expect(read()).toEqual(['{"n":9}'])
  })
})
