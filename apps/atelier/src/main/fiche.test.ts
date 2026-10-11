import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { parseWorkflowSheet, workflowSheets, workflowSheet, workflowRole, workflowKickoff, documentsOf } from './fiche.js'

const ROOT = join(import.meta.dirname, '..', '..', '..', '..')

const TEXT = `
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
    expect(parseWorkflowSheet(TEXT)).toEqual({
      name: 'essai',
      source: 'vendor/essai',
      skills: ['essai:un', 'essai:deux'],
      tabs: { plan: 'docs/plans/*.md', journal: '.essai/journal.md' },
      exclude: [],
      keep: [],
      progress: { total: '^###\\s+Task\\s+(\\d+):', done: 'Task\\s+(\\d+): done' },
      markers: [],
      stages: {},
      role: 'Sois bref.\n',
    })
  })

  it('refuse une fiche sans skills à démarrer, et le dit', () => {
    expect(() => parseWorkflowSheet(TEXT.replace('demarrer: [essai:un, essai:deux]', ''))).toThrow(/demarrer/)
  })

  it('refuse un motif de progression qui ne se compile pas', () => {
    expect(() => parseWorkflowSheet(TEXT.replace("'Task\\s+(\\d+): done'", "'Task (('"))).toThrow(
      /progression\.faite.*expression/,
    )
  })

  it('refuse un motif sans groupe à compter', () => {
    expect(() => parseWorkflowSheet(TEXT.replace("'Task\\s+(\\d+): done'", "'Task done'"))).toThrow(
      /progression\.faite.*groupe 1/,
    )
  })

  it('lit ses repères facultatifs, et refuse un motif qui ne se compile pas', () => {
    const withMarkers = `${TEXT}reperes:\n  - motif: '^Ruling:'\n    libelle: décision\n`
    expect(parseWorkflowSheet(withMarkers).markers).toEqual([{ pattern: '^Ruling:', label: 'décision' }])
    expect(() => parseWorkflowSheet(withMarkers.replace("'^Ruling:'", "'(('"))).toThrow(/reperes\[0\]\.motif/)
  })

  it('lit la table facultative des étapes', () => {
    expect(parseWorkflowSheet(`${TEXT}etapes:\n  un: Premier\n`).stages).toEqual({ un: 'Premier' })
    expect(() => parseWorkflowSheet(`${TEXT}etapes: [un]\n`)).toThrow(/etapes/)
  })

  it('une fiche sans progression se lit : la carte dira « en cours »', () => {
    const withoutProgress = TEXT.replace(/progression:\n.*\n.*\n/, '')
    expect(parseWorkflowSheet(withoutProgress).progress).toBeNull()
  })
})

describe('fiches', () => {
  it('lit chaque fichier .yaml du dossier fiches/, sans code par fiche', () => {
    const r = mkdtempSync(join(tmpdir(), 'fiches-'))
    mkdirSync(join(r, 'fiches'))
    writeFileSync(join(r, 'fiches', 'essai.yaml'), TEXT)
    writeFileSync(join(r, 'fiches', 'autre.yaml'), TEXT.replace('nom: essai', 'nom: autre'))
    writeFileSync(join(r, 'fiches', 'casse.yaml'), 'nom: [')
    expect(workflowSheets(r).map((f) => f.name)).toEqual(['autre', 'essai'])
    expect(workflowSheet(r, 'essai')?.source).toBe('vendor/essai')
    expect(workflowSheet(r, 'absente')).toBeNull()
  })

  it('charge la fiche superpowers du dépôt', () => {
    const f = workflowSheet(ROOT, 'superpowers')
    expect(f?.skills).toEqual([
      'superpowers:brainstorming',
      'superpowers:writing-plans',
      'superpowers:subagent-driven-development',
    ])
    expect(f?.tabs.journal).toBe('.superpowers/sdd/*/progress.md')
    expect(f?.role).toMatch(/demander/)
    expect(f?.exclude).toEqual(['docs/superpowers/', '.superpowers/'])
    expect(f?.progress?.total).toMatch(/Task/)
    expect(f?.markers).toEqual([{ pattern: '^Ruling:', label: 'décision' }])
    expect(documentsOf(f!).map((d) => [d.label, d.pattern])).toEqual([
      ['Plan', 'docs/superpowers/plans/*.md'],
      ['Spec', 'docs/superpowers/specs/*.md'],
      ['Task report', '.superpowers/sdd/*/task-*-report.md'],
    ])
    expect(documentsOf(f!)[0].countPattern).toBe(f?.progress?.total)
    expect(f?.stages).toEqual({ brainstorming: 'Entretien', 'writing-plans': 'Plan', 'subagent-driven-development': 'Code' })
  })
})

describe('la consigne de la session', () => {
  const f = parseWorkflowSheet(TEXT)

  it('pose le socle de l’atelier, puis les consignes de la fiche', () => {
    const c = workflowRole(f, '')
    expect(c).toMatch(/ticket_read/)
    expect(c).toMatch(/demander/)
    expect(c).not.toMatch(/phase_done|renvoyer|plan_write|plan_read/)
    expect(c.indexOf('Sois bref.')).toBeGreaterThan(c.indexOf('demander'))
  })

  it('donne les garde-fous : la règle de l’atelier, puis ceux du projet', () => {
    const c = workflowRole(f, 'Aucun paiement réel.')
    expect(c).toMatch(/GARDE-FOUS/)
    expect(c).toMatch(/ceux qui l'utilisent déjà/)
    expect(c.indexOf('Aucun paiement réel.')).toBeGreaterThan(c.indexOf('GARDE-FOUS'))
    expect(workflowRole(f, '')).toMatch(/pas encore écrit de garde-fous/)
    expect(c).toMatch(/Rétrocompatibilité :/)
  })

  it('le départ donne le type du ticket, puis lit le ticket et enchaîne les skills', () => {
    expect(workflowKickoff(f, 'bug')).toBe(
      'Type du ticket : bug\n\nLis le ticket avec ticket_read, puis utilise dans l’ordre : essai:un, essai:deux.',
    )
    expect(workflowKickoff(f, 'feature').split('\n')[0]).toBe('Type du ticket : feature')
  })
})
