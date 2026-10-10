import { appendFileSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { lignesNouvelles } from './fil.js'

describe('lignesNouvelles', () => {
  it('reprend à l’offset et laisse la ligne à moitié écrite pour plus tard', () => {
    const p = join(mkdtempSync(join(tmpdir(), 'fil-')), 's.jsonl')
    writeFileSync(p, '{"a":"é"}\n{"b":')
    const r1 = lignesNouvelles(p, 0)
    expect(r1.lignes).toEqual(['{"a":"é"}'])
    appendFileSync(p, '2}\n')
    const r2 = lignesNouvelles(p, r1.offset)
    expect(r2.lignes).toEqual(['{"b":2}'])
    expect(lignesNouvelles(p, r2.offset).lignes).toEqual([])
  })

  it('un fichier réécrit plus court se relit depuis le début', () => {
    const p = join(mkdtempSync(join(tmpdir(), 'fil-')), 's.jsonl')
    writeFileSync(p, 'x\n')
    const r = lignesNouvelles(p, 500)
    expect(r.reprise).toBe(true)
    expect(r.lignes).toEqual(['x'])
  })
})
