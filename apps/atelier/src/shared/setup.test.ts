import { describe, expect, it } from 'vitest'
import { subProjectsRole } from './setup'
import type { Scope, ScopeKind } from './types'

const scope = (path: string, stack = 'Flutter', kind: ScopeKind = 'app'): Scope => ({
  path,
  stacks: [{ stack, evidence: 'pubspec.yaml', skill: 'dev-flutter', skillInstalled: true }],
  kind,
  kindEvidence: kind === 'app' ? null : 'packages/',
})

describe('the sub-projects an agent reads', () => {
  it('lists each detected part with its stacks and kind, as a hint', () => {
    const api = scope('services/api/', 'Next.js')
    api.stacks.push({ stack: 'Supabase', evidence: 'supabase/config.toml', skill: '—', skillInstalled: false })
    expect(subProjectsRole([scope('app/'), scope('packages/ui/', 'Flutter', 'library'), api])).toBe(
      [
        'The parts Jarvis detects in this repo (a hint: the repo itself is the truth):',
        '- app/: Flutter (app)',
        '- packages/ui/: Flutter (library)',
        '- services/api/: Next.js + Supabase (app)',
      ].join('\n'),
    )
  })

  it('says nothing for a project in one piece', () => {
    expect(subProjectsRole([scope('.')])).toBe('')
    expect(subProjectsRole([])).toBe('')
  })
})
