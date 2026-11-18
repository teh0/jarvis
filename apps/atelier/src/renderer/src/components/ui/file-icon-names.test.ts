import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { fileIconName, folderIconName } from './file-icon-names'

const VENDORED = new Set(readdirSync(join(__dirname, '../../assets/file-icons')).filter((f) => f.endsWith('.svg')).map((f) => f.replace(/\.svg$/, '')))

describe('a file wears the icon of what it is', () => {
  it.each([
    ['App.swift', 'swift'],
    ['main.dart', 'dart'],
    ['user.g.dart', 'dart_generated'],
    ['index.ts', 'typescript'],
    ['env.d.ts', 'typescript-def'],
    ['App.tsx', 'react_ts'],
    ['files.test.tsx', 'test-jsx'],
    ['server.mjs', 'javascript'],
    ['MainActivity.kt', 'kotlin'],
    ['README.md', 'readme'],
    ['notes.md', 'markdown'],
    ['Localizable.xcstrings', 'i18n'],
    ['Info.plist', 'xml'],
    ['Ritmo.entitlements', 'certificate'],
    ['project.pbxproj', 'settings'],
    ['logo.PNG', 'image'],
    ['icon.svg', 'svg'],
    ['.env', 'tune'],
    ['.env.local', 'tune'],
    ['package.json', 'nodejs'],
    ['pnpm-lock.yaml', 'pnpm'],
    ['pubspec.yaml', 'dart'],
    ['Podfile', 'ruby'],
    ['Podfile.lock', 'lock'],
    ['Gemfile', 'gemfile'],
    ['Cargo.toml', 'rust'],
    ['go.mod', 'go-mod'],
    ['tsconfig.web.json', 'tsconfig'],
    ['vite.config.ts', 'vite'],
    ['eslint.config.js', 'eslint'],
    ['.prettierrc', 'prettier'],
    ['Dockerfile', 'docker'],
    ['.gitignore', 'git'],
    ['build.gradle.kts', 'gradle'],
    ['run.sh', 'console'],
    ['schema.sql', 'database'],
    ['CLAUDE.md', 'claude'],
    ['Makefile', 'makefile'],
    ['notes', 'file'],
    ['archive.xyz', 'file'],
  ])('%s wears %s', (name, icon) => {
    expect(fileIconName(name)).toBe(icon)
  })
})

describe('a folder that means something wears its own', () => {
  it.each([
    ['src', false, 'folder-src'],
    ['src', true, 'folder-src-open'],
    ['Resources', false, 'folder-resource'],
    ['__tests__', false, 'folder-test'],
    ['.github', true, 'folder-github-open'],
    ['node_modules', false, 'folder-node'],
    ['Ritmo.xcodeproj', false, 'folder-ios'],
    ['Assets.xcassets', true, 'folder-images-open'],
    ['whatever', false, 'folder'],
    ['whatever', true, 'folder-open'],
    ['.jarvis', false, 'jarvis'],
  ])('%s (open: %s) wears %s', (name, open, icon) => {
    expect(folderIconName(name, open)).toBe(icon)
  })
})

describe('every icon named is vendored', () => {
  it('has its SVG in assets/file-icons, open and closed for a folder', () => {
    const source = readFileSync(join(__dirname, 'file-icon-names.ts'), 'utf8')
    const at = source.indexOf('const FOLDER')
    const end = source.indexOf('export function')
    // Every icon written in the module as a value (`'nodejs'`); past the folders' table, a folder's kind (`'src'`).
    const valuesIn = (text: string): string[] => [...text.matchAll(/:\s*'([a-z0-9_-]+)'/g)].map((m) => m[1])
    const missing = [
      ...valuesIn(source.slice(0, at)),
      ...valuesIn(source.slice(at, end)).flatMap((k) => [`folder-${k}`, `folder-${k}-open`]),
      'file',
      'folder',
      'folder-open',
    ].filter((v) => !VENDORED.has(v))
    expect(missing).toEqual([])
  })
})
