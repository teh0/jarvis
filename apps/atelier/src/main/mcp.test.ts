import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { dependenciesOf, put, read, write } from './mcp'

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

describe('one server put in the file', () => {
  it('creates the file with it', () => {
    put(repo, 'firebase', { command: 'npx', args: ['-y', 'firebase-tools@latest', 'mcp'] })
    expect(file()).toEqual({ mcpServers: { firebase: { command: 'npx', args: ['-y', 'firebase-tools@latest', 'mcp'] } } })
  })

  it('adds, replaces and removes it, leaving the others as they are on disk', () => {
    writeFileSync(join(repo, '.mcp.json'), JSON.stringify({ mcpServers: { kept: { command: 'k' } } }))
    put(repo, 'x', { command: 'x' })
    put(repo, 'x', { command: 'y' })
    expect(file()).toEqual({ mcpServers: { kept: { command: 'k' }, x: { command: 'y' } } })
    put(repo, 'x', null)
    expect(file()).toEqual({ mcpServers: { kept: { command: 'k' } } })
  })

  it('writes nothing to remove a server that is not there', () => {
    put(repo, 'x', null)
    expect(existsSync(join(repo, '.mcp.json'))).toBe(false)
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
