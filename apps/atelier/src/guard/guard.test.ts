// The guard: what the « base solide » project removes must not come back. Each counter starts from its value on
// 2026-10-27 (baseline.json) and may only go down. Above it, the test fails and names the files that grew. Below it,
// the test also fails, so that the gain is locked in: lower the baseline with
//   GUARD_LOWER=1 pnpm vitest run src/guard
// which rewrites baseline.json with the lower values (never a higher one). What each counter counts: measure.ts.
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { COUNTERS, missingRoles, type Counter } from './measure'
import { readSources } from './sources'

type Entry = { total: number; files: Record<string, number> }
const BASELINE = join(__dirname, 'baseline.json')
const baseline = JSON.parse(readFileSync(BASELINE, 'utf8')) as Record<Counter, Entry>
const sources = readSources()

const entryOf = (hits: string[]): Entry => {
  const files: Record<string, number> = {}
  for (const h of hits) {
    const file = h.split(': ')[0]
    files[file] = (files[file] ?? 0) + 1
  }
  return { total: hits.length, files: Object.fromEntries(Object.entries(files).sort(([a], [b]) => a.localeCompare(b))) }
}
const measured = Object.fromEntries((Object.keys(COUNTERS) as Counter[]).map((name) => [name, COUNTERS[name](sources)])) as Record<Counter, string[]>

if (process.env.GUARD_LOWER) {
  const next = { ...baseline }
  for (const name of Object.keys(measured) as Counter[]) if (!next[name] || measured[name].length < next[name].total) next[name] = entryOf(measured[name])
  writeFileSync(BASELINE, JSON.stringify(next, null, 2) + '\n')
}
const current = JSON.parse(readFileSync(BASELINE, 'utf8')) as Record<Counter, Entry>

describe('the guard: nothing removed comes back', () => {
  for (const name of Object.keys(COUNTERS) as Counter[]) {
    it(`${name} stays at or under its baseline`, () => {
      const hits = measured[name]
      const was = current[name]
      expect(was, `${name} has no baseline: run GUARD_LOWER=1 pnpm vitest run src/guard`).toBeDefined()
      const now = entryOf(hits)
      const grew = Object.entries(now.files)
        .filter(([file, n]) => n > (was.files[file] ?? 0))
        .map(([file, n]) => `  ${file}: ${was.files[file] ?? 0} → ${n}\n${hits.filter((h) => h.startsWith(`${file}: `)).slice(0, 8).map((h) => `      ${h.slice(file.length + 2)}`).join('\n')}`)
      expect(now.total, `${name} went up from ${was.total} to ${now.total}:\n${grew.join('\n')}`).toBeLessThanOrEqual(was.total)
      expect(now.total, `${name} went down from ${was.total} to ${now.total}: lock it in with GUARD_LOWER=1 pnpm vitest run src/guard`).toBe(was.total)
    })
  }
})

describe('the themes: every role has a value in Ash, Dark and Onyx', () => {
  it('leaves no role without a value', () => {
    expect(missingRoles(sources), 'a role misses in a theme block of renderer/src/tokens.css').toEqual([])
  })
})
