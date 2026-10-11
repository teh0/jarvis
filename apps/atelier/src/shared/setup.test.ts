import { describe, expect, it } from 'vitest'
import { choicesOf, foundRows, keptScopes, isLocked, stepsOf, isSetupStep, needsSetup } from './setup'
import type { Scope } from './types'

const scope = (path: string, stack = 'Flutter', isLibrary = false): Scope => ({
  path,
  stack,
  skill: 'dev-flutter',
  evidence: 'pubspec.yaml',
  isLibrary,
  skillInstalled: true,
})

describe('the tunnel steps', () => {
  it('has seven steps after the start, the folder step depending on the mode', () => {
    expect(stepsOf('import')).toEqual(['start', 'folder', 'found', 'tools', 'connections', 'sheets', 'figma', 'ready'])
    expect(stepsOf('create')).toEqual(['start', 'create', 'found', 'tools', 'connections', 'sheets', 'figma', 'ready'])
  })

  it('recognizes a stored step, and nothing else', () => {
    expect(isSetupStep('found')).toBe(true)
    expect(isSetupStep('nope')).toBe(false)
  })

  it('locks the steps before the project once the project exists', () => {
    expect(isLocked('start', true)).toBe(true)
    expect(isLocked('folder', true)).toBe(true)
    expect(isLocked('found', true)).toBe(false)
    expect(isLocked('folder', false)).toBe(false)
  })
})

describe('a project that needs its set-up finished', () => {
  it('is one whose set-up started and did not finish', () => {
    expect(needsSetup({ step: 'found', finished: false })).toBe(true)
    expect(needsSetup({ step: 'ready', finished: true })).toBe(false)
  })

  it('is never a project imported before the tunnel, which has no set-up', () => {
    expect(needsSetup(null)).toBe(false)
  })
})

describe('what was found', () => {
  it('keeps every detected scope as detected when nothing was chosen', () => {
    const rows = foundRows([scope('apps/mobile/'), scope('packages/ui/', 'Flutter', true)], [], [])
    expect(rows.map((r) => [r.path, r.kept, r.isLibrary, r.added])).toEqual([
      ['apps/mobile/', true, false, false],
      ['packages/ui/', true, true, false],
    ])
  })

  it('applies the choices: unchecked, and App / Library corrected', () => {
    const rows = foundRows(
      [scope('apps/mobile/'), scope('packages/ui/')],
      [
        { path: 'apps/mobile/', kept: false, isLibrary: false, added: false },
        { path: 'packages/ui/', kept: true, isLibrary: true, added: false },
      ],
      [],
    )
    expect(rows.map((r) => [r.path, r.kept, r.isLibrary])).toEqual([
      ['apps/mobile/', false, false],
      ['packages/ui/', true, true],
    ])
  })

  it('adds the folders added by hand after the detected ones, without doubling a detected one', () => {
    const rows = foundRows(
      [scope('apps/mobile/')],
      [
        { path: 'tools/api/', kept: true, isLibrary: false, added: true },
        { path: 'apps/mobile/', kept: true, isLibrary: false, added: true },
      ],
      [scope('tools/api/', '—'), scope('apps/mobile/')],
    )
    expect(rows.map((r) => [r.path, r.added])).toEqual([
      ['apps/mobile/', false],
      ['tools/api/', true],
    ])
  })

  it('drives the project scopes: only the kept ones, with their role', () => {
    const rows = foundRows(
      [scope('apps/mobile/'), scope('packages/ui/')],
      [
        { path: 'packages/ui/', kept: false, isLibrary: false, added: false },
        { path: 'apps/mobile/', kept: true, isLibrary: true, added: false },
        { path: 'tools/api/', kept: true, isLibrary: false, added: true },
      ],
      [scope('tools/api/', '—')],
    )
    expect(keptScopes(rows)).toEqual([{ ...scope('apps/mobile/'), isLibrary: true }, scope('tools/api/', '—')])
  })

  it('turns the rows back into choices, to be stored', () => {
    const rows = foundRows([scope('apps/mobile/')], [{ path: 'x/', kept: true, isLibrary: true, added: true }], [scope('x/')])
    expect(choicesOf(rows)).toEqual([
      { path: 'apps/mobile/', kept: true, isLibrary: false, added: false },
      { path: 'x/', kept: true, isLibrary: true, added: true },
    ])
  })
})
