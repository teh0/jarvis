import { describe, expect, it } from 'vitest'
import { choixFigma, estAppareil, estLienFigma, lienIntegre, nomDuLien, projetMobile, projetWeb, visUneFrame } from './outils'

describe('Figma', () => {
  const lien = 'https://www.figma.com/design/AbC123xyz/Basta-App?node-id=12-34&t=x'
  it('reconnaît un lien de fichier, de maquette ou de prototype', () => {
    expect(estLienFigma(lien)).toBe(true)
    expect(estLienFigma('https://figma.com/file/AbC123/Truc')).toBe(true)
    expect(estLienFigma('https://www.figma.com/proto/AbC123/Truc')).toBe(true)
  })
  it('refuse ce qui n’est pas Figma, ou pas en https', () => {
    expect(estLienFigma('https://evil.com/design/AbC/x')).toBe(false)
    expect(estLienFigma('https://notfigma.com/design/AbC/x')).toBe(false)
    expect(estLienFigma('http://www.figma.com/design/AbC/x')).toBe(false)
    expect(estLienFigma('https://www.figma.com/')).toBe(false)
    expect(estLienFigma('pas un lien')).toBe(false)
  })
  it('passe le lien encodé au lecteur intégrable', () => {
    expect(lienIntegre(lien)).toBe(
      `https://www.figma.com/embed?embed_host=atelier&url=${encodeURIComponent(lien)}`,
    )
  })
  it('tire un nom lisible du lien', () => {
    expect(nomDuLien(lien)).toBe('Basta App')
    expect(nomDuLien('https://www.figma.com/design/AbC123')).toBe('Fichier Figma')
  })
  it('sait si le lien vise une frame', () => {
    expect(visUneFrame(lien)).toBe(true)
    expect(visUneFrame('https://www.figma.com/design/AbC/x')).toBe(false)
  })
  it('met le lien du ticket en tête, puis les fichiers du projet, sans doublon', () => {
    const l = choixFigma(lien, [
      { id: 1, name: 'Basta', link: 'https://www.figma.com/design/AAA/Basta' },
      { id: 2, name: 'Même', link: lien },
    ])
    expect(l.map((c) => c.cle)).toEqual(['ticket', 'projet:1'])
    expect(choixFigma('', [{ id: 1, name: 'Basta', link: 'https://www.figma.com/design/AAA/Basta' }])[0].source).toBe(
      'projet',
    )
    expect(choixFigma('https://evil.com/x', [])).toEqual([])
  })
})

describe('le simulateur', () => {
  it('distingue un appareil d’une page web', () => {
    expect(estAppareil({ titre: 'Simulateur', url: 'http://localhost:3200' })).toBe(true)
    expect(estAppareil({ titre: 'iPhone 16 Pro', url: 'http://localhost:3200' })).toBe(true)
    expect(estAppareil({ titre: 'Android', url: 'http://localhost:3300' })).toBe(true)
    expect(estAppareil({ titre: 'Accueil', url: 'http://localhost:5173' })).toBe(false)
  })
  it('n’a de sens que pour une app mobile, ou un appareil à l’écran', () => {
    expect(projetMobile('simulateur-ios', [], [])).toBe(true)
    expect(projetMobile('', ['Flutter', 'Firebase'], [])).toBe(true)
    expect(projetMobile('navigateur', ['Next.js'], [])).toBe(false)
    expect(projetMobile('', ['Next.js'], [{ titre: 'Simulateur', url: 'http://x' }])).toBe(true)
  })
})

describe('le navigateur', () => {
  it('n’a de sens que pour une app web, ou une page à l’écran', () => {
    expect(projetWeb('navigateur', '', [], [])).toBe(true)
    expect(projetWeb('', 'http://localhost:5173', [], [])).toBe(true)
    expect(projetWeb('', '', ['Next.js'], [])).toBe(true)
    expect(projetWeb('simulateur-ios', '', ['Flutter'], [])).toBe(false)
    expect(projetWeb('', '', ['Flutter'], [{ titre: 'Accueil', url: 'http://localhost:5173' }])).toBe(true)
  })
})
