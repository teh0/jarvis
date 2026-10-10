import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { lireFiche, fiches, fiche, consigneDeSession, kickoffDeFiche } from './fiche.js'

const RACINE = join(import.meta.dirname, '..', '..', '..', '..')

const TEXTE = `
nom: essai
source: vendor/essai
demarrer: [essai:un, essai:deux]
onglets:
  plan: docs/plans/*.md
  journal: .essai/journal.md
progression: journal-superpowers
consignes: |
  Sois bref.
`

describe('lireFiche', () => {
  it('lit les champs fixes et les consignes', () => {
    expect(lireFiche(TEXTE)).toEqual({
      nom: 'essai',
      source: 'vendor/essai',
      demarrer: ['essai:un', 'essai:deux'],
      onglets: { plan: 'docs/plans/*.md', journal: '.essai/journal.md' },
      exclure: [],
      garder: [],
      progression: 'journal-superpowers',
      consignes: 'Sois bref.\n',
    })
  })

  it('refuse une fiche sans skills à démarrer, et le dit', () => {
    expect(() => lireFiche(TEXTE.replace('demarrer: [essai:un, essai:deux]', ''))).toThrow(/demarrer/)
  })

  it('refuse une progression que l’atelier ne sait pas lire', () => {
    expect(() => lireFiche(TEXTE.replace('journal-superpowers', 'autre'))).toThrow(/progression/)
  })
})

describe('fiches', () => {
  it('lit chaque fichier .yaml du dossier fiches/, sans code par fiche', () => {
    const r = mkdtempSync(join(tmpdir(), 'fiches-'))
    mkdirSync(join(r, 'fiches'))
    writeFileSync(join(r, 'fiches', 'essai.yaml'), TEXTE)
    writeFileSync(join(r, 'fiches', 'autre.yaml'), TEXTE.replace('nom: essai', 'nom: autre'))
    writeFileSync(join(r, 'fiches', 'casse.yaml'), 'nom: [')
    expect(fiches(r).map((f) => f.nom)).toEqual(['autre', 'essai'])
    expect(fiche(r, 'essai')?.source).toBe('vendor/essai')
    expect(fiche(r, 'absente')).toBeNull()
  })

  it('charge la fiche superpowers du dépôt', () => {
    const f = fiche(RACINE, 'superpowers')
    expect(f?.demarrer).toEqual([
      'superpowers:brainstorming',
      'superpowers:writing-plans',
      'superpowers:subagent-driven-development',
    ])
    expect(f?.onglets.journal).toBe('.superpowers/sdd/*/progress.md')
    expect(f?.consignes).toMatch(/demander/)
    expect(f?.exclure).toEqual(['docs/superpowers/', '.superpowers/'])
  })
})

describe('la consigne de la session', () => {
  const f = lireFiche(TEXTE)

  it('pose le socle de l’atelier, puis les consignes de la fiche', () => {
    const c = consigneDeSession(f)
    expect(c).toMatch(/ticket_read/)
    expect(c).toMatch(/demander/)
    expect(c).not.toMatch(/phase_done|renvoyer|plan_write|plan_read/)
    expect(c.indexOf('Sois bref.')).toBeGreaterThan(c.indexOf('demander'))
  })

  it('le départ donne le type du ticket, puis lit le ticket et enchaîne les skills', () => {
    expect(kickoffDeFiche(f, 'bug')).toBe(
      'Type du ticket : bug\n\nLis le ticket avec ticket_read, puis utilise dans l’ordre : essai:un, essai:deux.',
    )
    expect(kickoffDeFiche(f, 'feature').split('\n')[0]).toBe('Type du ticket : feature')
  })
})
