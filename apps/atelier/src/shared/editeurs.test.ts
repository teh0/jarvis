import { describe, expect, it } from 'vitest'
import { commandAtLine, defaultEditor } from './editeurs'

describe('commandeALaLigne', () => {
  const app = '/Applications/X.app'
  it('VS Code et Cursor prennent -g fichier:ligne', () => {
    expect(commandAtLine('vscode', app, '/a/b.ts', 12)).toEqual({
      bin: '/Applications/X.app/Contents/Resources/app/bin/code',
      args: ['-g', '/a/b.ts:12'],
    })
    expect(commandAtLine('cursor', app, '/a/b.ts', 3)?.args).toEqual(['-g', '/a/b.ts:3'])
  })
  it('Zed prend fichier:ligne', () => {
    expect(commandAtLine('zed', app, '/a/b.ts', 7)?.args).toEqual(['/a/b.ts:7'])
  })
  it('les JetBrains prennent --line', () => {
    expect(commandAtLine('webstorm', app, '/a/b.ts', 7)).toEqual({
      bin: '/Applications/X.app/Contents/MacOS/webstorm',
      args: ['--line', '7', '/a/b.ts'],
    })
  })
  it('xed est hors du paquet', () => {
    expect(commandAtLine('xcode', app, '/a/b.swift', 1)?.bin).toBe('/usr/bin/xed')
  })
  it('une ligne nulle ou négative devient 1', () => {
    expect(commandAtLine('vscode', app, '/a', 0)?.args).toEqual(['-g', '/a:1'])
  })
  it('un éditeur inconnu ne sait pas', () => {
    expect(commandAtLine('iterm', app, '/a', 4)).toBeNull()
  })
})

describe('editeurParDefaut', () => {
  const l = [{ id: 'webstorm' }, { id: 'vscode' }]
  it('le choisi s’il est là', () => expect(defaultEditor(l, 'vscode')?.id).toBe('vscode'))
  it('sinon le premier', () => expect(defaultEditor(l, 'zed')?.id).toBe('webstorm'))
  it('rien si aucun', () => expect(defaultEditor([], 'zed')).toBeNull())
})
