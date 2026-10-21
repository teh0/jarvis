import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, describe, expect, it } from 'vitest'
import {
  busySessions,
  create,
  ATELIER_SERVER_TIMEOUT_MS,
  answeredKeptAsks,
  clearAsks,
  dropAsk,
  replyAsk,
  sweepAsks,
  SESSION_ENV,
  folderOf,
  init,
  mcpConfig,
  openingMessage,
  pendingAsks,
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

describe('the session settings', () => {
  beforeEach(() => {
    init(mkdtempSync(join(tmpdir(), 'atelier-draft-')))
    create('t2')
  })

  it('no commit or PR of a session names Claude', () => {
    const settings = (writes: boolean) => JSON.parse(readFileSync(settingsFile('t2', writes), 'utf8'))
    expect(settings(false).attribution).toEqual({ commit: '', pr: '' })
    expect(settings(true).attribution).toEqual({ commit: '', pr: '' })
  })

  it("a Jarvis session reads and writes its project's memory, wherever it works", () => {
    expect(JSON.parse(readFileSync(settingsFile('t2', true, 'ticket', '/m/basta'), 'utf8')).autoMemoryDirectory).toBe('/m/basta')
    expect(JSON.parse(readFileSync(settingsFile('t2', false), 'utf8')).autoMemoryDirectory).toBeUndefined()
  })

  it('no session gets a write hook anymore: after a tool, only the trail (main/trail.ts) is told', () => {
    const settings = (writes: boolean) => JSON.parse(readFileSync(settingsFile('t2', writes), 'utf8'))
    const commands = (writes: boolean): string[] =>
      (settings(writes).hooks.PostToolUse ?? []).flatMap((r: { hooks: { command: string }[] }) => r.hooks.map((h) => h.command))
    for (const writes of [false, true]) expect(commands(writes).every((c) => c.endsWith('hook-trail.sh"'))).toBe(true)
  })

  it('the ticket session, after a compaction, is told where its memory is (decision 023)', () => {
    const start = (suffix: string) => JSON.parse(readFileSync(settingsFile('t2', true, suffix), 'utf8')).hooks.SessionStart
    expect(start('').some((r: { matcher?: string }) => r.matcher === 'compact')).toBe(false)
    const rule = start('ticket').find((r: { matcher?: string }) => r.matcher === 'compact')
    const printed = execFileSync('sh', ['-c', rule.hooks[0].command], { encoding: 'utf8' })
    expect(printed).toContain('ticket_read')
    expect(printed).toContain('never redo it')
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
    for (const phase of ['cleanup', 'ticket', 'discussion']) {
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

describe('a kept question (`ask` with `wait: false`)', () => {
  beforeEach(() => {
    init(mkdtempSync(join(tmpdir(), 'atelier-draft-')))
    create('t5')
  })

  const writeKept = (qid: string): void =>
    writeFileSync(
      join(folderOf('t5'), `ask-${qid}.json`),
      JSON.stringify({ session_id: 'partie', tool_name: 'ask', tool_input: { questions: [{ header: 'Nom', question: 'Quel nom ?' }] }, later: true }),
    )

  it('outlives its session and Jarvis’s restart, until answered', () => {
    writeKept('a')
    clearAsks('t5', 'partie')
    expect(pendingAsks('t5', new Set(['partie']))).toMatchObject([{ qid: 'a', later: true }])
    sweepAsks()
    expect(pendingAsks('t5').map((a) => a.qid)).toEqual(['a'])
  })

  it('once answered, gives back its answer alone, and goes when dropped', () => {
    writeKept('a')
    expect(answeredKeptAsks('t5')).toEqual([])
    replyAsk('t5', 'a', 'Ritmo')
    sweepAsks()
    expect(pendingAsks('t5')).toEqual([])
    expect(answeredKeptAsks('t5')).toEqual([{ qid: 'a', questions: ['Quel nom ?'], answer: 'Ritmo' }])
    dropAsk('t5', 'a')
    expect(answeredKeptAsks('t5')).toEqual([])
    expect(existsSync(join(folderOf('t5'), 'ask-a.json'))).toBe(false)
  })
})

describe('openingMessage: what a session is told at launch, on its command line', () => {
  beforeEach(() => {
    init(mkdtempSync(join(tmpdir(), 'atelier-draft-')))
    create('t9')
  })
  it('one line goes as it is', () => {
    expect(openingMessage('t9', 'The ticket is ready.')).toBe('The ticket is ready.')
  })
  it('several lines go into a file the session reads whole: Claude Code keeps only the first line', () => {
    const text = 'Voici ma demande, mets-la au propre :\n\nAjouter une section « recettes similaires ».'
    const line = openingMessage('t9', text)
    expect(line).not.toContain('\n')
    const path = join(folderOf('t9'), 'opening.md')
    expect(line).toContain(path)
    expect(readFileSync(path, 'utf8')).toBe(text)
  })
})
