import { existsSync, mkdtempSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, describe, expect, it } from 'vitest'
import type { FigmaEntry } from '../shared/designFigma.js'
import { figmaThumbResponse, forgetFigmaFacts, readFigmaView, thumbName, type FigmaFetch } from './designFigma.js'

// As a foundation's `jarvis.yaml` lists them, a note in the person's words each.
const entries: FigmaEntry[] = [
  { name: 'Tidepool — UI', url: 'https://www.figma.com/design/Tp0FigmaUi8/Tidepool-UI', note: 'Design validé par le client : fait foi' },
  { name: 'Ancienne app', url: 'https://www.figma.com/design/Gone42/Old', note: '' },
]
const imported = { file: 'Tp0FigmaUi8', importedAt: '2026-10-21T09:00:00Z' }

/** Figma as the tests have it: the file `Tp0FigmaUi8` last changed at `lastModified`, `Gone42` deleted; every call kept. */
function figma(lastModified: string): { fetch: FigmaFetch; calls: string[] } {
  const calls: string[] = []
  const none = async (): Promise<ArrayBuffer> => new ArrayBuffer(0)
  const fetch: FigmaFetch = async (url, init) => {
    calls.push(url)
    if (url.startsWith('https://s3.example/')) return { status: 200, json: async () => ({}), arrayBuffer: async () => new Uint8Array([137, 80, 78, 71]).buffer }
    if (init.headers['X-Figma-Token'] !== 'secret') return { status: 403, json: async () => ({}), arrayBuffer: none }
    if (url.includes('/files/Gone42')) return { status: 404, json: async () => ({ status: 404, err: 'Not found' }), arrayBuffer: none }
    return { status: 200, json: async () => ({ name: 'Tidepool — UI', lastModified, thumbnailUrl: `https://s3.example/thumb-${lastModified}.png` }), arrayBuffer: none }
  }
  return { fetch, calls }
}

const access = { token: 'secret', partition: 'persist:figma-client' }
let data = ''
beforeEach(() => {
  data = mkdtempSync(join(tmpdir(), 'figma-view-'))
  forgetFigmaFacts()
})

describe('the project’s Figma files on the Design page', () => {
  it('shows each file with its note and its picture, a deleted one said, and that the tokens’ file changed since', async () => {
    const f = figma('2026-11-15T10:00:00Z')
    const view = await readFigmaView(entries, imported, { tokenFor: () => access, fetch: f.fetch, data })
    expect(view.tokensChanged).toBe(true)
    expect(view.files).toEqual([
      { ...entries[0], state: 'ok', missing: false, partition: 'persist:figma-client', thumb: `atelier://figma-thumb/${thumbName('Tp0FigmaUi8', '2026-11-15T10:00:00Z')}` },
      { ...entries[1], state: 'ok', missing: true, partition: 'persist:figma-client', thumb: null },
    ])
    expect(f.calls).toEqual([
      'https://api.figma.com/v1/files/Tp0FigmaUi8?depth=1',
      'https://s3.example/thumb-2026-11-15T10:00:00Z.png',
      'https://api.figma.com/v1/files/Gone42?depth=1',
    ])

    // Read again within the minute: Figma isn't asked, the picture is kept.
    const again = figma('2026-11-15T10:00:00Z')
    await readFigmaView(entries, imported, { tokenFor: () => access, fetch: again.fetch, data })
    expect(again.calls).toEqual([])

    // The file changed: its picture fetched again, the old one gone.
    forgetFigmaFacts()
    const next = await readFigmaView(entries, imported, { tokenFor: () => access, fetch: figma('2026-11-16T08:00:00Z').fetch, data })
    expect(next.files[0].thumb).toContain(thumbName('Tp0FigmaUi8', '2026-11-16T08:00:00Z'))
    expect(readdirSync(join(data, 'figma-thumbs'))).toEqual([thumbName('Tp0FigmaUi8', '2026-11-16T08:00:00Z')])
    expect(existsSync(join(data, 'figma-thumbs', thumbName('Tp0FigmaUi8', '2026-11-15T10:00:00Z')))).toBe(false)
  })

  it('says the tokens current when the file’s last change came before their import, or when none came from it', async () => {
    expect((await readFigmaView(entries, imported, { tokenFor: () => access, fetch: figma('2026-10-20T10:00:00Z').fetch, data })).tokensChanged).toBe(false)
    forgetFigmaFacts()
    expect((await readFigmaView(entries, null, { tokenFor: () => access, fetch: figma('2026-11-15T10:00:00Z').fetch, data })).tokensChanged).toBe(false)
  })

  it('still lists every file without a token, and asks nothing', async () => {
    const f = figma('2026-11-15T10:00:00Z')
    const view = await readFigmaView(entries, imported, { tokenFor: () => null, fetch: f.fetch, data })
    expect(view.files.map((x) => [x.state, x.note, x.partition])).toEqual([
      ['noToken', 'Design validé par le client : fait foi', null],
      ['noToken', '', null],
    ])
    expect(f.calls).toEqual([])
  })

  it('says a refused token, and a Figma out of reach', async () => {
    const refused = await readFigmaView(entries, imported, { tokenFor: () => ({ ...access, token: 'expired' }), fetch: figma('x').fetch, data })
    expect(refused.files.map((x) => x.state)).toEqual(['forbidden', 'forbidden'])
    const down: FigmaFetch = async () => {
      throw new Error('offline')
    }
    expect((await readFigmaView(entries, imported, { tokenFor: () => access, fetch: down, data })).files[0].state).toBe('network')
  })

  it('serves only a picture’s own name', () => {
    expect(figmaThumbResponse(data, '../secrets.png').status).toBe(404)
    expect(figmaThumbResponse(data, thumbName('a', 'x')).status).toBe(404)
  })
})
