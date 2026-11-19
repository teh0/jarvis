import { mkdirSync, mkdtempSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import { declareProject } from './db.js'
import { checkIconPath, iconEntryOf, withIconEntry } from './iconPath.js'
import { iconSettings, previewIconPath, projectIcon, removeIconPath, removeProjectIcon, setIconPath, setProjectIcon } from './projectIcon.js'

beforeAll(() => {
  process.env['ATELIER_BASE'] = join(mkdtempSync(join(tmpdir(), 'icon-db-')), 'atelier.db')
})

const PNG = Buffer.concat([Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'), Buffer.alloc(32)])

/** A fake repo: each path gets a PNG, or the text given; declared to Jarvis, with a jarvis.yaml when one is given. */
function fakeRepo(files: Record<string, string | Buffer>, yaml: string | null = null): string {
  const r = mkdtempSync(join(tmpdir(), 'depot-'))
  for (const [path, body] of Object.entries({ ...files, ...(yaml === null ? {} : { '.jarvis/jarvis.yaml': yaml }) })) {
    mkdirSync(join(r, path, '..'), { recursive: true })
    writeFileSync(join(r, path), body)
  }
  declareProject(r, r.split('/').at(-1)!, 'Tidepool')
  return r
}
const yamlOf = (r: string): string => readFileSync(join(r, '.jarvis', 'jarvis.yaml'), 'utf8')

describe('a path given for the icon', () => {
  it('is a file of the repo, an image by its name and its first bytes', () => {
    const r = fakeRepo({ 'art/icon.png': PNG, 'art/fake.png': 'not a png', 'art/mark.svg': '<svg viewBox="0 0 1 1"/>', 'notes.txt': 'x' })
    expect(checkIconPath(r, 'art/icon.png')).toMatchObject({ ok: true, path: 'art/icon.png', type: 'image/png' })
    expect(checkIconPath(r, join(r, 'art/mark.svg'))).toMatchObject({ ok: true, path: 'art/mark.svg' })
    expect(checkIconPath(r, 'art/fake.png')).toMatchObject({ ok: false, reason: expect.stringContaining('pas une image') })
    expect(checkIconPath(r, 'notes.txt')).toMatchObject({ ok: false, reason: expect.stringContaining('pas une image') })
    expect(checkIconPath(r, 'art')).toMatchObject({ ok: false })
    expect(checkIconPath(r, 'art/gone.png')).toMatchObject({ ok: false, reason: expect.stringContaining('art/gone.png') })
    expect(checkIconPath(r, '  ')).toMatchObject({ ok: false })
  })

  it('never leads out of the repo: no `..`, no absolute path elsewhere, no link out', () => {
    const outside = fakeRepo({ 'secret.png': PNG })
    const r = fakeRepo({ 'icon.png': PNG })
    symlinkSync(join(outside, 'secret.png'), join(r, 'link.png'))
    symlinkSync(join(r, 'icon.png'), join(r, 'inner.png'))
    for (const p of ['../secret.png', `../${outside.split('/').at(-1)}/secret.png`, join(outside, 'secret.png'), 'link.png', '.'])
      expect(checkIconPath(r, p)).toMatchObject({ ok: false })
    expect(checkIconPath(r, 'link.png')).toMatchObject({ reason: expect.stringContaining('hors du dépôt') })
    expect(checkIconPath(r, 'inner.png')).toMatchObject({ ok: true, path: 'inner.png' })
  })
})

describe('`icon:` in jarvis.yaml', () => {
  it('is written on its line alone, the rest of the file byte for byte, and taken out the same way', () => {
    const before = 'name: Tidepool # le nom\n\nfigma:\n  - name: UI\n    url: https://www.figma.com/design/k/UI\n'
    const set = withIconEntry(before, 'ios/Runner/Icon 1024.png')
    expect(set).toBe(`${before}icon: ios/Runner/Icon 1024.png\n`)
    expect(iconEntryOf(set)).toBe('ios/Runner/Icon 1024.png')
    const changed = withIconEntry(set, 'art/icon.png')
    expect(changed).toBe(`${before}icon: art/icon.png\n`)
    expect(withIconEntry(changed, null)).toBe(before)
    expect(withIconEntry(before, null)).toBe(before)
    expect(withIconEntry('name: X', 'a.png')).toBe('name: X\nicon: a.png\n')
  })

  it('quotes what YAML would read otherwise, and refuses a file that doesn’t read', () => {
    expect(iconEntryOf(withIconEntry('', '#art: icon.png'))).toBe('#art: icon.png')
    expect(() => withIconEntry('name: [', 'a.png')).toThrow()
  })
})

describe("a project's icon", () => {
  it('is the image chosen, else the path named, else what is found, else nothing', () => {
    const r = fakeRepo({ 'web/favicon.png': PNG, 'art/brand.png': PNG }, 'name: Tidepool\n')
    expect(projectIcon(r)).toMatchObject({ source: 'web', path: 'web/favicon.png', url: expect.stringMatching(/^data:image\/png;base64,/) })
    setIconPath(r, 'art/brand.png')
    expect(yamlOf(r)).toBe('name: Tidepool\nicon: art/brand.png\n')
    expect(projectIcon(r)).toMatchObject({ source: 'path', path: 'art/brand.png' })
    setProjectIcon(r, new Uint8Array([1, 2, 3]), 'image/jpeg')
    expect(projectIcon(r)).toEqual({ source: 'image', url: 'data:image/jpeg;base64,AQID', path: '' })
    removeProjectIcon(r)
    expect(projectIcon(r)?.source).toBe('path')
    const back = removeIconPath(r)
    expect(yamlOf(r)).toBe('name: Tidepool\n')
    expect(back).toMatchObject({ named: '', icon: { source: 'web' }, found: { path: 'web/favicon.png' } })
    expect(projectIcon(fakeRepo({}))).toBeNull()
  })

  it('gives the design’s logo drawn in currentColor as a mark, which takes the screen’s ink', () => {
    const r = fakeRepo({ '.jarvis/design/logo/logo.svg': '<svg viewBox="0 0 96 96"><path fill="currentColor" d="M0 0h96v96z"/></svg>' })
    expect(projectIcon(r)).toMatchObject({ source: 'design', path: '.jarvis/design/logo/logo.svg', mono: true, url: expect.stringMatching(/^data:image\/svg\+xml;base64,/) })
  })

  it('skips a path that doesn’t hold anymore, and the settings say why', () => {
    const r = fakeRepo({ 'web/favicon.png': PNG }, 'name: Tidepool\nicon: art/gone.png\n')
    expect(projectIcon(r)?.source).toBe('web')
    expect(iconSettings(r)).toMatchObject({ named: 'art/gone.png', namedError: expect.stringContaining('art/gone.png'), writable: true, image: false })
  })

  it('refuses to write a path that isn’t an image of the repo, or into a repo without a jarvis.yaml', () => {
    const r = fakeRepo({ 'notes.txt': 'x', 'icon.png': PNG }, 'name: Tidepool\n')
    expect(() => setIconPath(r, 'notes.txt')).toThrow()
    expect(() => setIconPath(r, '../x.png')).toThrow()
    expect(yamlOf(r)).toBe('name: Tidepool\n')
    const bare = fakeRepo({ 'icon.png': PNG })
    expect(iconSettings(bare).writable).toBe(false)
    expect(() => setIconPath(bare, 'icon.png')).toThrow(/jarvis\.yaml/)
  })

  it('previews a path before it is written', () => {
    const r = fakeRepo({ 'icon.png': PNG }, '')
    expect(previewIconPath(r, 'icon.png')).toMatchObject({ ok: true, icon: { source: 'path', path: 'icon.png' } })
    expect(previewIconPath(r, 'nope.png')).toMatchObject({ ok: false })
    expect(yamlOf(r)).toBe('')
  })

  it('refuses an image chosen in Jarvis that is not one, or too heavy', () => {
    const r = fakeRepo({})
    expect(() => setProjectIcon(r, new Uint8Array(3), 'application/pdf')).toThrow()
    expect(() => setProjectIcon(r, new Uint8Array(3 * 1024 * 1024), 'image/png')).toThrow()
  })
})
