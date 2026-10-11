import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { lireFiche, fiches, fiche, consigneDeSession, kickoffDeFiche, documentsDe } from './fiche.js'

const RACINE = join(import.meta.dirname, '..', '..', '..', '..')

const TEXTE = `
nom: essai
source: vendor/essai
demarrer: [essai:un, essai:deux]
onglets:
  plan: docs/plans/*.md
  journal: .essai/journal.md
progression:
  total: '^###\\s+Task\\s+(\\d+):'
  faite: 'Task\\s+(\\d+): done'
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
      progression: { total: '^###\\s+Task\\s+(\\d+):', faite: 'Task\\s+(\\d+): done' },
      reperes: [],
      etapes: {},
      consignes: 'Sois bref.\n',
    })
  })

  it('refuse une fiche sans skills à démarrer, et le dit', () => {
    expect(() => lireFiche(TEXTE.replace('demarrer: [essai:un, essai:deux]', ''))).toThrow(/demarrer/)
  })

  it('refuse un motif de progression qui ne se compile pas', () => {
    expect(() => lireFiche(TEXTE.replace("'Task\\s+(\\d+): done'", "'Task (('"))).toThrow(
      /progression\.faite.*expression/,
    )
  })

  it('refuse un motif sans groupe à compter', () => {
    expect(() => lireFiche(TEXTE.replace("'Task\\s+(\\d+): done'", "'Task done'"))).toThrow(
      /progression\.faite.*groupe 1/,
    )
  })

  it('lit ses repères facultatifs, et refuse un motif qui ne se compile pas', () => {
    const avec = `${TEXTE}reperes:\n  - motif: '^Ruling:'\n    libelle: décision\n`
    expect(lireFiche(avec).reperes).toEqual([{ motif: '^Ruling:', libelle: 'décision' }])
    expect(() => lireFiche(avec.replace("'^Ruling:'", "'(('"))).toThrow(/reperes\[0\]\.motif/)
  })

  it('lit la table facultative des étapes', () => {
    expect(lireFiche(`${TEXTE}etapes:\n  un: Premier\n`).etapes).toEqual({ un: 'Premier' })
    expect(() => lireFiche(`${TEXTE}etapes: [un]\n`)).toThrow(/etapes/)
  })

  it('une fiche sans progression se lit : la carte dira « en cours »', () => {
    const sans = TEXTE.replace(/progression:\n.*\n.*\n/, '')
    expect(lireFiche(sans).progression).toBeNull()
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
    expect(f?.progression?.total).toMatch(/Task/)
    expect(f?.reperes).toEqual([{ motif: '^Ruling:', libelle: 'décision' }])
    expect(documentsDe(f!).map((d) => [d.libelle, d.motif])).toEqual([
      ['Plan', 'docs/superpowers/plans/*.md'],
      ['Spec', 'docs/superpowers/specs/*.md'],
      ['Task report', '.superpowers/sdd/*/task-*-report.md'],
    ])
    expect(documentsDe(f!)[0].compter).toBe(f?.progression?.total)
    expect(f?.etapes).toEqual({ brainstorming: 'Entretien', 'writing-plans': 'Plan', 'subagent-driven-development': 'Code' })
  })
})

describe('la consigne de la session', () => {
  const f = lireFiche(TEXTE)

  it('pose le socle de l’atelier, puis les consignes de la fiche', () => {
    const c = consigneDeSession(f, '')
    expect(c).toMatch(/ticket_read/)
    expect(c).toMatch(/demander/)
    expect(c).not.toMatch(/phase_done|renvoyer|plan_write|plan_read/)
    expect(c.indexOf('Sois bref.')).toBeGreaterThan(c.indexOf('demander'))
  })

  it('donne les garde-fous : la règle de l’atelier, puis ceux du projet', () => {
    const c = consigneDeSession(f, 'Aucun paiement réel.')
    expect(c).toMatch(/GARDE-FOUS/)
    expect(c).toMatch(/ceux qui l'utilisent déjà/)
    expect(c.indexOf('Aucun paiement réel.')).toBeGreaterThan(c.indexOf('GARDE-FOUS'))
    expect(consigneDeSession(f, '')).toMatch(/pas encore écrit de garde-fous/)
    expect(c).toMatch(/Rétrocompatibilité :/)
  })

  it('le départ donne le type du ticket, puis lit le ticket et enchaîne les skills', () => {
    expect(kickoffDeFiche(f, 'bug')).toBe(
      'Type du ticket : bug\n\nLis le ticket avec ticket_read, puis utilise dans l’ordre : essai:un, essai:deux.',
    )
    expect(kickoffDeFiche(f, 'feature').split('\n')[0]).toBe('Type du ticket : feature')
  })
})
