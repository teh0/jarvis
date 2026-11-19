import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { findRepoIcon, forgetRepoIcon, repoIcon } from './repoIcon.js'

/** A fake repo: each path gets as many bytes as given, or the text given. */
function fakeRepo(files: Record<string, number | string>): string {
  const r = mkdtempSync(join(tmpdir(), 'depot-'))
  for (const [path, body] of Object.entries(files)) {
    mkdirSync(join(r, path, '..'), { recursive: true })
    writeFileSync(join(r, path), typeof body === 'number' ? Buffer.alloc(body) : body)
  }
  return r
}

const found = (r: string): string | undefined => findRepoIcon(r)?.path.slice(r.length + 1)
const contents = (images: object[]): string => JSON.stringify({ images, info: { version: 1, author: 'xcode' } })

describe('an iOS icon set', () => {
  const SET = 'Tidepool/Assets.xcassets/AppIcon.appiconset'

  it('is found in a native SwiftUI app, its 1024 px image read from Contents.json', () => {
    const r = fakeRepo({
      [`${SET}/Contents.json`]: contents([
        { filename: 'small.png', idiom: 'iphone', size: '60x60', scale: '3x' },
        { filename: 'icon-1024.png', idiom: 'universal', platform: 'ios', size: '1024x1024' },
      ]),
      [`${SET}/small.png`]: 900,
      [`${SET}/icon-1024.png`]: 10,
    })
    expect(found(r)).toBe(`${SET}/icon-1024.png`)
  })

  it('takes the default appearance of an iOS 18 single size, not the dark or tinted one', () => {
    const r = fakeRepo({
      [`${SET}/Contents.json`]: contents([
        { filename: 'dark.png', idiom: 'universal', platform: 'ios', size: '1024x1024', appearances: [{ appearance: 'luminosity', value: 'dark' }] },
        { filename: 'light.png', idiom: 'universal', platform: 'ios', size: '1024x1024' },
        { filename: 'tinted.png', idiom: 'universal', platform: 'ios', size: '1024x1024', appearances: [{ appearance: 'luminosity', value: 'tinted' }] },
      ]),
      [`${SET}/dark.png`]: 50,
      [`${SET}/light.png`]: 50,
      [`${SET}/tinted.png`]: 50,
    })
    expect(found(r)).toBe(`${SET}/light.png`)
  })

  it('without a Contents.json, takes its heaviest image; an empty set is skipped', () => {
    const r = fakeRepo({ [`app/ios/Runner/Assets.xcassets/AppIcon.appiconset/a.png`]: 10, [`app/ios/Runner/Assets.xcassets/AppIcon.appiconset/b.png`]: 500 })
    expect(found(r)).toBe('app/ios/Runner/Assets.xcassets/AppIcon.appiconset/b.png')
    const empty = fakeRepo({ [`${SET}/Contents.json`]: contents([{ idiom: 'universal', size: '1024x1024' }]), 'public/favicon.ico': 5 })
    expect(found(empty)).toBe('public/favicon.ico')
  })

  it('prefers AppIcon to a flavour’s set, and an iOS set to a macOS one', () => {
    const mac = 'macos/Runner/Assets.xcassets/AppIcon.appiconset'
    const r = fakeRepo({
      'A/Assets.xcassets/AppIcon-Dev.appiconset/dev.png': 5,
      'B/Assets.xcassets/AppIcon.appiconset/main.png': 5,
      [`${mac}/Contents.json`]: contents([{ filename: 'm.png', idiom: 'mac', size: '512x512', scale: '2x' }]),
      [`${mac}/m.png`]: 5,
    })
    expect(found(r)).toBe('B/Assets.xcassets/AppIcon.appiconset/main.png')
    const onlyMac = fakeRepo({ [`${mac}/Contents.json`]: contents([{ filename: 'm.png', idiom: 'mac', size: '512x512', scale: '2x' }]), [`${mac}/m.png`]: 5, 'android/app/src/main/res/mipmap-mdpi/ic_launcher.png': 5 })
    expect(found(onlyMac)).toBe('android/app/src/main/res/mipmap-mdpi/ic_launcher.png')
  })
})

describe('an Android icon', () => {
  const RES = 'app/src/main/res'

  it('takes the densest launcher, in webp too', () => {
    const r = fakeRepo({ [`${RES}/mipmap-hdpi/ic_launcher.webp`]: 5, [`${RES}/mipmap-xxhdpi/ic_launcher.webp`]: 5, [`${RES}/mipmap-anydpi-v26/ic_launcher.xml`]: '<adaptive-icon/>' })
    expect(found(r)).toBe(`${RES}/mipmap-xxhdpi/ic_launcher.webp`)
  })

  it('takes the Play Store image first, a Flutter app’s in a subfolder too', () => {
    const r = fakeRepo({ 'mobile/android/app/src/main/ic_launcher-playstore.png': 5, 'mobile/android/app/src/main/res/mipmap-xxxhdpi/ic_launcher.png': 5 })
    expect(found(r)).toBe('mobile/android/app/src/main/ic_launcher-playstore.png')
  })

  it('falls back to an adaptive icon’s foreground, and skips one drawn in XML only', () => {
    const r = fakeRepo({ [`${RES}/mipmap-anydpi-v26/ic_launcher.xml`]: '<adaptive-icon/>', [`${RES}/mipmap-xhdpi/ic_launcher_foreground.webp`]: 5 })
    expect(found(r)).toBe(`${RES}/mipmap-xhdpi/ic_launcher_foreground.webp`)
    const xml = fakeRepo({ [`${RES}/mipmap-anydpi-v26/ic_launcher.xml`]: '<adaptive-icon/>', [`${RES}/drawable/ic_launcher_foreground.xml`]: '<vector/>' })
    expect(findRepoIcon(xml)).toBeNull()
  })
})

describe('the order of what is found', () => {
  it('an Expo app’s icon, from its app.json', () => {
    const r = fakeRepo({ 'app.json': JSON.stringify({ expo: { icon: './assets/icon.png' } }), 'assets/icon.png': 5, 'public/favicon.ico': 5 })
    expect(found(r)).toBe('assets/icon.png')
  })

  it('the app’s icon first, then the design’s logo, then the website’s', () => {
    const logo = '.jarvis/design/logo/logo.svg'
    const all = fakeRepo({ [logo]: '<svg fill="currentColor"/>', 'ios/Runner/Assets.xcassets/AppIcon.appiconset/i.png': 5, 'public/favicon.ico': 5 })
    expect(findRepoIcon(all)).toMatchObject({ kind: 'app' })
    const early = fakeRepo({ [logo]: '<svg/>', 'public/favicon.ico': 5 })
    expect(findRepoIcon(early)).toEqual({ path: join(early, logo), kind: 'design' })
  })

  it('a website’s manifest gives its largest icon, before a favicon', () => {
    const r = fakeRepo({
      'web/public/site.webmanifest': JSON.stringify({ icons: [{ src: '/icon-192.png', sizes: '192x192' }, { src: '/icon-512.png', sizes: '512x512' }] }),
      'web/public/icon-512.png': 5,
      'web/public/icon-192.png': 5,
      'web/public/favicon.ico': 5,
    })
    expect(found(r)).toBe('web/public/icon-512.png')
  })

  it('ignores dependencies, builds and hidden folders', () => {
    const r = fakeRepo({ 'node_modules/x/public/favicon.png': 5, 'bo/.next/static/favicon.ico': 5, 'build/web/favicon.png': 5, 'ios/Pods/X/Assets.xcassets/AppIcon.appiconset/p.png': 5 })
    expect(findRepoIcon(r)).toBeNull()
  })

  it('stops at six levels deep', () => {
    expect(findRepoIcon(fakeRepo({ 'a/b/c/d/e/f/g/Assets.xcassets/AppIcon.appiconset/i.png': 5 }))).toBeNull()
    expect(found(fakeRepo({ 'a/b/c/d/Assets.xcassets/AppIcon.appiconset/i.png': 5 }))).toBe('a/b/c/d/Assets.xcassets/AppIcon.appiconset/i.png')
  })
})

describe('what is found is kept a while', () => {
  it('30 s, unless the file goes; forgetting it reads the repo again', () => {
    const r = fakeRepo({ 'public/favicon.ico': 5 })
    const t0 = 1_000_000
    expect(repoIcon(r, t0)?.path).toMatch(/favicon\.ico$/)
    writeFileSync(join(r, 'public/favicon.png'), Buffer.alloc(5))
    mkdirSync(join(r, 'android/app/src/main/res/mipmap-mdpi'), { recursive: true })
    writeFileSync(join(r, 'android/app/src/main/res/mipmap-mdpi/ic_launcher.png'), Buffer.alloc(5))
    expect(repoIcon(r, t0 + 10_000)?.path).toMatch(/favicon\.ico$/)
    expect(repoIcon(r, t0 + 31_000)?.path).toMatch(/ic_launcher\.png$/)
    rmSync(join(r, 'android'), { recursive: true })
    expect(repoIcon(r, t0 + 32_000)?.path).toMatch(/favicon\.png$/)
    writeFileSync(join(r, 'public/icon.png'), Buffer.alloc(5))
    forgetRepoIcon(r)
    expect(repoIcon(r, t0 + 33_000)?.path).toMatch(/public\/icon\.png$/)
  })
})
