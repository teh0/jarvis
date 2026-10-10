import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, describe, expect, it } from 'vitest'
import {
  busySessions,
  create,
  DELAI_SERVEUR_ATELIER_MS,
  ecritHookFile,
  ENV_DES_SESSIONS,
  folderOf,
  init,
  mcpConfig,
  pendingAsks,
  prendreEcrits,
  settingsFile,
} from './draft.js'

describe('le témoin « occupé »', () => {
  beforeEach(() => {
    init(mkdtempSync(join(tmpdir(), 'atelier-draft-')))
    create('t1')
  })

  const poser = (sid: string): void => writeFileSync(join(folderOf('t1'), `busy-${sid}`), '')

  it('rend les sessions dont le témoin est posé', () => {
    poser('a')
    poser('b')
    expect(busySessions('t1').sort()).toEqual(['a', 'b'])
  })

  it("ignore et retire le témoin d'une session close", () => {
    poser('vivante')
    poser('close')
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
    const lu = (ecrit: boolean) => JSON.parse(readFileSync(settingsFile('t2', ecrit), 'utf8'))
    expect(lu(false).hooks.PostToolUse).toBeUndefined()
    const [regle] = lu(true).hooks.PostToolUse
    expect(regle.matcher).toBe('Write|Edit|MultiEdit|NotebookEdit')
    expect(regle.hooks[0].command).toMatch(/hook-ecrit\.sh"$/)
  })

  it('lit sa charge, pose un témoin, et la capture le prend', () => {
    execFileSync(ecritHookFile('t2'), { input: '{"tool_name":"Write","agent_id":"a"}' })
    expect(readdirSync(folderOf('t2')).some((n) => n.startsWith('ecrit-'))).toBe(true)
    expect(prendreEcrits('t2')).toBe(true)
    expect(prendreEcrits('t2')).toBe(false)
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
    expect(ENV_DES_SESSIONS.CLAUDE_CODE_MCP_AUTO_BACKGROUND_MS).toBe('0')
  })

  it('donne à notre serveur plus que l’heure d’attente de `demander`', () => {
    const repo = mkdtempSync(join(tmpdir(), 'atelier-repo-'))
    for (const phase of ['brut', 'workflow', 'demo']) {
      const lu = JSON.parse(
        readFileSync(mcpConfig('t3', repo, { phase, serveur: 's.mjs', base: '', session: 's' }), 'utf8'),
      )
      expect(lu.mcpServers.atelier.timeout).toBe(DELAI_SERVEUR_ATELIER_MS)
    }
    expect(DELAI_SERVEUR_ATELIER_MS).toBeGreaterThan(60 * 60 * 1000)
  })
})

describe('les questions d’une session close', () => {
  beforeEach(() => {
    init(mkdtempSync(join(tmpdir(), 'atelier-draft-')))
    create('t4')
  })

  const poser = (qid: string, session: string): void =>
    writeFileSync(
      join(folderOf('t4'), `ask-${qid}.json`),
      JSON.stringify({ session_id: session, tool_name: 'demander', tool_input: { questions: [{ question: '?' }] } }),
    )

  it('ne s’affichent plus, et leur fichier part', () => {
    poser('a', 'tuee')
    poser('b', 'vive')
    expect(pendingAsks('t4', new Set(['tuee'])).map((a) => a.qid)).toEqual(['b'])
    expect(existsSync(join(folderOf('t4'), 'ask-a.json'))).toBe(false)
    expect(existsSync(join(folderOf('t4'), 'ask-b.json'))).toBe(true)
  })
})
