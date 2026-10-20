import { execFileSync } from 'node:child_process'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { eventOf, trailHookFile, trailOf } from './trail'

describe('the trail', () => {
  it('drops each call through the hook, and gives it back as an event, in order', () => {
    const folder = mkdtempSync(join(tmpdir(), 'trail-'))
    const hook = trailHookFile(folder)
    const call = (p: object): void => void execFileSync(hook, { input: JSON.stringify(p) })
    call({ tool_name: 'Read', tool_input: { file_path: '/repo/a.ts' }, tool_response: { type: 'text', file: { content: 'x'.repeat(10000) } } })
    call({
      tool_name: 'Edit',
      agent_id: 'abc',
      tool_input: { file_path: '/repo/a.ts', old_string: 'one', new_string: 'two' },
      tool_response: { filePath: '/repo/a.ts', structuredPatch: [{ oldStart: 3, oldLines: 1, newStart: 3, newLines: 1, lines: ['-one', '+two'] }] },
    })
    const trail = trailOf(folder)
    expect(trail.map((e) => [e.kind, e.file, e.agent])).toEqual([
      ['read', '/repo/a.ts', ''],
      ['edit', '/repo/a.ts', 'abc'],
    ])
    expect(trail[1].hunks?.[0].lines).toEqual(['-one', '+two'])
    // Digested once: read again, the same trail, no copies.
    expect(trailOf(folder)).toHaveLength(2)
  })

  it('reads a new file as all its lines coming in', () => {
    const e = eventOf({ tool_name: 'Write', tool_input: { file_path: '/repo/b.ts', content: 'a\nb' }, tool_response: { type: 'create' } }, 1)
    expect(e?.created).toBe(true)
    expect(e?.hunks?.[0].lines).toEqual(['+a', '+b'])
  })

  it('leaves out what it does not show', () => {
    expect(eventOf({ tool_name: 'Grep', tool_input: {} }, 1)).toBeNull()
  })
})

describe('a command', () => {
  it('shows from its start, then with its output', () => {
    const start = eventOf({ hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_use_id: 'c1', tool_input: { command: 'pnpm test', description: 'Run tests' } }, 1)
    expect(start).toMatchObject({ kind: 'command', id: 'c1', command: 'pnpm test', state: 'running' })
    const end = eventOf({ hook_event_name: 'PostToolUseFailure', tool_name: 'Bash', tool_use_id: 'c1', tool_input: { command: 'pnpm test' }, error: 'Exit code 1\n2 failed' }, 2)
    expect(end).toMatchObject({ state: 'failed', output: 'Exit code 1\n2 failed' })
  })
})

describe('the folder watched', () => {
  it('turns a file rewritten by a script into an edit with its lines', async () => {
    const { mkdtempSync: tmp, writeFileSync: write, mkdirSync: mk } = await import('node:fs')
    const { watchWorktree } = await import('./trail')
    const root = tmp(join(tmpdir(), 'wt-'))
    const folder = tmp(join(tmpdir(), 'tf-'))
    mk(join(root, 'src'))
    write(join(root, 'src/a.ts'), 'one\ntwo\n')
    const got: import('../shared/trail').TrailEvent[] = []
    const w = watchWorktree(root, folder, (e) => got.push(...e))
    await new Promise((r) => setTimeout(r, 300))
    // First change: the file is not in git, so all its lines come in.
    write(join(root, 'src/a.ts'), 'one\nTWO\nthree\n')
    await new Promise((r) => setTimeout(r, 2200))
    write(join(root, 'src/a.ts'), 'one\nTWO\n')
    await new Promise((r) => setTimeout(r, 2200))
    w?.close()
    expect(got).toHaveLength(2)
    expect(got[1].hunks?.[0].lines).toContain('-three')
    expect(trailOf(folder)).toHaveLength(2)
  }, 10000)
})
