import { describe, expect, it } from 'vitest'
import { figmaChoices, isDevice, isFigmaLink, embedUrl, nameFromLink, isMobileProject, isWebProject, addressIn, targetsFrame } from './figma'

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
