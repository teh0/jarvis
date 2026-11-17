import { existsSync, mkdtempSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, describe, expect, it } from 'vitest'
import { readFigmaMap } from '../shared/designFigma.js'
import { figmaThumbResponse, forgetFigmaFacts, readFigmaView, thumbName, type FigmaFetch } from './designFigma.js'

const map = readFigmaMap(
  JSON.stringify({ figma: { file: 'Tp0FigmaUi8', name: 'Tidepool — UI', pages: { brand: '1:1', screens: '3:1', system: '9:9' }, tokens: { importedAt: '2026-10-21T09:00:00Z' } } }),
)!

/** Figma as the tests have it: a file last changed at `lastModified`, its pages `1:1` and `3:1`; every call kept. */
function figma(lastModified: string): { fetch: FigmaFetch; calls: string[] } {
  const calls: string[] = []
  const none = async (): Promise<ArrayBuffer> => new ArrayBuffer(0)
  const fetch: FigmaFetch = async (url, init) => {
    calls.push(url)
    if (url.includes('api.figma.com') && init.headers['X-Figma-Token'] !== 'secret') return { status: 403, json: async () => ({}), arrayBuffer: none }
    const ids = decodeURIComponent(/ids=([^&]+)/.exec(url)?.[1] ?? '').split(',')
    if (url.includes('/nodes?')) return { status: 200, json: async () => ({ lastModified, nodes: Object.fromEntries(ids.map((id) => [id, ['1:1', '3:1'].includes(id) ? { document: { id } } : null])) }), arrayBuffer: none }
    if (url.includes('/files/')) return { status: 200, json: async () => ({ lastModified }), arrayBuffer: none }
    if (url.includes('/images/')) return { status: 200, json: async () => ({ images: Object.fromEntries(ids.map((id) => [id, `https://s3.example/${id}.png`])) }), arrayBuffer: none }
    return { status: 200, json: async () => ({}), arrayBuffer: async () => new Uint8Array([137, 80, 78, 71]).buffer }
  }
  return { fetch, calls }
}

const access = { token: 'secret', partition: 'persist:figma-client' }
let data = ''
beforeEach(() => {
  data = mkdtempSync(join(tmpdir(), 'figma-view-'))
  forgetFigmaFacts()
})

describe('the pages the design keeps in Figma', () => {
  it('draws each page once per state of the file, says a deleted one and that the file changed since the import', async () => {
    const f = figma('2026-11-15T10:00:00Z')
    const view = await readFigmaView(map, { tokenFor: () => access, fetch: f.fetch, data })
    expect(view).toMatchObject({ state: 'ok', changed: true, partition: 'persist:figma-client' })
    expect(view.pages['Tp0FigmaUi8/1:1']).toEqual({
      thumb: `atelier://figma-thumb/${thumbName('Tp0FigmaUi8', '1:1', '2026-11-15T10:00:00Z')}`,
      missing: false,
      url: 'https://www.figma.com/design/Tp0FigmaUi8/?node-id=1-1',
    })
    expect(view.pages['Tp0FigmaUi8/9:9']).toMatchObject({ thumb: null, missing: true })
    // One question about the file, one for the pictures of the pages still there, then each picture.
    expect(f.calls.filter((u) => u.includes('api.figma.com'))).toEqual([
      'https://api.figma.com/v1/files/Tp0FigmaUi8/nodes?ids=1%3A1%2C3%3A1%2C9%3A9&depth=1',
      'https://api.figma.com/v1/images/Tp0FigmaUi8?ids=1%3A1%2C3%3A1&format=png&scale=0.25',
    ])
    expect(readdirSync(join(data, 'figma-thumbs'))).toHaveLength(2)

    // Read again within the minute: Figma isn't asked; the pictures are kept.
    const again = figma('2026-11-15T10:00:00Z')
    await readFigmaView(map, { tokenFor: () => access, fetch: again.fetch, data })
    expect(again.calls).toEqual([])

    // The file changed: each page drawn again, its old picture gone.
    forgetFigmaFacts()
    const next = await readFigmaView(map, { tokenFor: () => access, fetch: figma('2026-11-16T08:00:00Z').fetch, data })
    expect(next.pages['Tp0FigmaUi8/3:1'].thumb).toContain(thumbName('Tp0FigmaUi8', '3:1', '2026-11-16T08:00:00Z'))
    expect(readdirSync(join(data, 'figma-thumbs'))).toHaveLength(2)
    expect(existsSync(join(data, 'figma-thumbs', thumbName('Tp0FigmaUi8', '3:1', '2026-11-15T10:00:00Z')))).toBe(false)
  })

  it('reads only the file’s last change when no page is linked, and says the tokens current when it came before', async () => {
    const tokensOnly = readFigmaMap(JSON.stringify({ figma: { file: 'Tp0FigmaUi8', tokens: { importedAt: '2026-10-21T09:00:00Z' } } }))!
    const f = figma('2026-10-20T10:00:00Z')
    expect(await readFigmaView(tokensOnly, { tokenFor: () => access, fetch: f.fetch, data })).toMatchObject({ state: 'ok', changed: false, pages: {} })
    expect(f.calls).toEqual(['https://api.figma.com/v1/files/Tp0FigmaUi8?depth=1'])
  })

  it('still links every page without a token, and asks nothing', async () => {
    const f = figma('2026-11-15T10:00:00Z')
    const view = await readFigmaView(map, { tokenFor: () => null, fetch: f.fetch, data })
    expect(view).toMatchObject({ state: 'noToken', partition: null, changed: false })
    expect(f.calls).toEqual([])
    expect(view.pages['Tp0FigmaUi8/3:1']).toEqual({ thumb: null, missing: false, url: 'https://www.figma.com/design/Tp0FigmaUi8/?node-id=3-1' })
  })

  it('says a refused token, and a Figma out of reach', async () => {
    expect((await readFigmaView(map, { tokenFor: () => ({ ...access, token: 'expired' }), fetch: figma('x').fetch, data })).state).toBe('forbidden')
    const down: FigmaFetch = async () => {
      throw new Error('offline')
    }
    expect((await readFigmaView(map, { tokenFor: () => access, fetch: down, data })).state).toBe('network')
  })

  it('serves only a picture’s own name', () => {
    expect(figmaThumbResponse(data, '../secrets.png').status).toBe(404)
    expect(figmaThumbResponse(data, thumbName('a', '1:1', 'x')).status).toBe(404)
  })
})
