import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, describe, expect, it } from 'vitest'
import { busySessions, create, ecritHookFile, folderOf, init, prendreEcrits, settingsFile } from './draft.js'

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
