import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { installsOf } from './installs'

const repo = (files: Record<string, string>): string => {
  const root = mkdtempSync(join(tmpdir(), 'installs-'))
  for (const [p, c] of Object.entries(files)) {
    mkdirSync(join(root, p, '..'), { recursive: true })
    writeFileSync(join(root, p), c)
  }
  return root
}

describe('how a ticket folder installs, read from the repo', () => {
  it('a monorepo of separate parts: each its own install', () => {
    const r = repo({
      'app/pubspec.yaml': 'name: basta\ndependencies:\n  flutter:\n    sdk: flutter\n',
      'app/pubspec.lock': '',
      'bo/package-lock.json': '{}',
      'backend/firebase/functions/package-lock.json': '{}',
      'bo/node_modules/x/package-lock.json': '{}',
    })
    expect(installsOf(r)).toEqual([
      { path: 'app', command: 'flutter pub get --enforce-lockfile' },
      { path: 'backend/firebase/functions', command: 'npm ci' },
      { path: 'bo', command: 'npm ci' },
    ])
  })

  it('a workspace installs once, at its root', () => {
    const r = repo({ 'pnpm-lock.yaml': '', 'apps/api/package.json': '{}', 'apps/web/package-lock.json': '{}' })
    expect(installsOf(r)).toEqual([{ path: '.', command: 'pnpm install --frozen-lockfile' }])
  })

  it('a Dart package without Flutter, and a tool Jarvis does not know', () => {
    const r = repo({ 'tool/pubspec.yaml': 'name: tool\n', 'api/requirements.txt': 'flask' })
    expect(installsOf(r)).toEqual([{ path: 'tool', command: 'dart pub get' }])
  })
})
