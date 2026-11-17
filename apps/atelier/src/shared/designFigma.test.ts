import { describe, expect, it } from 'vitest'
import { changedSinceImport, figmaImportOf } from './designFigma.js'
import { t } from './i18n/index.js'

describe('the tokens taken from a Figma file', () => {
  it('reads the stamp `design-tokens` writes in tokens.json, and nothing else for one', () => {
    const tokens = (ext: unknown): string => JSON.stringify({ $description: 'x', $extensions: ext, palette: {} })
    expect(figmaImportOf(tokens({ 'jarvis.figma': { file: 'Tp0FigmaUi8', importedAt: '2026-10-21T09:00:00Z' } }))).toEqual({ file: 'Tp0FigmaUi8', importedAt: '2026-10-21T09:00:00Z' })
    expect(figmaImportOf(tokens({ 'jarvis.figma': { file: '../x', importedAt: '2026-10-21T09:00:00Z' } }))).toBeNull()
    expect(figmaImportOf(tokens({ 'jarvis.figma': { file: 'Abc', importedAt: 'yesterday' } }))).toBeNull()
    expect(figmaImportOf(tokens({ mode: {} }))).toBeNull()
    expect(figmaImportOf('{')).toBeNull()
    expect(figmaImportOf(null)).toBeNull()
  })

  it('says the file changed since the import only when it did, and both dates are known', () => {
    expect(changedSinceImport('2026-10-21T09:00:00Z', '2026-11-15T10:00:00Z')).toBe(true)
    expect(changedSinceImport('2026-10-21T09:00:00Z', '2026-10-20T10:00:00Z')).toBe(false)
    expect(changedSinceImport(null, '2026-11-15T10:00:00Z')).toBe(false)
    expect(changedSinceImport('2026-10-21T09:00:00Z', null)).toBe(false)
  })

  it('words it as the file having moved, to check — Figma doesn’t tell which part without Enterprise', () => {
    expect(t('canvas.figma.changed')).toBe('Le fichier Figma a bougé depuis l’import des tokens — à vérifier')
  })
})
