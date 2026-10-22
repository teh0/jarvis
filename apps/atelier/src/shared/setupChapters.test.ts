import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { SETUP_CHAPTERS } from './setupChapters'

describe("the setup's chapters", () => {
  it('are the foundation skill\'s table, the same names in the same order, each with its proof', () => {
    const skill = readFileSync(join(import.meta.dirname, '../../../../skills/foundation/SKILL.md'), 'utf8')
    const from = skill.indexOf('## 2. The chapters')
    const table = skill.slice(from, skill.indexOf('\n## ', from + 1))
    const rows = table
      .split('\n')
      .filter((l) => l.startsWith('| ') && !l.startsWith('| Chapter') && !l.startsWith('|---'))
      .map((l) => l.split('|').map((x) => x.trim()))
    expect(rows.map((r) => r[1])).toEqual(SETUP_CHAPTERS.map((c) => c.name))
    for (const c of SETUP_CHAPTERS) {
      const row = rows.find((r) => r[1] === c.name)!
      if (c.proof && c.proof !== 'skeleton') expect(row[3]).toContain(c.proof)
    }
  })
})
