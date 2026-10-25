import { execFileSync } from 'node:child_process'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { foregroundHookFile } from './trail.js'

/** The hook run as Claude Code runs it: the call's payload on stdin, its answer on stdout. */
const run = (payload: unknown): string => {
  const path = foregroundHookFile(mkdtempSync(join(tmpdir(), 'hook-fg-')))
  return execFileSync('bash', [path], { input: JSON.stringify(payload), encoding: 'utf8' })
}
const call = (over: Record<string, unknown>) => ({ session_id: 's1', hook_event_name: 'PreToolUse', tool_name: 'Agent', tool_use_id: 'toolu_1', tool_input: { description: 'Build task 2', prompt: '…', ...over } })

describe("the hook that keeps a step's agents in the foreground", () => {
  it('refuses an agent a subagent sends in the background, saying what to do instead', () => {
    const out = run({ ...call({ run_in_background: true }), agent_id: 'a12a87078650b92a9' })
    const d = JSON.parse(out) as { hookSpecificOutput: { permissionDecision: string; permissionDecisionReason: string } }
    expect(d.hookSpecificOutput.permissionDecision).toBe('deny')
    expect(d.hookSpecificOutput.permissionDecisionReason).toContain('without run_in_background')
  })

  it('lets a subagent send one in the foreground', () => {
    expect(run({ ...call({ subagent_type: 'jarvis:builder' }), agent_id: 'a12a87078650b92a9' })).toBe('')
    expect(run({ ...call({ run_in_background: false }), agent_id: 'a12a87078650b92a9' })).toBe('')
  })

  it("lets the brain send its steps in the background: its calls carry no agent id", () => {
    expect(run(call({ run_in_background: true }))).toBe('')
    expect(run({ ...call({ run_in_background: true }), agent_id: '' })).toBe('')
  })
})
