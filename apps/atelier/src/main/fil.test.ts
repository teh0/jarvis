import { appendFileSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { newLines } from './fil.js'

describe('lignesNouvelles', () => {
  it('reprend à l’offset et laisse la ligne à moitié écrite pour plus tard', () => {
    const p = join(mkdtempSync(join(tmpdir(), 'fil-')), 's.jsonl')
    writeFileSync(p, '{"a":"é"}\n{"b":')
    const r1 = newLines(p, 0)
    expect(r1.lines).toEqual(['{"a":"é"}'])
    appendFileSync(p, '2}\n')
    const r2 = newLines(p, r1.offset)
    expect(r2.lines).toEqual(['{"b":2}'])
    expect(newLines(p, r2.offset).lines).toEqual([])
  })

  it('un fichier réécrit plus court se relit depuis le début', () => {
    const p = join(mkdtempSync(join(tmpdir(), 'fil-')), 's.jsonl')
    writeFileSync(p, 'x\n')
    const r = newLines(p, 500)
    expect(r.restarted).toBe(true)
    expect(r.lines).toEqual(['x'])
  })
})
