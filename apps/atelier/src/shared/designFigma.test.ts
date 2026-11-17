import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { AssetFile } from './canvas.js'
import { designIndex, parseRegistry } from './designDeliverables.js'
import { changedSinceImport, figmaUrl, readFigmaMap } from './designFigma.js'

// As skills/design/figma.md tells a session to write it: the file, a page per deliverable, never a frame.
const manifest = JSON.stringify({
  sections: [{ title: 'Fondations', deliverable: 'tokens', frames: [{ file: 'tokens.json' }] }],
  figma: {
    url: 'https://www.figma.com/design/Tp0FigmaUi8/Tidepool-UI?node-id=0-1',
    name: 'Tidepool — UI',
    pages: { logo: '1:1', brand: '1-1', screens: '3:1', system: 'I2:1;3:4', flows: 7 },
    tokens: { importedAt: '2026-10-21T09:00:00Z' },
  },
})

describe('a design that lives in Figma', () => {
  it('reads the file from its link, and one page per deliverable, as Figma writes a node', () => {
    expect(readFigmaMap(manifest)).toEqual({
      file: 'Tp0FigmaUi8',
      url: 'https://www.figma.com/design/Tp0FigmaUi8/Tidepool-UI?node-id=0-1',
      name: 'Tidepool — UI',
      // A link's `1-1` is the node `1:1`; anything else but a page's id is left out.
      pages: { logo: { file: 'Tp0FigmaUi8', node: '1:1' }, brand: { file: 'Tp0FigmaUi8', node: '1:1' }, screens: { file: 'Tp0FigmaUi8', node: '3:1' } },
      importedAt: '2026-10-21T09:00:00Z',
    })
  })

  it('takes a file key alone, its address built; holds no map without a key, or a manifest that doesn’t parse', () => {
    expect(readFigmaMap(JSON.stringify({ figma: { file: 'Abc', tokens: { importedAt: 'yesterday' } } }))).toEqual({
      file: 'Abc',
      url: 'https://www.figma.com/design/Abc/',
      name: '',
      pages: {},
      importedAt: null,
    })
    expect(readFigmaMap(null)).toBeNull()
    expect(readFigmaMap('{')).toBeNull()
    expect(readFigmaMap(JSON.stringify({ sections: [] }))).toBeNull()
    expect(readFigmaMap(JSON.stringify({ figma: { file: '../x' } }))).toBeNull()
    expect(readFigmaMap(JSON.stringify({ figma: { url: 'https://evil.example/design/Abc/x' } }))).toBeNull()
  })

  it('opens a page in Figma’s editor, as its link is written', () => {
    expect(figmaUrl('Tp0FigmaUi8', '3:1')).toBe('https://www.figma.com/design/Tp0FigmaUi8/?node-id=3-1')
    expect(figmaUrl('Tp0FigmaUi8')).toBe('https://www.figma.com/design/Tp0FigmaUi8/')
  })

  it('says the file changed since the tokens’ import only when it did, and both dates are known', () => {
    expect(changedSinceImport('2026-10-21T09:00:00Z', '2026-11-15T10:00:00Z')).toBe(true)
    expect(changedSinceImport('2026-10-21T09:00:00Z', '2026-10-20T10:00:00Z')).toBe(false)
    expect(changedSinceImport(null, '2026-11-15T10:00:00Z')).toBe(false)
    expect(changedSinceImport('2026-10-21T09:00:00Z', null)).toBe(false)
  })

  it('marks a deliverable « in Figma » when nothing of it is here, and keeps the page of one made here too', () => {
    const registry = parseRegistry(readFileSync(join(__dirname, '../../../../skills/design/deliverables.yaml'), 'utf8'))
    const files: AssetFile[] = [{ path: 'tokens.json', mtime: 1 }, { path: 'screens/3-1-reserver.md', mtime: 1 }]
    const index = designIndex(registry, files, new Set(), { logo: { why: 'Fait par le client' } }, 0, readFigmaMap(manifest))
    const by = Object.fromEntries(index.phases.flatMap((p) => p.deliverables).map((d) => [d.id, d]))
    // Linked wins over a skip: the session said where it is.
    expect(by.logo).toMatchObject({ state: 'figma', files: [], figma: { node: '1:1' } })
    expect(by.screens).toMatchObject({ state: 'done', figma: { node: '3:1' } })
    expect(by.tokens.figma).toBeUndefined()
    expect(by.wireframes.state).toBe('todo')
    expect(index.figma).toEqual({ file: 'Tp0FigmaUi8', url: 'https://www.figma.com/design/Tp0FigmaUi8/Tidepool-UI?node-id=0-1', name: 'Tidepool — UI', importedAt: '2026-10-21T09:00:00Z' })
    expect(designIndex(registry, files, new Set(), {}).figma).toBeUndefined()
  })
})
