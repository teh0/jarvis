import { describe, expect, it } from 'vitest'
import {
  addLesson,
  prBody,
  detectConvention,
  plainError,
  extractLesson,
  extractRulings,
  extractTests,
  handoffOf,
  prUrlFromOutput,
  cleanSummary,
  prNumberFromUrl,
  summarizeRequest,
  ciOf,
  prTitle,
  mainPr,
  prRepoFromUrl,
  prsCi,
  prsState,
  type PrCi,
  type PrState,
  type TicketPr,
} from './pr'

describe('detectConvention', () => {
  it('reads gitmoji and conventional commits together, with the most frequent scope', () => {
    const c = detectConvention([
      ':bug: fix(app): le panier se vide',
      ':sparkles: feat(app): un bouton',
      ':memo: docs: le readme',
      'Merge branch main',
    ])
    expect(c).toEqual({ gitmoji: 'code', conventional: true, scope: 'app' })
  })

  it('recognizes plain emojis', () => {
    expect(detectConvention(['\u{1F41B} corrige', '✨ ajoute']).gitmoji).toBe('emoji')
  })

  it('sees nothing in a free-form history', () => {
    expect(detectConvention(['Corrige le panier', 'WIP', 'fix(app): un seul'])).toEqual({
      gitmoji: '',
      conventional: false,
      scope: 'app',
    })
    expect(detectConvention([])).toEqual({ gitmoji: '', conventional: false, scope: '' })
  })
})

describe('prTitle', () => {
  const conv = { gitmoji: 'code' as const, conventional: true, scope: 'app' }
  it('dresses the ticket title like the repo', () => {
    expect(prTitle({ title: 'Le panier se vide.', type: 'bug', convention: conv })).toBe(
      ':bug: fix(app): le panier se vide',
    )
  })
  it('takes the scope from the branch commits when they have one', () => {
    expect(
      prTitle({ title: 'Un export', type: 'feature', convention: conv, branchCommits: ['feat(api): x'] }),
    ).toBe(':sparkles: feat(api): un export')
  })
  it('keeps a leading acronym, and the bare title without a convention', () => {
    expect(
      prTitle({ title: 'API lente', type: 'bug', convention: { gitmoji: '', conventional: true, scope: '' } }),
    ).toBe('fix: API lente')
    expect(
      prTitle({ title: 'Le panier', type: 'bug', convention: { gitmoji: '', conventional: false, scope: '' } }),
    ).toBe('Le panier')
  })
})

describe('extract', () => {
  it('the journal’s rulings, without duplicates, with or without a bullet', () => {
    const j = 'Task 1: complete\nRuling: on garde le cache\n- **Ruling:** pas de migration\nRuling: on garde le cache'
    expect(extractRulings(j)).toEqual(['on garde le cache', 'pas de migration'])
  })
  it('the choices made without the person, Choice or Ruling', () => {
    expect(extractRulings('- Choice: pas de cache — trop tôt — une ligne\nRuling: on garde le cache')).toEqual([
      'pas de cache — trop tôt — une ligne',
      'on garde le cache',
    ])
  })
  it('the hand-off: the section under its heading, down to the next one of its level', () => {
    const plan = '# Plan\n\n- [x] a\n\n## To test\n\nLe panier garde ses articles.\n### Lancer\napp\n\n## Notes\nailleurs'
    expect(handoffOf(plan)).toBe('Le panier garde ses articles.\n### Lancer\napp')
    expect(handoffOf('# Plan\n\n## À tester\n')).toBeNull()
    expect(handoffOf('# Plan\n- [ ] a')).toBeNull()
  })
  it('the last lesson, or nothing', () => {
    expect(extractLesson('Fini.\nLeçon: filtrer les quantités à 0\nLecon : la vraie')).toBe('la vraie')
    expect(extractLesson('Fini, rien de durable.')).toBeNull()
  })
  it('the lines about tests', () => {
    expect(
      extractTests(['Fait.\n- 42 tests passent (vitest)\n- le bouton est bleu', 'Tests: 3 passed']),
    ).toEqual(['42 tests passent (vitest)', 'Tests: 3 passed'])
  })
})

describe('cleanSummary', () => {
  it('removes the lesson and the rulings list, keeps the rest', () => {
    const r = 'La cause : un filtre.\n\nRulings I made:\n- un\n- deux\n\nLe correctif tient en une ligne.\nLeçon: x'
    expect(cleanSummary(r)).toBe('La cause : un filtre.\n\nLe correctif tient en une ligne.')
  })
})

describe('summarizeRequest', () => {
  it('without screenshots, without a heading, in a few lines', () => {
    const d = '# Le panier\n\n![capture](atelier://x.png)\nLe panier se vide quand on revient.\n\n\nÉtapes :\n1. a\n2. b\n3. c\n4. d\n5. e'
    expect(summarizeRequest(d)).toBe('Le panier se vide quand on revient.\n\nÉtapes :\n1. a\n2. b\n3. c')
  })
})

describe('prBody', () => {
  it('assembles the short sections, and the footer', () => {
    const c = prBody({
      ident: 'BAS-1',
      request: 'Le panier se vide.',
      summary: 'La cause : le cache.\nLeçon: x',
      tests: ['42 tests passent'],
      steps: [{ n: 1, action: 'Ouvrir le panier', expected: '2 articles', note: '2 articles' }],
      rulings: ['pas de migration'],
      commits: [{ short: 'abc1234', subject: 'fix(app): le cache' }],
    })
    expect(c).toBe(
      [
        '## Signalement\n\nLe panier se vide.',
        '## Cause et correctif\n\nLa cause : le cache.',
        "## Preuve\n\n- 42 tests passent\n- ✓ 1. Ouvrir le panier\n  - Attendu : 2 articles\n  - Vu : 2 articles\n- Captures dans Jarvis, BAS-1.",
        '## Décisions prises sans validation\n\n- pas de migration',
        '## Commits\n\n- `abc1234` fix(app): le cache',
        '---\nJarvis : BAS-1\n',
      ].join('\n\n'),
    )
  })
  it('skips what is empty — the backward compatibility too: nothing breaking is the guardrail, the default', () => {
    const c = prBody({
      ident: 'BAS-2', request: '', summary: null, tests: [], steps: [], rulings: [], commits: [],
    })
    expect(c).toBe(
      "## Preuve\n\n- Captures dans Jarvis, BAS-2.\n\n---\nJarvis : BAS-2\n",
    )
  })
  it('moves the summary’s "Rétrocompatibilité" line into its section, and drops it from the summary', () => {
    const c = prBody({
      ident: 'BAS-3', request: '', summary: 'Colonne renommée.\nRétrocompatibilité : l’ancienne colonne reste jusqu’à la 1.4.',
      tests: [], steps: [], rulings: [], commits: [],
    })
    expect(c).toContain('## Cause et correctif\n\nColonne renommée.\n\n## Preuve')
    expect(c).toContain('## Rétrocompatibilité\n\nl’ancienne colonne reste jusqu’à la 1.4.')
  })
})

describe('ciOf', () => {
  const run = (status: string, conclusion: string | null) => ({ __typename: 'CheckRun', status, conclusion })
  it('says red as soon as a check fails, running while one runs, green when all passed', () => {
    expect(ciOf([run('COMPLETED', 'SUCCESS'), run('COMPLETED', 'FAILURE')])).toBe('red')
    expect(ciOf([run('COMPLETED', 'SUCCESS'), run('IN_PROGRESS', null)])).toBe('running')
    expect(ciOf([run('COMPLETED', 'SUCCESS'), run('COMPLETED', 'SKIPPED'), run('COMPLETED', 'NEUTRAL')])).toBe('green')
    expect(ciOf([{ __typename: 'StatusContext', state: 'PENDING' }])).toBe('running')
    expect(ciOf([{ __typename: 'StatusContext', state: 'ERROR' }])).toBe('red')
    expect(ciOf([])).toBe('')
    expect(ciOf(undefined)).toBe('')
  })
})

describe('after', () => {
  it('reads the link and the number', () => {
    const s = 'Creating pull request…\nhttps://github.com/o/r/pull/12\n'
    expect(prUrlFromOutput(s)).toBe('https://github.com/o/r/pull/12')
    expect(prNumberFromUrl('https://github.com/o/r/pull/12')).toBe(12)
    expect(prUrlFromOutput('rien')).toBeNull()
  })
  it('states errors in plain words', () => {
    expect(plainError('pr', 'To get started with GitHub CLI, please run:  gh auth login')).toMatch(/pas connecté/)
    expect(plainError('push', '! [rejected] b -> b (fetch first)')).toMatch(/Rien n’a été écrasé/)
    expect(plainError('remote', '')).toMatch(/origin/)
  })
  it('adds the lesson to CLAUDE.md, once', () => {
    const once = addLesson('# Projet\n\nRègles.\n\n', 'filtrer les 0')
    expect(once).toBe('# Projet\n\nRègles.\n\n- filtrer les 0\n')
    expect(addLesson(once, 'deux')).toBe(`${once}- deux\n`)
    expect(addLesson(once, 'filtrer les 0')).toBe(once)
    expect(addLesson('', 'x')).toBe('- x\n')
  })
})

describe("a ticket's PRs together", () => {
  const pr = (state: PrState | '', ci: PrCi = '', repo = 'o/app'): TicketPr => ({ repo, number: 1, url: `https://github.com/${repo}/pull/1`, state, ci, own: repo === 'o/app' })
  it('open while one is still to merge, merged once every one not closed is', () => {
    expect(prsState([])).toBe('')
    expect(prsState([pr('MERGED'), pr('OPEN', '', 'o/infra')])).toBe('OPEN')
    expect(prsState([pr('MERGED'), pr('', '', 'o/infra')])).toBe('OPEN')
    expect(prsState([pr('MERGED'), pr('CLOSED', '', 'o/infra')])).toBe('MERGED')
    expect(prsState([pr('CLOSED'), pr('CLOSED', '', 'o/infra')])).toBe('CLOSED')
    // The infra merged first, the project's own PR not opened yet: its code isn't in main.
    expect(prsState([pr('MERGED', '', 'o/infra')])).toBe('OPEN')
    expect(prsState([pr('CLOSED'), pr('MERGED', '', 'o/infra')])).toBe('OPEN')
  })
  it('their CI: a red one wins, of those still to merge', () => {
    expect(prsCi([pr('OPEN', 'green'), pr('OPEN', 'red', 'o/infra')])).toBe('red')
    expect(prsCi([pr('MERGED', 'red'), pr('OPEN', 'running', 'o/infra')])).toBe('running')
    expect(prsCi([pr('MERGED', 'red')])).toBe('')
  })
  it("the one a line shows is the project's own, and a repo is read from a link", () => {
    expect(mainPr([pr('OPEN', '', 'o/infra'), pr('OPEN')])?.repo).toBe('o/app')
    expect(mainPr([pr('OPEN', '', 'o/infra')])?.repo).toBe('o/infra')
    expect(prRepoFromUrl('https://github.com/Les-Ignobles/appwin-infra/pull/44')).toBe('Les-Ignobles/appwin-infra')
  })
})
