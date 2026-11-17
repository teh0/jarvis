import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { AssetFile } from './canvas.js'
import { designIndex, parseRegistry } from './designDeliverables.js'
import { changedSinceImport, figmaFrameUrl, readFigmaMap } from './designFigma.js'

// As skills/design/figma.md tells a session to write it.
const manifest = JSON.stringify({
  sections: [{ title: 'Fondations', deliverable: 'tokens', frames: [{ file: 'tokens.json' }] }],
  figma: {
    file: 'Tp0FigmaUi8',
    name: 'Tidepool — UI',
    frames: {
      logo: [{ node: '1:10', title: 'Logo' }],
      screens: [{ node: '3:20', title: 'Réserver un créneau' }, { node: '3-40' }, { node: '7:1', title: 'Ailleurs', file: 'Other42' }],
      brand: [{ node: 'not a node' }, { node: '1:20', file: 'bad key!' }],
    },
    tokens: { importedAt: '2026-10-21T09:00:00Z' },
  },
})

describe('a design that lives in Figma', () => {
  it('reads the session’s map: the file, each deliverable’s frames by node id, the tokens’ import', () => {
    expect(readFigmaMap(manifest)).toEqual({
      file: 'Tp0FigmaUi8',
      name: 'Tidepool — UI',
      frames: {
        logo: [{ file: 'Tp0FigmaUi8', node: '1:10', title: 'Logo' }],
        // A link's `3-40` is the node `3:40`; a frame of another file keeps its own key; no title: its node.
        screens: [
          { file: 'Tp0FigmaUi8', node: '3:20', title: 'Réserver un créneau' },
          { file: 'Tp0FigmaUi8', node: '3:40', title: '3:40' },
          { file: 'Other42', node: '7:1', title: 'Ailleurs' },
        ],
      },
      importedAt: '2026-10-21T09:00:00Z',
    })
  })

  it('holds no map without a readable file key, a manifest that doesn’t parse, or none', () => {
    expect(readFigmaMap(null)).toBeNull()
    expect(readFigmaMap('{')).toBeNull()
    expect(readFigmaMap(JSON.stringify({ sections: [] }))).toBeNull()
    expect(readFigmaMap(JSON.stringify({ figma: { file: '../x' } }))).toBeNull()
    expect(readFigmaMap(JSON.stringify({ figma: { file: 'Abc', tokens: { importedAt: 'yesterday' } } }))).toEqual({ file: 'Abc', name: '', frames: {}, importedAt: null })
  })

  it('opens a frame in Figma’s editor, as its link is written', () => {
    expect(figmaFrameUrl('Tp0FigmaUi8', '3:20')).toBe('https://www.figma.com/design/Tp0FigmaUi8/?node-id=3-20')
  })

  it('says the file changed since the tokens’ import only when it did, and both dates are known', () => {
    expect(changedSinceImport('2026-10-21T09:00:00Z', '2026-11-15T10:00:00Z')).toBe(true)
    expect(changedSinceImport('2026-10-21T09:00:00Z', '2026-10-20T10:00:00Z')).toBe(false)
    expect(changedSinceImport(null, '2026-11-15T10:00:00Z')).toBe(false)
    expect(changedSinceImport('2026-10-21T09:00:00Z', null)).toBe(false)
  })

  it('marks a deliverable « in Figma » when nothing of it is here, and links one made here too', () => {
    const registry = parseRegistry(readFileSync(join(__dirname, '../../../../skills/design/deliverables.yaml'), 'utf8'))
    const files: AssetFile[] = [{ path: 'tokens.json', mtime: 1 }, { path: 'screens/3-1-reserver.md', mtime: 1 }]
    const index = designIndex(registry, files, new Set(), { logo: { why: 'gone' } }, 0, readFigmaMap(manifest))
    const by = Object.fromEntries(index.phases.flatMap((p) => p.deliverables).map((d) => [d.id, d]))
    // Linked wins over a skip: the session mapped it.
    expect(by.logo).toMatchObject({ state: 'figma', files: [], figma: [{ node: '1:10' }] })
    expect(by.screens.state).toBe('done')
    expect(by.screens.figma).toHaveLength(3)
    expect(by.tokens.figma).toBeUndefined()
    expect(by.brand.state).toBe('todo')
    expect(index.figma).toEqual({ file: 'Tp0FigmaUi8', name: 'Tidepool — UI', importedAt: '2026-10-21T09:00:00Z' })
    expect(designIndex(registry, files, new Set(), {}).figma).toBeUndefined()
  })
})
