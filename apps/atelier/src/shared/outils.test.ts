import { describe, expect, it } from 'vitest'
import { figmaChoices, isDevice, isFigmaLink, embedUrl, nameFromLink, isMobileProject, isWebProject, targetsFrame } from './outils'

describe('Figma', () => {
  const link = 'https://www.figma.com/design/AbC123xyz/Basta-App?node-id=12-34&t=x'
  it('reconnaît un lien de fichier, de maquette ou de prototype', () => {
    expect(isFigmaLink(link)).toBe(true)
    expect(isFigmaLink('https://figma.com/file/AbC123/Truc')).toBe(true)
    expect(isFigmaLink('https://www.figma.com/proto/AbC123/Truc')).toBe(true)
  })
  it('refuse ce qui n’est pas Figma, ou pas en https', () => {
    expect(isFigmaLink('https://evil.com/design/AbC/x')).toBe(false)
    expect(isFigmaLink('https://notfigma.com/design/AbC/x')).toBe(false)
    expect(isFigmaLink('http://www.figma.com/design/AbC/x')).toBe(false)
    expect(isFigmaLink('https://www.figma.com/')).toBe(false)
    expect(isFigmaLink('pas un lien')).toBe(false)
  })
  it('passe le lien encodé au lecteur intégrable', () => {
    expect(embedUrl(link)).toBe(
      `https://www.figma.com/embed?embed_host=atelier&url=${encodeURIComponent(link)}`,
    )
  })
  it('tire un nom lisible du lien', () => {
    expect(nameFromLink(link)).toBe('Basta App')
    expect(nameFromLink('https://www.figma.com/design/AbC123')).toBe('Fichier Figma')
  })
  it('sait si le lien vise une frame', () => {
    expect(targetsFrame(link)).toBe(true)
    expect(targetsFrame('https://www.figma.com/design/AbC/x')).toBe(false)
  })
  it('met le lien du ticket en tête, puis les fichiers du projet, sans doublon', () => {
    const l = figmaChoices(link, [
      { id: 1, name: 'Basta', link: 'https://www.figma.com/design/AAA/Basta' },
      { id: 2, name: 'Même', link: link },
    ])
    expect(l.map((c) => c.key)).toEqual(['ticket', 'projet:1'])
    expect(figmaChoices('', [{ id: 1, name: 'Basta', link: 'https://www.figma.com/design/AAA/Basta' }])[0].source).toBe(
      'projet',
    )
    expect(figmaChoices('https://evil.com/x', [])).toEqual([])
  })
})

describe('le simulateur', () => {
  it('distingue un appareil d’une page web', () => {
    expect(isDevice({ title: 'Simulateur', url: 'http://localhost:3200' })).toBe(true)
    expect(isDevice({ title: 'iPhone 16 Pro', url: 'http://localhost:3200' })).toBe(true)
    expect(isDevice({ title: 'Android', url: 'http://localhost:3300' })).toBe(true)
    expect(isDevice({ title: 'Accueil', url: 'http://localhost:5173' })).toBe(false)
  })
  it('n’a de sens que pour une app mobile, ou un appareil à l’écran', () => {
    expect(isMobileProject('ios-simulator', [], [])).toBe(true)
    expect(isMobileProject('', ['Flutter', 'Firebase'], [])).toBe(true)
    expect(isMobileProject('browser', ['Next.js'], [])).toBe(false)
    expect(isMobileProject('', ['Next.js'], [{ title: 'Simulateur', url: 'http://x' }])).toBe(true)
  })
})

describe('le navigateur', () => {
  it('n’a de sens que pour une app web, ou une page à l’écran', () => {
    expect(isWebProject('browser', '', [], [])).toBe(true)
    expect(isWebProject('', 'http://localhost:5173', [], [])).toBe(true)
    expect(isWebProject('', '', ['Next.js'], [])).toBe(true)
    expect(isWebProject('ios-simulator', '', ['Flutter'], [])).toBe(false)
    expect(isWebProject('', '', ['Flutter'], [{ title: 'Accueil', url: 'http://localhost:5173' }])).toBe(true)
  })
})
