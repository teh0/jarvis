import { existsSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, describe, expect, it } from 'vitest'
import { busySessions, create, folderOf, init } from './draft.js'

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
