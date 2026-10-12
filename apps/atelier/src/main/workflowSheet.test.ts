import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { parseWorkflowSheet, workflowSheets, workflowSheet, workflowRole, workflowKickoff, documentsOf, summaryOf } from './workflowSheet.js'

const ROOT = join(import.meta.dirname, '..', '..', '..', '..')

const TEXT = `
name: essai
source: vendor/essai
skills: [essai:un, essai:deux]
tabs:
  plan: docs/plans/*.md
  journal: .essai/journal.md
progress:
  total: '^###\\s+Task\\s+(\\d+):'
  done: 'Task\\s+(\\d+): done'
instructions: |
  Sois bref.
`

describe('parseWorkflowSheet', () => {
  it('reads the fixed fields and the instructions', () => {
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

  it('refuses a sheet with no skills to start, and says so', () => {
    expect(() => parseWorkflowSheet(TEXT.replace('skills: [essai:un, essai:deux]', ''))).toThrow(/skills/)
  })

  it('refuses a progress pattern that does not compile', () => {
    expect(() => parseWorkflowSheet(TEXT.replace("'Task\\s+(\\d+): done'", "'Task (('"))).toThrow(
      /progress\.done.*expression/,
    )
  })

  it('refuses a pattern with no group to count', () => {
    expect(() => parseWorkflowSheet(TEXT.replace("'Task\\s+(\\d+): done'", "'Task done'"))).toThrow(
      /progress\.done.*groupe 1/,
    )
  })

  it('reads its optional markers, and refuses a pattern that does not compile', () => {
    const withMarkers = `${TEXT}markers:\n  - pattern: '^Ruling:'\n    label: décision\n`
    expect(parseWorkflowSheet(withMarkers).markers).toEqual([{ pattern: '^Ruling:', label: 'décision' }])
    expect(() => parseWorkflowSheet(withMarkers.replace("'^Ruling:'", "'(('"))).toThrow(/markers\[0\]\.pattern/)
  })

  it('reads the optional stages table', () => {
    expect(parseWorkflowSheet(`${TEXT}stages:\n  un: Premier\n`).stages).toEqual({ un: 'Premier' })
    expect(() => parseWorkflowSheet(`${TEXT}stages: [un]\n`)).toThrow(/stages/)
  })

  it('reads a sheet without progress: the card will say « en cours »', () => {
    const withoutProgress = TEXT.replace(/progress:\n.*\n.*\n/, '')
    expect(parseWorkflowSheet(withoutProgress).progress).toBeNull()
  })
})

describe('workflowSheets', () => {
  it('reads every .yaml file in workflows/, with no code per sheet', () => {
    const r = mkdtempSync(join(tmpdir(), 'fiches-'))
    mkdirSync(join(r, 'workflows'))
    writeFileSync(join(r, 'workflows', 'essai.yaml'), TEXT)
    writeFileSync(join(r, 'workflows', 'autre.yaml'), TEXT.replace('name: essai', 'name: autre'))
    writeFileSync(join(r, 'workflows', 'casse.yaml'), 'name: [')
    expect(workflowSheets(r).map((f) => f.name)).toEqual(['autre', 'essai'])
    expect(workflowSheet(r, 'essai')?.source).toBe('vendor/essai')
    expect(workflowSheet(r, 'absente')).toBeNull()
  })

  it('loads the repo\'s superpowers sheet', () => {
    const f = workflowSheet(ROOT, 'superpowers')
    expect(f?.skills).toEqual([
      'superpowers:brainstorming',
      'superpowers:writing-plans',
      'superpowers:subagent-driven-development',
    ])
    expect(f?.tabs.journal).toBe('.superpowers/sdd/*/progress.md')
    expect(f?.role).toMatch(/`ask`/)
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

describe('the session\'s role', () => {
  const f = parseWorkflowSheet(TEXT)

  it('sets the atelier\'s base, then the sheet\'s instructions', () => {
    const c = workflowRole(f, null)
    expect(c).toMatch(/ticket_read/)
    expect(c).toMatch(/`ask`/)
    expect(c).not.toMatch(/phase_done|renvoyer|plan_write|plan_read/)
    expect(c.indexOf('Sois bref.')).toBeGreaterThan(c.indexOf('ask'))
  })

  it('gives the guardrails: the atelier\'s rule, then the project\'s', () => {
    const c = workflowRole(f, { guardrails: 'Aucun paiement réel.' })
    expect(c).toMatch(/GARDE-FOUS/)
    expect(c).toMatch(/ceux qui l'utilisent déjà/)
    expect(c.indexOf('Aucun paiement réel.')).toBeGreaterThan(c.indexOf('GARDE-FOUS'))
    expect(workflowRole(f, null)).toMatch(/pas encore écrit de garde-fous/)
    expect(c).toMatch(/Rétrocompatibilité :/)
  })

  it('gives « Vérifier » from the sheet, and nothing the workflow does not need', () => {
    const c = workflowRole(f, { verify: 'flutter test', guardrails: 'Aucun paiement réel.', launch: 'flutter run', release_process: 'Tag' })
    expect(c).toContain('Vérifier :\nflutter test')
    expect(c.indexOf('Vérifier :')).toBeGreaterThan(c.indexOf('Sois bref.'))
    expect(c).not.toContain('flutter run')
    expect(c).not.toContain('Livraison :')
  })

  it('the kickoff gives the ticket type, then reads the ticket and chains the skills', () => {
    expect(workflowKickoff(f, 'bug')).toBe(
      'Type du ticket : bug\n\nLis le ticket avec ticket_read, puis utilise dans l’ordre : essai:un, essai:deux.',
    )
    expect(workflowKickoff(f, 'feature').split('\n')[0]).toBe('Type du ticket : feature')
  })
})

describe('summaryOf', () => {
  it('says the stages by their readable name, then the frozen copy', () => {
    const f = parseWorkflowSheet(TEXT + 'stages:\n  un: Entretien\n')
    expect(summaryOf(f)).toEqual({ name: 'essai', detail: 'Entretien, deux · vendor/essai' })
  })

  it('reads the real superpowers sheet', () => {
    expect(workflowSheet(ROOT, 'superpowers') && summaryOf(workflowSheet(ROOT, 'superpowers')!)).toEqual({
      name: 'superpowers',
      detail: 'Entretien, Plan, Code · vendor/superpowers',
    })
  })
})
