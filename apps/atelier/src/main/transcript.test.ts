import { mkdirSync, mkdtempSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { claudeProjectDir, fillPoints, lastActivity, lastText, spellsIn, sumUsage, windowSizeOf } from './transcript.js'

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

describe('lastText', () => {
  const l = (o: unknown): string => JSON.stringify(o)
  it("returns the main session's last text message, whole", () => {
    const raw = [
      l({ type: 'assistant', message: { id: 'a', content: [{ type: 'text', text: 'Je commence.' }] } }),
      l({ type: 'assistant', isSidechain: true, message: { id: 's', content: [{ type: 'text', text: 'sous-agent' }] } }),
      l({ type: 'assistant', message: { id: 'b', content: [{ type: 'text', text: 'Fait.' }] } }),
      l({ type: 'assistant', message: { id: 'b', content: [{ type: 'text', text: 'Leçon: x' }] } }),
      l({ type: 'assistant', message: { id: 'c', content: [{ type: 'tool_use', name: 'Bash' }] } }),
      l({ type: 'assistant', isSidechain: true, message: { id: 't', content: [{ type: 'text', text: 'plus tard' }] } }),
      'pas du json "assistant" "text"',
    ].join('\n')
    expect(lastText(raw)).toBe('Fait.\n\nLeçon: x')
    expect(lastText('')).toBeNull()
  })
})

describe('spellsIn: what a session cast, read from its transcript', () => {
  const use = (at: string, name: string, input: Record<string, unknown> = {}): string =>
    JSON.stringify({ type: 'assistant', timestamp: at, message: { content: [{ type: 'tool_use', id: at, name, input }] } })
  it('counts skills, Jarvis tools, commands and subagents by name, with the last use', () => {
    const raw = [
      use('2026-10-13T10:00:00Z', 'Skill', { skill: 'jarvis:ticket' }),
      use('2026-10-13T10:00:01Z', 'mcp__atelier__ticket_state', { state: 'working' }),
      use('2026-10-13T10:00:02Z', 'Bash', { command: 'flutter test' }),
      use('2026-10-13T10:00:03Z', 'Bash', { command: 'git log' }),
      use('2026-10-13T10:00:04Z', 'Agent', { description: 'Relecture' }),
      use('2026-10-13T10:00:05Z', 'mcp__atelier__ticket_state', { state: 'to_test' }),
      '{"type":"user"}',
      'not json',
    ].join('\n')
    const s = spellsIn(raw)
    expect(s.get('skill:ticket')).toEqual({ count: 1, last: '2026-10-13T10:00:00Z' })
    expect(s.get('ticket_state')).toEqual({ count: 2, last: '2026-10-13T10:00:05Z' })
    expect(s.get('Bash')?.count).toBe(2)
    expect(s.get('Agent')?.count).toBe(1)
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

describe('fillPoints: the main session\'s window over time', () => {
  const turn = (at: string, n: number, sidechain = false): string =>
    JSON.stringify({ type: 'assistant', timestamp: at, isSidechain: sidechain, message: { usage: { input_tokens: 1, cache_read_input_tokens: n - 1 } } })
  it('one point per change, subagents and repeated lines left out', () => {
    const raw = [turn('t1', 100), turn('t1', 100), turn('t2', 900, true), turn('t3', 150), 'pas du json', turn('t4', 80)].join('\n')
    expect(fillPoints(raw)).toEqual([
      { at: 't1', filled: 100 },
      { at: 't3', filled: 150 },
      { at: 't4', filled: 80 },
    ])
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
