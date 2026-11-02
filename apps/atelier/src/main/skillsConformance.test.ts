import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { conformance } from './skillsConformance'

/**
 * The writing standard (`.claude/skills/writing-skills/`), held by code rather than prose: every skill, reference,
 * agent and flow follows its kind's template. What departed from it on 2026-11-02 is listed in the baseline; that
 * list only shrinks — a new departure fails, a fixed one must leave the list.
 */
const ROOT = join(__dirname, '..', '..', '..', '..')
const BASELINE = JSON.parse(readFileSync(join(__dirname, 'skillsConformance.baseline.json'), 'utf8')) as Record<string, string[]>

describe('the skills follow the writing standard', () => {
  const now = conformance(ROOT)
  const flat = (r: Record<string, string[]>): string[] => Object.entries(r).flatMap(([f, l]) => l.map((x) => `${f}: ${x}`))

  it('no new departure from the templates', () => {
    const was = new Set(flat(BASELINE))
    expect(flat(now).filter((x) => !was.has(x))).toEqual([])
  })

  it('a departure fixed leaves the baseline', () => {
    const is = new Set(flat(now))
    expect(flat(BASELINE).filter((x) => !is.has(x))).toEqual([])
  })
})
