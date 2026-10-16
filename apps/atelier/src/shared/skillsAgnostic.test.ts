import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * The skills serve every project (Theo, 2026-10-16: « il faut que nos skills soient agnostiques »):
 * a project's or a person's name in them makes an agent think it is on that project, or must address
 * that person. Examples are generic (« <the secondary's name> », « the person »).
 */
const NAMES = /\b(basta|appwin|pantry|larder|theo|les-ignobles)\b/i

const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n)
    return statSync(p).isDirectory() ? files(p) : [p]
  })

describe('the skills', () => {
  it('name no project and no person', () => {
    const root = join(__dirname, '..', '..', '..', '..', 'skills')
    const found = files(root)
      .filter((f) => /\.(md|ya?ml)$/.test(f))
      .flatMap((f) => readFileSync(f, 'utf8').split('\n').map((line, i) => ({ at: `${f.slice(root.length + 1)}:${i + 1}`, line })))
      .filter((l) => NAMES.test(l.line))
      .map((l) => `${l.at} ${l.line.trim()}`)
    expect(found).toEqual([])
  })
})
