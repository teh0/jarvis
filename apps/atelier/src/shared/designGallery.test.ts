import { describe, expect, it } from 'vitest'
import { captureFile, galleryConfig, isEntry, modeOf, parseGalleryList } from './designGallery.js'

describe('the gallery as canvas.json declares it', () => {
  it("takes a component's entry in lowercase slugs, three parts or more, and the whole gallery", () => {
    for (const id of ['components/task-row/en-retard', 'components/forms/field/error', '/']) expect(isEntry(id)).toBe(true)
    for (const id of ['screens/1-0-aujourdhui/vide', 'components/today', 'Components/today/vide', 'components/1.0/vide', 'components/a/b/', '../a/b/c', 'a b/c/d', '', 3, null]) expect(isEntry(id)).toBe(false)
  })

  it('reads the gallery when it says how to build and open the app, iOS unless told', () => {
    const g = { build: 'flutter build ios', app: 'build/Runner.app', bundle: 'com.example.coche' }
    expect(galleryConfig({ gallery: g })).toEqual({ platform: 'ios', ...g })
    expect(galleryConfig({ gallery: { ...g, platform: 'android' } })?.platform).toBe('android')
    expect(galleryConfig({ gallery: { ...g, bundle: '' } })).toBeNull()
    expect(galleryConfig({ gallery: { ...g, app: '../elsewhere/Runner.app' } })).toBeNull()
    expect(galleryConfig({ gallery: { ...g, app: '/Applications/Runner.app' } })).toBeNull()
    expect(galleryConfig({})).toBeNull()
  })

  it('shows an entry light unless its frame says dark', () => {
    expect([modeOf('dark'), modeOf('light'), modeOf(undefined), modeOf('sombre')]).toEqual(['dark', 'light', 'light', 'light'])
  })
})

describe('the list the app writes after each build', () => {
  it('reads its entries in order, their parts from the id, a title, light unless dark', () => {
    const list = parseGalleryList(JSON.stringify([
      { id: 'components/task-row/en-retard', title: 'En retard', kind: 'components', name: 'task-row', state: 'en-retard' },
      { id: 'components/task-row/done', title: 'Fait', mode: 'dark' },
      { id: 'components/forms/field/error' },
    ]))
    expect(list).toEqual({
      entries: [
        { id: 'components/task-row/en-retard', title: 'En retard', name: 'task-row', state: 'en-retard', mode: 'light' },
        { id: 'components/task-row/done', title: 'Fait', name: 'task-row', state: 'done', mode: 'dark' },
        { id: 'components/forms/field/error', title: 'error', name: 'forms/field', state: 'error', mode: 'light' },
      ],
      problems: [],
    })
    // As Jarvis stores it, with the build it came from.
    expect(parseGalleryList(JSON.stringify({ stamp: 'abc', entries: [{ id: 'components/a/b' }] }))).toMatchObject({ entries: [{ id: 'components/a/b' }] })
  })

  it('leaves out an entry it cannot read, saying why; a file that is no list is said', () => {
    const list = parseGalleryList(JSON.stringify([
      { id: 'screens/1-0-aujourdhui/vide' },
      { id: 'components/Today/vide' },
      { id: 'components/a/b', state: 'c' },
      { id: 'components/a/b', kind: 'screens' },
      { id: 'components/a/b' },
      { id: 'components/a/b', title: 'again' },
      { id: 'components/a/b', mode: 'dark' },
      null,
    ]))
    expect('entries' in list && list.entries.map((e) => `${e.id} ${e.mode}`)).toEqual(['components/a/b light', 'components/a/b dark'])
    expect('problems' in list && list.problems).toEqual([
      'entry 1: « screens/1-0-aujourdhui/vide » is not components/<name>/<state> in lowercase slugs',
      'entry 2: « components/Today/vide » is not components/<name>/<state> in lowercase slugs',
      'components/a/b: its state « c » is not its id\'s',
      'components/a/b: its kind « screens » is not its id\'s',
      'components/a/b: listed twice',
      'entry 8: no id',
    ])
    expect(parseGalleryList('{')).toMatchObject({ error: expect.stringMatching(/^not valid JSON/) })
    expect(parseGalleryList('{"a":1}')).toEqual({ error: 'not a list of entries' })
  })

  it("puts an entry's capture in the design system's folder, its dark twin beside", () => {
    expect(captureFile({ name: 'task-row', state: 'en-retard', mode: 'light' })).toBe('system/captures/task-row-en-retard.png')
    expect(captureFile({ name: 'task-row', state: 'done', mode: 'dark' })).toBe('system/captures/task-row-done-dark.png')
    expect(captureFile({ name: 'forms/field', state: 'error', mode: 'light' })).toBe('system/captures/forms-field-error.png')
  })
})
