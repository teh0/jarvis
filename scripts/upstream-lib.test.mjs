import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { bumpUpstream, citing, commitsTouching, diffRules, filesChanged, globToRegExp, parseMapping, parseUpstream } from './upstream-lib.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')

const YAML = `# a comment
- id: one
  repo: https://example.com/one
  licence: MIT
  read_at: aaaa   # pinned
  read_on: 2026-11-01
  files:
    - skills/a/**: [alpha]   # a
    - docs/*.md
  skills:
    - alpha

- id: two
  repo: https://example.com/two
  read_at: bbbb
  read_on: 2026-11-02
  files:
    - rules.json
  rules:
    - rules.json
  skills: []
`

describe('skills/upstream.yaml', () => {
  it('reads entries, lists and empty lists, without comments', () => {
    const [one, two] = parseUpstream(YAML)
    expect(one).toEqual({ id: 'one', repo: 'https://example.com/one', licence: 'MIT', read_at: 'aaaa', read_on: '2026-11-01', files: ['skills/a/**', 'docs/*.md'], rules: [], skills: ['alpha'], fileSkills: { 'skills/a/**': ['alpha'] } })
    expect(two.rules).toEqual(['rules.json'])
    expect(two.skills).toEqual([])
  })

  it('refuses a line it cannot read rather than guessing', () => {
    expect(() => parseUpstream('- id: x\n  repo: y\n  read_at: z\n\tfiles: nope')).toThrow(/:4: unreadable/)
  })

  it('bumps one entry and leaves every other line as it was', () => {
    const out = bumpUpstream(YAML, 'one', 'cccc', '2026-12-03')
    expect(out).toContain('  read_at: cccc   # pinned')
    expect(out).toContain('  read_on: 2026-12-03')
    expect(out).toContain('  read_at: bbbb')
    expect(out.split('\n').filter((l, i) => l !== YAML.split('\n')[i])).toHaveLength(2)
    expect(parseUpstream(out)[0].read_at).toBe('cccc')
    expect(() => bumpUpstream(YAML, 'three', 'x', 'y')).toThrow(/no entry/)
  })

  it('reads the real file: every entry pinned to a full SHA', () => {
    const entries = parseUpstream(readFileSync(join(ROOT, 'skills', 'upstream.yaml'), 'utf8'))
    expect(entries.length).toBeGreaterThan(0)
    for (const e of entries) {
      expect(e.read_at, e.id).toMatch(/^[0-9a-f]{40}$/)
      expect(e.read_on, e.id).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      expect(e.repo, e.id).toMatch(/^https:\/\//)
      expect(e.files.length, e.id).toBeGreaterThan(0)
      for (const r of e.rules) expect(e.files.some((g) => globToRegExp(g).test(r)), `${e.id}: ${r} among its files`).toBe(true)
      for (const s of Object.values(e.fileSkills).flat()) expect(e.skills, `${e.id}: ${s} among its skills`).toContain(s)
    }
  })
})

describe('globs and the diff', () => {
  it('matches * within a folder and ** across folders', () => {
    expect(globToRegExp('skill/reference/*.md').test('skill/reference/ios.md')).toBe(true)
    expect(globToRegExp('skill/reference/*.md').test('skill/reference/sub/ios.md')).toBe(false)
    expect(globToRegExp('skills/a/**').test('skills/a/b/c.md')).toBe(true)
    expect(globToRegExp('skills/**/SKILL.md').test('skills/SKILL.md')).toBe(true)
    expect(globToRegExp('a.json').test('aXjson')).toBe(false)
  })

  it('keeps the name-status lines of the files read', () => {
    const out = filesChanged('A\tdocs/new.md\nM\tskills/a/SKILL.md\nD\tdocs/old.md\nM\tREADME.md\n', ['skills/a/**', 'docs/*.md'])
    expect(out).toEqual({ added: ['docs/new.md'], changed: ['skills/a/SKILL.md'], removed: ['docs/old.md'] })
  })

  it('counts the commits that touch a file read', () => {
    const log = '\x01h1\n\nREADME.md\n\x01h2\n\ndocs/x.md\nREADME.md\n\x01h3\n\n'
    expect(commitsTouching(log, ['docs/*.md'])).toBe(1)
  })

  it('diffs a rule file by rule id', () => {
    const before = JSON.stringify([{ id: 'a', d: 1 }, { id: 'b', d: 1 }, { id: 'c', d: 1 }])
    const after = JSON.stringify([{ id: 'a', d: 1 }, { id: 'b', d: 2 }, { id: 'd', d: 1 }])
    expect(diffRules(before, after)).toEqual({ added: ['d'], changed: ['b'], removed: ['c'] })
    expect(diffRules(null, after).added).toEqual(['a', 'b', 'd'])
  })
})

describe('upstream.md', () => {
  const MAPPING = `# Where research comes from

Some text.

| Our rule / section | Upstream | File | Upstream rule / section |
|---|---|---|---|
| Primary sources only | mattpocock-skills | \`skills/engineering/research/SKILL.md\` | step 1 |
| The version first | — | — | ours |

| Not | a | mapping |
|---|---|---|
| x | y | z |
`

  it('reads the mapping table and only it', () => {
    const rows = parseMapping(MAPPING)
    expect(rows).toEqual([
      { ours: 'Primary sources only', upstream: 'mattpocock-skills', file: 'skills/engineering/research/SKILL.md', rule: 'step 1' },
      { ours: 'The version first', upstream: '—', file: '—', rule: 'ours' },
    ])
    expect(parseMapping('| a | b |\n|---|---|\n| c | d |')).toEqual([])
  })

  it('finds what cites a changed upstream file', () => {
    const entry = { id: 'mattpocock-skills', files: ['skills/engineering/research/SKILL.md'], skills: ['research'] }
    const sources = { research: parseMapping(MAPPING) }
    const hit = citing(entry, 'skills/engineering/research/SKILL.md', sources)
    expect(hit.skills).toEqual(['research'])
    expect(hit.rows.map((r) => `${r.skill}: ${r.ours}`)).toEqual(['research: Primary sources only'])
    expect(citing(entry, 'skills/engineering/tdd/SKILL.md', sources)).toEqual({ skills: [], rows: [] })
    expect(citing({ ...entry, id: 'other' }, 'skills/engineering/research/SKILL.md', sources).rows).toEqual([])
    const fed = { ...entry, files: ['a/**', 'b/**'], skills: ['research', 'debug'], fileSkills: { 'b/**': ['debug'] } }
    expect(citing(fed, 'b/x.md', {}).skills).toEqual(['debug'])
    expect(citing(fed, 'a/x.md', {}).skills).toEqual(['research', 'debug'])
  })
})
