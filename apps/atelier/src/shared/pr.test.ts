import { describe, expect, it } from 'vitest'
import {
  addLesson,
  prBody,
  detectConvention,
  plainError,
  extractLesson,
  extractRulings,
  extractTests,
  prUrlFromOutput,
  cleanSummary,
  prNumberFromUrl,
  summarizeRequest,
  backwardCompatOf,
  ciOf,
  prTitle,
} from './pr'

describe('detecterConvention', () => {
  it('lit gitmoji et conventional commits ensemble, avec la portée la plus fréquente', () => {
    const c = detectConvention([
      ':bug: fix(app): le panier se vide',
      ':sparkles: feat(app): un bouton',
      ':memo: docs: le readme',
      'Merge branch main',
    ])
    expect(c).toEqual({ gitmoji: 'code', conventional: true, scope: 'app' })
  })

  it('reconnaît les emojis en clair', () => {
    expect(detectConvention(['\u{1F41B} corrige', '✨ ajoute']).gitmoji).toBe('emoji')
  })

  it('ne voit rien dans un historique libre', () => {
    expect(detectConvention(['Corrige le panier', 'WIP', 'fix(app): un seul'])).toEqual({
      gitmoji: '',
      conventional: false,
      scope: 'app',
    })
    expect(detectConvention([])).toEqual({ gitmoji: '', conventional: false, scope: '' })
  })
})

describe('titrePR', () => {
  const conv = { gitmoji: 'code' as const, conventional: true, scope: 'app' }
  it('habille le titre du ticket comme le dépôt', () => {
    expect(prTitle({ title: 'Le panier se vide.', type: 'bug', convention: conv })).toBe(
      ':bug: fix(app): le panier se vide',
    )
  })
  it('prend la portée des commits de la branche quand ils en ont une', () => {
    expect(
      prTitle({ title: 'Un export', type: 'feature', convention: conv, branchCommits: ['feat(api): x'] }),
    ).toBe(':sparkles: feat(api): un export')
  })
  it('garde un sigle en tête, et le titre seul sans convention', () => {
    expect(
      prTitle({ title: 'API lente', type: 'bug', convention: { gitmoji: '', conventional: true, scope: '' } }),
    ).toBe('fix: API lente')
    expect(
      prTitle({ title: 'Le panier', type: 'bug', convention: { gitmoji: '', conventional: false, scope: '' } }),
    ).toBe('Le panier')
  })
})

describe('extraire', () => {
  it('les rulings du journal, sans doublon, avec ou sans puce', () => {
    const j = 'Task 1: complete\nRuling: on garde le cache\n- **Ruling:** pas de migration\nRuling: on garde le cache'
    expect(extractRulings(j)).toEqual(['on garde le cache', 'pas de migration'])
  })
  it('la dernière leçon, ou rien', () => {
    expect(extractLesson('Fini.\nLeçon: filtrer les quantités à 0\nLecon : la vraie')).toBe('la vraie')
    expect(extractLesson('Fini, rien de durable.')).toBeNull()
  })
  it('les lignes qui parlent des tests', () => {
    expect(
      extractTests(['Fait.\n- 42 tests passent (vitest)\n- le bouton est bleu', 'Tests: 3 passed']),
    ).toEqual(['42 tests passent (vitest)', 'Tests: 3 passed'])
  })
})

describe('nettoyerResume', () => {
  it('retire la leçon et la liste des rulings, garde le reste', () => {
    const r = 'La cause : un filtre.\n\nRulings I made:\n- un\n- deux\n\nLe correctif tient en une ligne.\nLeçon: x'
    expect(cleanSummary(r)).toBe('La cause : un filtre.\n\nLe correctif tient en une ligne.')
  })
})

describe('resumerDemande', () => {
  it('sans capture, sans titre, en quelques lignes', () => {
    const d = '# Le panier\n\n![capture](atelier://x.png)\nLe panier se vide quand on revient.\n\n\nÉtapes :\n1. a\n2. b\n3. c\n4. d\n5. e'
    expect(summarizeRequest(d)).toBe('Le panier se vide quand on revient.\n\nÉtapes :\n1. a\n2. b\n3. c')
  })
})

describe('corpsPR', () => {
  it('assemble les sections courtes, et le pied', () => {
    const c = prBody({
      ident: 'BAS-1',
      request: 'Le panier se vide.',
      summary: 'La cause : le cache.\nLeçon: x',
      spec: '# Spec\nignorée',
      tests: ['42 tests passent'],
      steps: [{ n: 1, action: 'Ouvrir le panier', expected: '2 articles', note: '2 articles' }],
      rulings: ['pas de migration'],
      commits: [{ short: 'abc1234', subject: 'fix(app): le cache' }],
    })
    expect(c).toBe(
      [
        '## Signalement\n\nLe panier se vide.',
        '## Cause et correctif\n\nLa cause : le cache.',
        "## Preuve\n\n- 42 tests passent\n- ✓ 1. Ouvrir le panier\n  - Attendu : 2 articles\n  - Vu : 2 articles\n- Captures dans l'atelier, BAS-1.",
        '## Rétrocompatibilité\n\n_À écrire : « rien ne casse », ou ce qui casserait pour une version déjà installée et comment c’est évité._',
        '## Décisions prises sans validation\n\n- pas de migration',
        '## Commits\n\n- `abc1234` fix(app): le cache',
        '---\nAtelier : BAS-1\n',
      ].join('\n\n'),
    )
  })
  it('prend la spec sans son titre quand il n’y a pas de résumé, et saute ce qui est vide', () => {
    const c = prBody({
      ident: 'BAS-2', request: '', summary: null, spec: '# Spec\n\nOn filtre.', tests: [], steps: [], rulings: [], commits: [],
    })
    expect(c).toBe(
      "## Cause et correctif\n\nOn filtre.\n\n## Preuve\n\n- Captures dans l'atelier, BAS-2.\n\n## Rétrocompatibilité\n\n_À écrire : « rien ne casse », ou ce qui casserait pour une version déjà installée et comment c’est évité._\n\n---\nAtelier : BAS-2\n",
    )
  })
  it('reprend la ligne « Rétrocompatibilité » du résumé dans sa section, et l’ôte du résumé', () => {
    const c = prBody({
      ident: 'BAS-3', request: '', summary: 'Colonne renommée.\nRétrocompatibilité : l’ancienne colonne reste jusqu’à la 1.4.', spec: null,
      tests: [], steps: [], rulings: [], commits: [],
    })
    expect(c).toContain('## Cause et correctif\n\nColonne renommée.\n\n## Preuve')
    expect(backwardCompatOf(c)).toBe('l’ancienne colonne reste jusqu’à la 1.4.')
  })
})

describe('ciDe', () => {
  const run = (status: string, conclusion: string | null) => ({ __typename: 'CheckRun', status, conclusion })
  it('dit rouge dès qu’un contrôle échoue, en cours tant qu’un tourne, verte quand tout est passé', () => {
    expect(ciOf([run('COMPLETED', 'SUCCESS'), run('COMPLETED', 'FAILURE')])).toBe('red')
    expect(ciOf([run('COMPLETED', 'SUCCESS'), run('IN_PROGRESS', null)])).toBe('running')
    expect(ciOf([run('COMPLETED', 'SUCCESS'), run('COMPLETED', 'SKIPPED'), run('COMPLETED', 'NEUTRAL')])).toBe('green')
    expect(ciOf([{ __typename: 'StatusContext', state: 'PENDING' }])).toBe('running')
    expect(ciOf([{ __typename: 'StatusContext', state: 'ERROR' }])).toBe('red')
    expect(ciOf([])).toBe('')
    expect(ciOf(undefined)).toBe('')
  })
})

describe('retrocompatDe', () => {
  it('rend le texte de la section, vide s’il manque ou n’est que l’invite', () => {
    expect(backwardCompatOf('## Preuve\n\nx\n\n## Rétrocompatibilité\n\nRien ne casse.\n\n## Commits\n\n- a')).toBe('Rien ne casse.')
    expect(backwardCompatOf('## Preuve\n\nx')).toBe('')
    expect(backwardCompatOf('## Rétrocompatibilité\n\n_À écrire : …_\n\n---')).toBe('')
    expect(backwardCompatOf('## Retrocompatibilite\n\nRien.')).toBe('Rien.')
  })
})

describe('après', () => {
  it('lit le lien et le numéro', () => {
    const s = 'Creating pull request…\nhttps://github.com/o/r/pull/12\n'
    expect(prUrlFromOutput(s)).toBe('https://github.com/o/r/pull/12')
    expect(prNumberFromUrl('https://github.com/o/r/pull/12')).toBe(12)
    expect(prUrlFromOutput('rien')).toBeNull()
  })
  it('dit les erreurs en clair', () => {
    expect(plainError('pr', 'To get started with GitHub CLI, please run:  gh auth login')).toMatch(/pas connecté/)
    expect(plainError('push', '! [rejected] b -> b (fetch first)')).toMatch(/Rien n’a été écrasé/)
    expect(plainError('remote', '')).toMatch(/origin/)
  })
  it('ajoute la leçon au CLAUDE.md, une fois', () => {
    const once = addLesson('# Projet\n\nRègles.\n\n', 'filtrer les 0')
    expect(once).toBe('# Projet\n\nRègles.\n\n- filtrer les 0\n')
    expect(addLesson(once, 'deux')).toBe(`${once}- deux\n`)
    expect(addLesson(once, 'filtrer les 0')).toBe(once)
    expect(addLesson('', 'x')).toBe('- x\n')
  })
})
