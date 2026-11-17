import { describe, expect, it } from 'vitest'
import { galleryConfig, isEntry, modeOf } from './designGallery.js'

describe('the gallery as canvas.json declares it', () => {
  it('takes an entry in lowercase slugs, three parts or more, and the whole gallery', () => {
    for (const id of ['screens/1-0-aujourdhui/vide', 'components/task-row/en-retard', 'components/forms/field/erreur', '/']) expect(isEntry(id)).toBe(true)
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
