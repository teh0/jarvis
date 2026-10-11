import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { addedScope, initRepo, pickedFolder, read, scopePath } from './projects'

const folder = (): string => mkdtempSync(join(tmpdir(), 'atelier-projects-'))

describe('a folder added by hand', () => {
  it('is a path inside the project, never outside nor the project itself', () => {
    expect(scopePath('/p', '/p/apps/admin')).toBe('apps/admin/')
    expect(scopePath('/p', '/p')).toBeNull()
    expect(scopePath('/p', '/other')).toBeNull()
  })

  it('takes the detected stack, or says it was added by hand', () => {
    const repo = folder()
    mkdirSync(join(repo, 'app', 'lib'), { recursive: true })
    writeFileSync(join(repo, 'app', 'pubspec.yaml'), 'name: app')
    writeFileSync(join(repo, 'app', 'lib', 'main.dart'), '')
    mkdirSync(join(repo, 'docs'))
    expect(addedScope(repo, 'app/')).toMatchObject({ path: 'app/', stack: 'Flutter', evidence: 'pubspec.yaml', isLibrary: false })
    expect(addedScope(repo, 'docs/')).toMatchObject({ path: 'docs/', stack: '—', evidence: 'ajouté à la main', skill: '—' })
  })
})

describe('a folder picked in the Finder', () => {
  it('says whether it is a git repo, and becomes one once initialized', () => {
    const dir = folder()
    expect(pickedFolder(dir, false)).toMatchObject({ isRepo: false, declared: false })
    initRepo(dir)
    expect(pickedFolder(dir, false).isRepo).toBe(true)
  })

  it('is a project without a GitHub remote, under the slug it was declared with', () => {
    const dir = folder()
    initRepo(dir)
    expect(read(dir)).toBeNull()
    expect(read(dir, 'mon-projet')).toMatchObject({ slug: 'mon-projet', setup: null })
  })
})
