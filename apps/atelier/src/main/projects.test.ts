import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'

// Skills are looked up under ~/.claude: irrelevant here, and slow.
vi.mock('./skills.js', () => ({ skillInstalled: () => false }))

import { findRepos, scopes } from './projects.js'

/** Lays down a test tree: each key is a file path, each value its content. */
function tree(files: Record<string, string | object>): string {
  const root = mkdtempSync(join(tmpdir(), 'atelier-projects-'))
  for (const [path, content] of Object.entries(files)) {
    const full = join(root, path)
    if (path.endsWith('/')) {
      mkdirSync(full, { recursive: true })
      continue
    }
    mkdirSync(dirname(full), { recursive: true })
    writeFileSync(full, typeof content === 'string' ? content : JSON.stringify(content))
  }
  return root
}

const repo = (path: string): Record<string, string> => ({ [`${path}/.git/HEAD`]: 'ref: refs/heads/main\n' })

describe('findRepos', () => {
  it('finds repos four levels under the root, like ~/Sites/les-ignobles/clients/<client>/<repo>', () => {
    const root = tree({
      ...repo('les-ignobles/clients/basta/basta'),
      ...repo('les-ignobles/clients/pol/pol'),
      ...repo('les-ignobles/clients/fitness-camp/fitnesscamp-app'),
      ...repo('les-ignobles/clients/lp/lp-website'),
      ...repo('les-ignobles/internal/appwin-v2'),
    })
    expect(findRepos(root).map((r) => r.slice(root.length + 1)).sort()).toEqual([
      'les-ignobles/clients/basta/basta',
      'les-ignobles/clients/fitness-camp/fitnesscamp-app',
      'les-ignobles/clients/lp/lp-website',
      'les-ignobles/clients/pol/pol',
      'les-ignobles/internal/appwin-v2',
    ])
  })

  it('finds a repo nested in another one, as a repo of its own', () => {
    const root = tree({
      ...repo('clients/artisans-et-vous'),
      ...repo('clients/artisans-et-vous/craftsman-app'),
      'clients/artisans-et-vous/craftman-backend/firebase.json': '{}',
    })
    expect(findRepos(root).map((r) => r.slice(root.length + 1)).sort()).toEqual([
      'clients/artisans-et-vous',
      'clients/artisans-et-vous/craftsman-app',
    ])
  })

  it('does not descend into dependency or build folders', () => {
    const root = tree({
      ...repo('app'),
      ...repo('app/node_modules/some-lib'),
      ...repo('app/ios/Pods/SomePod'),
      ...repo('app/vendor/laravel/framework'),
      ...repo('app/build/cache'),
      ...repo('app/.venv/src/pkg'),
    })
    expect(findRepos(root)).toEqual([join(root, 'app')])
  })

  it('stops at a reasonable depth', () => {
    const root = tree(repo('a/b/c/d/e/f/g/too-deep'))
    expect(findRepos(root)).toEqual([])
  })
})

describe('scopes: nested repos', () => {
  it('does not take a nested repo for a scope of its parent', () => {
    const root = tree({
      ...repo('.'),
      ...repo('craftsman-app'),
      'craftsman-app/pubspec.yaml': 'name: craftsman',
      'craftsman-app/lib/main.dart': '',
      'craftman-backend/firebase.json': '{}',
    })
    expect(scopes(root).map((s) => s.path)).toEqual(['craftman-backend/'])
  })
})
