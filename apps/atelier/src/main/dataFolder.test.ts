import { describe, expect, it } from 'vitest'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { adoptLegacyData, buildFolder, dataFolder, worktreesFolder } from './dataFolder.js'

describe('where Jarvis writes on the Mac', () => {
  it('under a folder that carries its name, the dev Jarvis apart', () => {
    expect(dataFolder('/h')).toBe('/h/.jarvis/data')
    expect(worktreesFolder('/h')).toBe('/h/.jarvis/worktrees')
    expect(buildFolder('/h')).toBe('/h/.jarvis/build')
    expect(dataFolder('/h', true)).toBe('/h/.jarvis-dev/data')
    expect(worktreesFolder('/h', true)).toBe('/h/.jarvis-dev/worktrees')
  })
})

describe('adoptLegacyData', () => {
  const setup = () => {
    const root = mkdtempSync(join(tmpdir(), 'jarvis-data-'))
    const appData = join(root, 'Application Support')
    const target = join(root, 'home', '.jarvis', 'data')
    return { appData, target }
  }

  it('moves an older Jarvis’s data, once, all of it', () => {
    const { appData, target } = setup()
    mkdirSync(join(appData, 'ignobles-atelier', 'tickets'), { recursive: true })
    writeFileSync(join(appData, 'ignobles-atelier', 'atelier.db'), 'base')
    expect(adoptLegacyData(appData, target)).toBe(target)
    expect(readFileSync(join(target, 'atelier.db'), 'utf8')).toBe('base')
    expect(existsSync(join(target, 'tickets'))).toBe(true)
    expect(existsSync(join(appData, 'ignobles-atelier'))).toBe(false)
  })

  it('leaves both alone once the new folder exists, and starts fresh without an old one', () => {
    const { appData, target } = setup()
    mkdirSync(join(appData, 'ignobles-atelier'), { recursive: true })
    mkdirSync(target, { recursive: true })
    expect(adoptLegacyData(appData, target)).toBe(target)
    expect(existsSync(join(appData, 'ignobles-atelier'))).toBe(true)
    const fresh = setup()
    expect(adoptLegacyData(fresh.appData, fresh.target)).toBe(fresh.target)
  })
})
