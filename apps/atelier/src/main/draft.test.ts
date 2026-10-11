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

describe('le témoin « occupé »', () => {
  beforeEach(() => {
    init(mkdtempSync(join(tmpdir(), 'atelier-draft-')))
    create('t1')
  })

  const touchBusy = (sid: string): void => writeFileSync(join(folderOf('t1'), `busy-${sid}`), '')

  it('rend les sessions dont le témoin est posé', () => {
    touchBusy('a')
    touchBusy('b')
    expect(busySessions('t1').sort()).toEqual(['a', 'b'])
  })

  it("ignore et retire le témoin d'une session close", () => {
    touchBusy('vivante')
    touchBusy('close')
    expect(busySessions('t1', new Set(['close']))).toEqual(['vivante'])
    expect(existsSync(join(folderOf('t1'), 'busy-close'))).toBe(false)
    expect(existsSync(join(folderOf('t1'), 'busy-vivante'))).toBe(true)
  })

  it("ne voit rien pour un ticket sans dossier", () => {
    expect(busySessions('inconnu')).toEqual([])
  })
})

describe('le hook « le workflow vient d’écrire »', () => {
  beforeEach(() => {
    init(mkdtempSync(join(tmpdir(), 'atelier-draft-')))
    create('t2')
  })

  it('n’est posé que pour la session qui écrit, sur les outils d’écriture', () => {
    const settings = (writes: boolean) => JSON.parse(readFileSync(settingsFile('t2', writes), 'utf8'))
    expect(settings(false).hooks.PostToolUse).toBeUndefined()
    const [rule] = settings(true).hooks.PostToolUse
    expect(rule.matcher).toBe('Write|Edit|MultiEdit|NotebookEdit')
    expect(rule.hooks[0].command).toMatch(/hook-ecrit\.sh"$/)
  })

  it('lit sa charge, pose un témoin, et la capture le prend', () => {
    execFileSync(writeHookFile('t2'), { input: '{"tool_name":"Write","agent_id":"a"}' })
    expect(readdirSync(folderOf('t2')).some((n) => n.startsWith('ecrit-'))).toBe(true)
    expect(takeWrites('t2')).toBe(true)
    expect(takeWrites('t2')).toBe(false)
  })
})

describe('une question bloque la session jusqu’à sa réponse', () => {
  beforeEach(() => {
    init(mkdtempSync(join(tmpdir(), 'atelier-draft-')))
    create('t3')
  })

  it('coupe le passage en arrière-plan des appels MCP longs', () => {
    // Claude Code 2.1.212+ : un appel MCP de plus de 2 min part en tâche de fond,
    // et la session continuait sans la réponse de `demander`.
    expect(SESSION_ENV.CLAUDE_CODE_MCP_AUTO_BACKGROUND_MS).toBe('0')
  })

  it('donne à notre serveur plus que l’heure d’attente de `demander`', () => {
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

describe('les questions d’une session close', () => {
  beforeEach(() => {
    init(mkdtempSync(join(tmpdir(), 'atelier-draft-')))
    create('t4')
  })

  const writeAsk = (qid: string, session: string): void =>
    writeFileSync(
      join(folderOf('t4'), `ask-${qid}.json`),
      JSON.stringify({ session_id: session, tool_name: 'demander', tool_input: { questions: [{ question: '?' }] } }),
    )

  it('ne s’affichent plus, et leur fichier part', () => {
    writeAsk('a', 'tuee')
    writeAsk('b', 'vive')
    expect(pendingAsks('t4', new Set(['tuee'])).map((a) => a.qid)).toEqual(['b'])
    expect(existsSync(join(folderOf('t4'), 'ask-a.json'))).toBe(false)
    expect(existsSync(join(folderOf('t4'), 'ask-b.json'))).toBe(true)
  })
})
