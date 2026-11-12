import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { envGuardHookFile } from './envGuard'
import { isSecretEnvName } from '../shared/envFile.mjs'
import { create, init, settingsFile } from './draft'

const hook = envGuardHookFile(mkdtempSync(join(tmpdir(), 'env-guard-')))
/** What the hook answers Claude Code for a call: denied, or let through (it prints nothing). */
const denied = (tool: string, input: Record<string, unknown>): boolean => {
  const out = execFileSync(hook, { input: JSON.stringify({ session_id: 's', transcript_path: '/t/x.jsonl', tool_name: tool, tool_input: input }), encoding: 'utf8' })
  return out.trim() !== '' && JSON.parse(out).hookSpecificOutput.permissionDecision === 'deny'
}

const SECRET = ['.env', '.env.local', '.env.test', '.env.staging', '.env.production', '.env.development.local', '.env.production.local', '.env.dist']
const READABLE = ['.env.example', '.env.sample', '.env.template', 'env.ts', 'README.md', '.envrc', 'my.env']

describe('a session reading a .env', () => {
  it('is refused for every variant that may hold values, in any folder; the examples stay readable', () => {
    for (const name of SECRET)
      for (const dir of ['/repo', '/repo/apps/x']) {
        expect(denied('Read', { file_path: `${dir}/${name}` }), name).toBe(true)
        expect(isSecretEnvName(name), name).toBe(true)
      }
    for (const name of READABLE) {
      expect(denied('Read', { file_path: `/repo/apps/x/${name}` }), name).toBe(false)
      expect(isSecretEnvName(name), name).toBe(false)
    }
  })

  it('is refused through Grep on the file too, but not on a folder', () => {
    expect(denied('Grep', { pattern: 'KEY', path: '/repo/.env.test' })).toBe(true)
    expect(denied('Grep', { pattern: 'KEY', path: '/repo/apps' })).toBe(false)
  })

  it("is in every session's settings, beside the fixed deny list", () => {
    init(mkdtempSync(join(tmpdir(), 'atelier-draft-')))
    create('t-env')
    const s = JSON.parse(readFileSync(settingsFile('t-env', false), 'utf8'))
    const pre = s.hooks.PreToolUse as { matcher: string; hooks: { command: string }[] }[]
    expect(pre.find((h) => h.matcher === 'Read|Grep')?.hooks[0].command).toMatch(/hook-env-guard\.sh"$/)
    expect(s.permissions.deny).toContain('Read(**/.env)')
  })
})
