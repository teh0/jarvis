import { describe, expect, it } from 'vitest'
import { foundRows, keptScopes, subProjectsRole } from './setup'
import type { Scope, ScopeKind } from './types'

const scope = (path: string, stack = 'Flutter', kind: ScopeKind = 'app'): Scope => ({
  path,
  stacks: [{ stack, evidence: 'pubspec.yaml', skill: 'dev-flutter', skillInstalled: true }],
  kind,
  kindEvidence: kind === 'app' ? null : 'packages/',
})

describe('what was found', () => {
  it('keeps every detected scope as detected when nothing was chosen', () => {
    const rows = foundRows([scope('apps/mobile/'), scope('packages/ui/', 'Flutter', 'library')], [], [])
    expect(rows.map((r) => [r.path, r.kept, r.kind, r.added])).toEqual([
      ['apps/mobile/', true, 'app', false],
      ['packages/ui/', true, 'library', false],
    ])
  })

  it('applies the choices: unchecked, and the kind corrected', () => {
    const rows = foundRows(
      [scope('apps/mobile/'), scope('packages/ui/')],
      [
        { path: 'apps/mobile/', kept: false, kind: 'app', added: false },
        { path: 'packages/ui/', kept: true, kind: 'library', added: false },
      ],
      [],
    )
    expect(rows.map((r) => [r.path, r.kept, r.kind])).toEqual([
      ['apps/mobile/', false, 'app'],
      ['packages/ui/', true, 'library'],
    ])
  })

  it('adds the folders added by hand after the detected ones, without doubling a detected one', () => {
    const rows = foundRows(
      [scope('apps/mobile/')],
      [
        { path: 'tools/api/', kept: true, kind: 'app', added: true },
        { path: 'apps/mobile/', kept: true, kind: 'app', added: true },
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
        { path: 'packages/ui/', kept: false, kind: 'app', added: false },
        { path: 'apps/mobile/', kept: true, kind: 'library', added: false },
        { path: 'tools/api/', kept: true, kind: 'app', added: true },
      ],
      [scope('tools/api/', '—')],
    )
    expect(keptScopes(rows)).toEqual([{ ...scope('apps/mobile/'), kind: 'library' }, scope('tools/api/', '—')])
  })
})

describe('the sub-projects an agent reads', () => {
  it('lists each part with its stack, and says nothing for a project in one piece', () => {
    expect(subProjectsRole([scope('app/'), scope('packages/ui/', 'Flutter', 'library')])).toBe(
      ['═══ LE PROJET ═══', '', "Ses sous-projets, détectés par Jarvis et validés par l'utilisateur :", '- app/ : Flutter', '- packages/ui/ : Flutter (librairie)'].join('\n'),
    )
    expect(subProjectsRole([scope('.')])).toBe('')
    expect(subProjectsRole([])).toBe('')
  })
})
