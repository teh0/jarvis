import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { addGlobalFromCatalogue, dependenciesOf, read, readGlobal, write } from './mcp'

let repo: string
beforeEach(() => {
  repo = mkdtempSync(join(tmpdir(), 'atelier-mcp-'))
})
afterEach(() => rmSync(repo, { recursive: true, force: true }))

const file = (): unknown => JSON.parse(readFileSync(join(repo, '.mcp.json'), 'utf8'))

describe("a repo's .mcp.json", () => {
  it('reads nothing when there is no file', () => {
    expect(read(repo)).toEqual({ servers: {}, raw: '' })
  })

  it('keeps what the atelier does not know when it writes', () => {
    writeFileSync(join(repo, '.mcp.json'), JSON.stringify({ mcpServers: { a: { command: 'a' } }, other: 1 }))
    write(repo, { b: { command: 'b' } })
    expect(file()).toEqual({ mcpServers: { b: { command: 'b' } }, other: 1 })
  })

  it('never overwrites a file it cannot read', () => {
    writeFileSync(join(repo, '.mcp.json'), '{ broken')
    expect(() => write(repo, { b: { command: 'b' } })).toThrow()
    expect(readFileSync(join(repo, '.mcp.json'), 'utf8')).toBe('{ broken')
  })
})

describe("a project's dependencies", () => {
  it('reads package.json and pubspec.yaml in each sub-project', () => {
    writeFileSync(
      join(repo, 'package.json'),
      JSON.stringify({ dependencies: { 'posthog-js': '1' }, devDependencies: { vitest: '1' } }),
    )
    mkdirSync(join(repo, 'apps', 'mobile'), { recursive: true })
    writeFileSync(
      join(repo, 'apps', 'mobile', 'pubspec.yaml'),
      [
        'name: mobile',
        'dependencies:',
        '  flutter:',
        '    sdk: flutter',
        '  supabase_flutter: ^2.0.0',
        'dev_dependencies:',
        '  flutter_test:',
        '    sdk: flutter',
        'flutter:',
        '  uses-material-design: true',
      ].join('\n'),
    )
    expect(dependenciesOf(repo, ['.', 'apps/mobile/']).sort()).toEqual(
      ['flutter', 'flutter_test', 'posthog-js', 'supabase_flutter', 'vitest'].sort(),
    )
  })

  it('reads nothing from a broken or missing file', () => {
    writeFileSync(join(repo, 'package.json'), '{ nope')
    expect(dependenciesOf(repo, ['.', 'missing/'])).toEqual([])
  })
})

describe('detect', () => {
  it("reads the Supabase project's ref in the repo, the most used one", async () => {
    const { execFileSync } = await import('node:child_process')
    const { mkdtempSync, writeFileSync } = await import('node:fs')
    const { tmpdir } = await import('node:os')
    const { join } = await import('node:path')
    const { detect } = await import('./mcp')
    const d = mkdtempSync(join(tmpdir(), 'mcp-detect-'))
    execFileSync('git', ['init', '-q'], { cwd: d })
    writeFileSync(join(d, 'a.dart'), "const url = 'https://abcdefghijklmnopqrst.supabase.co';\nconst b = 'https://abcdefghijklmnopqrst.supabase.co/rest';")
    writeFileSync(join(d, 'b.ts'), "const other = 'https://zzzzzzzzzzzzzzzzzzzz.supabase.co'")
    execFileSync('git', ['add', '.'], { cwd: d })
    expect(detect(d, 'supabase-ref')).toBe('abcdefghijklmnopqrst')
    expect(detect(mkdtempSync(join(tmpdir(), 'mcp-none-')), 'supabase-ref')).toBe('')
  })
})

describe("a catalogue's server added for every project", () => {
  it('writes it under its id, as the catalogue gives it, keeping the others', () => {
    writeFileSync(join(repo, 'mcp.json'), JSON.stringify({ mcpServers: { mine: { command: 'mine' } } }))
    expect(addGlobalFromCatalogue(repo, 'context7')).toBe('context7')
    expect(readGlobal(repo).servers).toEqual({ mine: { command: 'mine' }, context7: { type: 'http', url: 'https://mcp.context7.com/mcp' } })
  })

  it('leaves the list alone when it is there already, under another name', () => {
    writeFileSync(join(repo, 'mcp.json'), JSON.stringify({ mcpServers: { design: { type: 'http', url: 'https://mcp.figma.com/mcp' } } }))
    expect(addGlobalFromCatalogue(repo, 'figma')).toBe('design')
    expect(Object.keys(readGlobal(repo).servers)).toEqual(['design'])
  })

  it('refuses one that needs a value, and an unknown id', () => {
    expect(addGlobalFromCatalogue(repo, 'stripe')).toBeNull()
    expect(addGlobalFromCatalogue(repo, 'nope')).toBeNull()
    expect(readGlobal(repo).raw).toBe('')
  })
})
