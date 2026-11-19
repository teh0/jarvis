import { describe, expect, it } from 'vitest'
import { captureFile, galleryConfig, isEntry, modeOf, parseGalleryList, screensOf, screenTitle, sitemapScreens } from './designGallery.js'

describe('the gallery as canvas.json declares it', () => {
  it('takes an entry in lowercase slugs, three parts or more, and the whole gallery', () => {
    for (const id of ['screens/1-0-aujourdhui/vide', 'components/task-row/en-retard', 'components/forms/field/error', '/']) expect(isEntry(id)).toBe(true)
    for (const id of ['screens/today', 'Screens/today/vide', 'screens/1.0/vide', 'screens/a/b/', '../a/b/c', 'a b/c/d', '', 3, null]) expect(isEntry(id)).toBe(false)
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
      { id: 'screens/1-0-aujourdhui/normal', title: 'Normal', mode: 'dark' },
      { id: 'components/forms/field/error' },
    ]))
    expect(list).toEqual({
      entries: [
        { id: 'components/task-row/en-retard', title: 'En retard', kind: 'components', name: 'task-row', state: 'en-retard', mode: 'light' },
        { id: 'screens/1-0-aujourdhui/normal', title: 'Normal', kind: 'screens', name: '1-0-aujourdhui', state: 'normal', mode: 'dark' },
        { id: 'components/forms/field/error', title: 'error', kind: 'components', name: 'forms/field', state: 'error', mode: 'light' },
      ],
      problems: [],
    })
    // As Jarvis stores it, with the build it came from.
    expect(parseGalleryList(JSON.stringify({ stamp: 'abc', entries: [{ id: 'screens/a/b' }] }))).toMatchObject({ entries: [{ id: 'screens/a/b' }] })
  })

  it('leaves out an entry it cannot read, saying why; a file that is no list is said', () => {
    const list = parseGalleryList(JSON.stringify([
      { id: 'widgets/task-row/a' },
      { id: 'screens/Today/vide' },
      { id: 'screens/a/b', state: 'c' },
      { id: 'screens/a/b' },
      { id: 'screens/a/b', title: 'again' },
      { id: 'screens/a/b', mode: 'dark' },
      null,
    ]))
    expect('entries' in list && list.entries.map((e) => `${e.id} ${e.mode}`)).toEqual(['screens/a/b light', 'screens/a/b dark'])
    expect('problems' in list && list.problems).toEqual([
      'entry 1: « widgets/task-row/a » is not <components|screens>/<name>/<state> in lowercase slugs',
      'entry 2: « screens/Today/vide » is not <components|screens>/<name>/<state> in lowercase slugs',
      'screens/a/b: its state « c » is not its id\'s',
      'screens/a/b: listed twice',
      'entry 7: no id',
    ])
    expect(parseGalleryList('{')).toMatchObject({ error: expect.stringMatching(/^not valid JSON/) })
    expect(parseGalleryList('{"a":1}')).toEqual({ error: 'not a list of entries' })
  })

  it('says a screen is in the app when one of its entries says it is wired, in the gallery otherwise', () => {
    const list = parseGalleryList(JSON.stringify([
      { id: 'components/task-row/en-retard', wired: true },
      { id: 'screens/1-0-aujourdhui/vide' },
      { id: 'screens/1-0-aujourdhui/normal', wired: true },
      { id: 'screens/2-0-reglages/normal', wired: 'true' },
      { id: 'screens/3-0-profil/normal', wired: 'yes' },
    ]))
    if ('error' in list) throw new Error(list.error)
    expect(list.entries.map((e) => e.wired ?? false)).toEqual([true, false, true, true, false])
    expect(screensOf(list)).toEqual([
      { name: '1-0-aujourdhui', wired: true },
      { name: '2-0-reglages', wired: true },
      { name: '3-0-profil', wired: false },
    ])
  })

  it("puts an entry's capture in its deliverable's folder, its dark twin beside", () => {
    expect(captureFile({ kind: 'components', name: 'task-row', state: 'en-retard', mode: 'light' })).toBe('system/captures/task-row-en-retard.png')
    expect(captureFile({ kind: 'screens', name: '1-0-aujourdhui', state: 'normal', mode: 'dark' })).toBe('screens/captures/1-0-aujourdhui-normal-dark.png')
    expect(captureFile({ kind: 'components', name: 'forms/field', state: 'error', mode: 'light' })).toBe('system/captures/forms-field-error.png')
  })

  it('titles a screen by its sitemap number and name, its slug when the sitemap lacks it', () => {
    const screens = sitemapScreens(['flowchart LR\n  a["1.0 · Aujourd\'hui<br/><small>En retard</small>"]\n  b["3.1 · Coche Plus"] --> c["1.0 · Autre"]', 'x["0.1 · Bienvenue"]'])
    expect([...screens]).toEqual([['1.0', "Aujourd'hui"], ['3.1', 'Coche Plus'], ['0.1', 'Bienvenue']])
    expect(['1-0-aujourdhui', '3-1-coche-plus', '2-0-listes', 'reglages'].map((n) => screenTitle(n, screens))).toEqual(["1.0 · Aujourd'hui", '3.1 · Coche Plus', '2.0 · listes', 'reglages'])
  })
})
