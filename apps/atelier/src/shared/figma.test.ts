import { describe, expect, it } from 'vitest'
import {
  figmaChoices, isDevice, isFigmaLink, embedUrl, nameFromLink, isMobileProject, isWebProject, addressIn, targetsFrame,
  accountSlug, partitionOf, serverNameOf, tokenVarOf, accountOfLink, guessAccount, daysLeft, fileKeyOf, nodeIdOf,
  viewUrl, isLoginUrl, isFigmaPage, chromeUserAgent, isGoogleSignIn,
} from './figma'

describe('Figma', () => {
  const link = 'https://www.figma.com/design/AbC123xyz/Basta-App?node-id=12-34&t=x'
  it('recognizes a file, design or prototype link', () => {
    expect(isFigmaLink(link)).toBe(true)
    expect(isFigmaLink('https://figma.com/file/AbC123/Truc')).toBe(true)
    expect(isFigmaLink('https://www.figma.com/proto/AbC123/Truc')).toBe(true)
  })
  it('rejects what is not Figma, or not https', () => {
    expect(isFigmaLink('https://evil.com/design/AbC/x')).toBe(false)
    expect(isFigmaLink('https://notfigma.com/design/AbC/x')).toBe(false)
    expect(isFigmaLink('http://www.figma.com/design/AbC/x')).toBe(false)
    expect(isFigmaLink('https://www.figma.com/')).toBe(false)
    expect(isFigmaLink('pas un lien')).toBe(false)
  })
  it('passes the encoded link to the embeddable viewer', () => {
    expect(embedUrl(link)).toBe(
      `https://www.figma.com/embed?embed_host=atelier&url=${encodeURIComponent(link)}`,
    )
  })
  it('derives a readable name from the link', () => {
    expect(nameFromLink(link)).toBe('Basta App')
    expect(nameFromLink('https://www.figma.com/design/AbC123')).toBe('Fichier Figma')
  })
  it('knows whether the link targets a frame', () => {
    expect(targetsFrame(link)).toBe(true)
    expect(targetsFrame('https://www.figma.com/design/AbC/x')).toBe(false)
  })
  it('puts the ticket link first, then the project files, without duplicates', () => {
    const l = figmaChoices(link, [
      { id: 1, name: 'Basta', link: 'https://www.figma.com/design/AAA/Basta' },
      { id: 2, name: 'Même', link: link },
    ])
    expect(l.map((c) => c.key)).toEqual(['ticket', 'project:1'])
    expect(figmaChoices('', [{ id: 1, name: 'Basta', link: 'https://www.figma.com/design/AAA/Basta' }])[0].source).toBe(
      'project',
    )
    expect(figmaChoices('https://evil.com/x', [])).toEqual([])
  })
})

describe('the simulator', () => {
  it('tells a device from a web page', () => {
    expect(isDevice({ title: 'Simulateur', url: 'http://localhost:3200' })).toBe(true)
    expect(isDevice({ title: 'iPhone 16 Pro', url: 'http://localhost:3200' })).toBe(true)
    expect(isDevice({ title: 'Android', url: 'http://localhost:3300' })).toBe(true)
    expect(isDevice({ title: 'Accueil', url: 'http://localhost:5173' })).toBe(false)
  })
  it('only makes sense for a mobile app, or a device on screen', () => {
    expect(isMobileProject(['Flutter', 'Firebase'], [])).toBe(true)
    expect(isMobileProject(['Next.js'], [])).toBe(false)
    expect(isMobileProject(['Next.js'], [{ title: 'Simulateur', url: 'http://x' }])).toBe(true)
  })
})

describe('the browser', () => {
  it('only makes sense for a web app, or a page on screen', () => {
    expect(isWebProject(['Next.js'], [])).toBe(true)
    expect(isWebProject(['Flutter'], [])).toBe(false)
    expect(isWebProject(['Flutter'], [{ title: 'Accueil', url: 'http://localhost:5173' }])).toBe(true)
  })
  it('an app and its back-office: both the simulator and the browser', () => {
    expect(isMobileProject(['Flutter', 'Vite'], [])).toBe(true)
    expect(isWebProject(['Flutter', 'Vite'], [])).toBe(true)
  })
  it('opens on the first address « Lancer » gives', () => {
    expect(addressIn('pnpm dev\n\nAdresse : http://localhost:5173.')).toBe('http://localhost:5173')
    expect(addressIn('Back-office : pnpm dev (https://admin.localhost:3000), app : flutter run')).toBe('https://admin.localhost:3000')
    expect(addressIn('flutter run')).toBe('')
  })
})

describe('Figma accounts', () => {
  const A = { id: 1, name: 'Les Ignobles', slug: 'les-ignobles' }
  const B = { id: 2, name: 'Basta', slug: 'basta' }

  it('name an account by a stable slug, unique among the others', () => {
    expect(accountSlug('Les Ignobles', [])).toBe('les-ignobles')
    expect(accountSlug('Équipe  Café!', [])).toBe('equipe-cafe')
    expect(accountSlug('Basta', ['basta'])).toBe('basta-2')
    expect(accountSlug('Basta', ['basta', 'basta-2'])).toBe('basta-3')
    expect(accountSlug('***', [])).toBe('compte')
  })

  it('derive the connection, the server and the token variable from the slug', () => {
    expect(partitionOf('les-ignobles')).toBe('persist:figma-les-ignobles')
    // No account: the shared connection, as before accounts existed.
    expect(partitionOf(null)).toBe('persist:figma')
    expect(serverNameOf('les-ignobles')).toBe('figma-les-ignobles')
    expect(tokenVarOf('les-ignobles')).toBe('JARVIS_FIGMA_TOKEN_LES_IGNOBLES')
  })

  it('give a link without account to the first account, or to none while there is none', () => {
    expect(accountOfLink(null, [A, B])).toBe(1)
    expect(accountOfLink(2, [A, B])).toBe(2)
    expect(accountOfLink(null, [])).toBeNull()
    // An account removed since: back to the first.
    expect(accountOfLink(9, [A, B])).toBe(1)
  })

  it('guess the account when there is only one', () => {
    expect(guessAccount([A])).toBe(1)
    expect(guessAccount([A, B])).toBeNull()
    expect(guessAccount([])).toBeNull()
  })

  it('count the days left on a token, never below zero', () => {
    const now = new Date('2026-10-11T12:00:00Z')
    expect(daysLeft('2026-11-10T12:00:00Z', now)).toBe(30)
    expect(daysLeft('2026-10-11T18:00:00Z', now)).toBe(1)
    expect(daysLeft('2026-10-01T00:00:00Z', now)).toBe(0)
    expect(daysLeft('', now)).toBeNull()
  })
})

describe('the Figma tab', () => {
  const link = 'https://www.figma.com/design/AbC123xyz/Basta-App?node-id=12-34&t=x'

  it('reads the file key and the screen of a link', () => {
    expect(fileKeyOf(link)).toBe('AbC123xyz')
    expect(fileKeyOf('https://figma.com/file/K1/x')).toBe('K1')
    expect(fileKeyOf('https://example.com/design/K1')).toBe('')
    expect(nodeIdOf(link)).toBe('12:34')
    expect(nodeIdOf('https://www.figma.com/design/K/x?node-id=5%3A620&p=f')).toBe('5:620')
    expect(nodeIdOf('https://www.figma.com/design/K/x')).toBe('')
  })

  it('opens the editor directly, without the embed detour', () => {
    expect(viewUrl(link)).toBe(link)
    expect(viewUrl('https://figma.com/file/K1/Old?node-id=1-2')).toBe('https://www.figma.com/design/K1/Old?node-id=1-2')
    expect(viewUrl('https://www.figma.com/proto/K1/P')).toBe('https://www.figma.com/proto/K1/P')
  })

  it('knows the login page and what stays in Figma', () => {
    expect(isLoginUrl('https://www.figma.com/login?cont=%2Ffiles')).toBe(true)
    expect(isLoginUrl('https://www.figma.com/files/recents')).toBe(false)
    expect(isLoginUrl('https://evil.com/login')).toBe(false)
    expect(isFigmaPage('https://www.figma.com/design/K/x')).toBe(true)
    expect(isFigmaPage('https://accounts.google.com/o/oauth2')).toBe(false)
  })

  it('carries each choice’s account, the ticket screen taking the account of its file', () => {
    const accounts = [
      { id: 1, name: 'Studio', slug: 'studio' },
      { id: 2, name: 'Basta', slug: 'basta' },
    ]
    const files = [
      { id: 1, name: 'Studio', link: 'https://www.figma.com/design/SSS/Studio', account: 1 },
      { id: 2, name: 'Basta', link: 'https://www.figma.com/design/AbC123xyz/Basta', account: 2 },
    ]
    const l = figmaChoices(link, files, accounts)
    expect(l.map((c) => [c.key, c.account])).toEqual([
      ['ticket', 2],
      ['project:1', 1],
      ['project:2', 2],
    ])
    // A ticket screen from no project file: the project's first file's account.
    expect(figmaChoices('https://www.figma.com/design/ZZZ/x', files, accounts)[0].account).toBe(1)
    // No account at all: the shared connection.
    expect(figmaChoices(link, [{ id: 3, name: 'x', link: 'https://www.figma.com/design/Q/x', account: null }], [])[0].account).toBeNull()
  })
})

describe('signing in with Google in a Figma tab', () => {
  it('presents Chrome, not Electron nor the app', () => {
    const ua = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) ignobles-atelier/0.1.0 Chrome/138.0.7204.100 Electron/37.2.0 Safari/537.36'
    expect(chromeUserAgent(ua)).toBe('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.7204.100 Safari/537.36')
  })
  it('keeps Google sign-in pages in Jarvis, and only those', () => {
    expect(isGoogleSignIn('https://accounts.google.com/o/oauth2/v2/auth?x=1')).toBe(true)
    expect(isGoogleSignIn('https://www.google.com/search')).toBe(false)
    expect(isGoogleSignIn('pas une url')).toBe(false)
  })
})
