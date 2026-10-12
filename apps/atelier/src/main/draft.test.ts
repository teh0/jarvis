import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, describe, expect, it } from 'vitest'
import {
  busySessions,
  create,
  ATELIER_SERVER_TIMEOUT_MS,
  writeHookFile,
  SESSION_ENV,
  folderOf,
  init,
  mcpConfig,
  pendingAsks,
  takeWrites,
  settingsFile,
} from './draft.js'

describe('the « busy » marker', () => {
  beforeEach(() => {
    init(mkdtempSync(join(tmpdir(), 'atelier-draft-')))
    create('t1')
  })

  const touchBusy = (sid: string): void => writeFileSync(join(folderOf('t1'), `busy-${sid}`), '')

  it('returns the sessions whose marker is set', () => {
    touchBusy('a')
    touchBusy('b')
    expect(busySessions('t1').sort()).toEqual(['a', 'b'])
  })

  it("ignores and removes a closed session's marker", () => {
    touchBusy('vivante')
    touchBusy('close')
    expect(busySessions('t1', new Set(['close']))).toEqual(['vivante'])
    expect(existsSync(join(folderOf('t1'), 'busy-close'))).toBe(false)
    expect(existsSync(join(folderOf('t1'), 'busy-vivante'))).toBe(true)
  })

  it('sees nothing for a ticket without a folder', () => {
    expect(busySessions('inconnu')).toEqual([])
  })
})

describe('the « the workflow just wrote » hook', () => {
  beforeEach(() => {
    init(mkdtempSync(join(tmpdir(), 'atelier-draft-')))
    create('t2')
  })

  it('is only set for the session that writes, on write tools', () => {
    const settings = (writes: boolean) => JSON.parse(readFileSync(settingsFile('t2', writes), 'utf8'))
    expect(settings(false).hooks.PostToolUse).toBeUndefined()
    const [rule] = settings(true).hooks.PostToolUse
    expect(rule.matcher).toBe('Write|Edit|MultiEdit|NotebookEdit')
    expect(rule.hooks[0].command).toMatch(/hook-ecrit\.sh"$/)
  })

  it('the ticket session, after a compaction, is told where its memory is (decision 021)', () => {
    const start = (suffix: string) => JSON.parse(readFileSync(settingsFile('t2', true, suffix), 'utf8')).hooks.SessionStart
    expect(start('demo').some((r: { matcher?: string }) => r.matcher === 'compact')).toBe(false)
    const rule = start('ticket').find((r: { matcher?: string }) => r.matcher === 'compact')
    const printed = execFileSync('sh', ['-c', rule.hooks[0].command], { encoding: 'utf8' })
    expect(printed).toContain('ticket_read')
    expect(printed).toContain('ne la refais jamais')
  })

  it('reads its payload, sets a marker, and the capture takes it', () => {
    execFileSync(writeHookFile('t2'), { input: '{"tool_name":"Write","agent_id":"a"}' })
    expect(readdirSync(folderOf('t2')).some((n) => n.startsWith('ecrit-'))).toBe(true)
    expect(takeWrites('t2')).toBe(true)
    expect(takeWrites('t2')).toBe(false)
  })
})

describe('a question blocks the session until its answer', () => {
  beforeEach(() => {
    init(mkdtempSync(join(tmpdir(), 'atelier-draft-')))
    create('t3')
  })

  it('turns off moving long MCP calls to the background', () => {
    // Claude Code 2.1.212+: an MCP call longer than 2 min goes to the background,
    // and the session carried on without the answer from `ask`.
    expect(SESSION_ENV.CLAUDE_CODE_MCP_AUTO_BACKGROUND_MS).toBe('0')
  })

  it('gives our server more than the hour `ask` waits', () => {
    const repo = mkdtempSync(join(tmpdir(), 'atelier-repo-'))
    for (const phase of ['brut', 'workflow', 'demo']) {
      const config = JSON.parse(
        readFileSync(mcpConfig('t3', repo, { phase, server: 's.mjs', dbPath: '', session: 's' }), 'utf8'),
      )
      expect(config.mcpServers.atelier.timeout).toBe(ATELIER_SERVER_TIMEOUT_MS)
    }
    expect(ATELIER_SERVER_TIMEOUT_MS).toBeGreaterThan(60 * 60 * 1000)
  })
})

describe('the questions of a closed session', () => {
  beforeEach(() => {
    init(mkdtempSync(join(tmpdir(), 'atelier-draft-')))
    create('t4')
  })

  const writeAsk = (qid: string, session: string): void =>
    writeFileSync(
      join(folderOf('t4'), `ask-${qid}.json`),
      JSON.stringify({ session_id: session, tool_name: 'ask', tool_input: { questions: [{ question: '?' }] } }),
    )

  it('are no longer shown, and their file goes away', () => {
    writeAsk('a', 'tuee')
    writeAsk('b', 'vive')
    expect(pendingAsks('t4', new Set(['tuee'])).map((a) => a.qid)).toEqual(['b'])
    expect(existsSync(join(folderOf('t4'), 'ask-a.json'))).toBe(false)
    expect(existsSync(join(folderOf('t4'), 'ask-b.json'))).toBe(true)
  })
})
