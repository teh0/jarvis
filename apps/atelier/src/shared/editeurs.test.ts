import { describe, expect, it } from 'vitest'
import { commandAtLine, defaultEditor } from './editeurs'

describe('commandAtLine', () => {
  const app = '/Applications/X.app'
  it('VS Code and Cursor take -g file:line', () => {
    expect(commandAtLine('vscode', app, '/a/b.ts', 12)).toEqual({
      bin: '/Applications/X.app/Contents/Resources/app/bin/code',
      args: ['-g', '/a/b.ts:12'],
    })
    expect(commandAtLine('cursor', app, '/a/b.ts', 3)?.args).toEqual(['-g', '/a/b.ts:3'])
  })
  it('Zed takes file:line', () => {
    expect(commandAtLine('zed', app, '/a/b.ts', 7)?.args).toEqual(['/a/b.ts:7'])
  })
  it('JetBrains IDEs take --line', () => {
    expect(commandAtLine('webstorm', app, '/a/b.ts', 7)).toEqual({
      bin: '/Applications/X.app/Contents/MacOS/webstorm',
      args: ['--line', '7', '/a/b.ts'],
    })
  })
  it('xed is outside the bundle', () => {
    expect(commandAtLine('xcode', app, '/a/b.swift', 1)?.bin).toBe('/usr/bin/xed')
  })
  it('a zero or negative line becomes 1', () => {
    expect(commandAtLine('vscode', app, '/a', 0)?.args).toEqual(['-g', '/a:1'])
  })
  it('an unknown editor cannot', () => {
    expect(commandAtLine('iterm', app, '/a', 4)).toBeNull()
  })
})

describe('defaultEditor', () => {
  const l = [{ id: 'webstorm' }, { id: 'vscode' }]
  it('the chosen one if it is there', () => expect(defaultEditor(l, 'vscode')?.id).toBe('vscode'))
  it('otherwise the first', () => expect(defaultEditor(l, 'zed')?.id).toBe('webstorm'))
  it('nothing if none', () => expect(defaultEditor([], 'zed')).toBeNull())
})
