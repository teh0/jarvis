import { describe, expect, it } from 'vitest'
import {
  ajouterLecon,
  corpsPR,
  detecterConvention,
  erreurEnClair,
  extraireLecon,
  extraireRulings,
  extraireTests,
  lienDansSortie,
  nettoyerResume,
  numeroDeLien,
  resumerDemande,
  retrocompatDe,
  ciDe,
  titrePR,
} from './pr'

describe('detecterConvention', () => {
  it('lit gitmoji et conventional commits ensemble, avec la portée la plus fréquente', () => {
    const c = detecterConvention([
      ':bug: fix(app): le panier se vide',
      ':sparkles: feat(app): un bouton',
      ':memo: docs: le readme',
      'Merge branch main',
    ])
    expect(c).toEqual({ gitmoji: 'code', conventional: true, portee: 'app' })
  })

  it('reconnaît les emojis en clair', () => {
    expect(detecterConvention(['\u{1F41B} corrige', '✨ ajoute']).gitmoji).toBe('emoji')
  })

  it('ne voit rien dans un historique libre', () => {
    expect(detecterConvention(['Corrige le panier', 'WIP', 'fix(app): un seul'])).toEqual({
      gitmoji: '',
      conventional: false,
      portee: 'app',
    })
    expect(detecterConvention([])).toEqual({ gitmoji: '', conventional: false, portee: '' })
  })
})

describe('titrePR', () => {
  const conv = { gitmoji: 'code' as const, conventional: true, portee: 'app' }
  it('habille le titre du ticket comme le dépôt', () => {
    expect(titrePR({ titre: 'Le panier se vide.', type: 'bug', convention: conv })).toBe(
      ':bug: fix(app): le panier se vide',
    )
  })
  it('prend la portée des commits de la branche quand ils en ont une', () => {
    expect(
      titrePR({ titre: 'Un export', type: 'feature', convention: conv, commitsBranche: ['feat(api): x'] }),
    ).toBe(':sparkles: feat(api): un export')
  })
  it('garde un sigle en tête, et le titre seul sans convention', () => {
    expect(
      titrePR({ titre: 'API lente', type: 'bug', convention: { gitmoji: '', conventional: true, portee: '' } }),
    ).toBe('fix: API lente')
    expect(
      titrePR({ titre: 'Le panier', type: 'bug', convention: { gitmoji: '', conventional: false, portee: '' } }),
    ).toBe('Le panier')
  })
})

describe('extraire', () => {
  it('les rulings du journal, sans doublon, avec ou sans puce', () => {
    const j = 'Task 1: complete\nRuling: on garde le cache\n- **Ruling:** pas de migration\nRuling: on garde le cache'
    expect(extraireRulings(j)).toEqual(['on garde le cache', 'pas de migration'])
  })
  it('la dernière leçon, ou rien', () => {
    expect(extraireLecon('Fini.\nLeçon: filtrer les quantités à 0\nLecon : la vraie')).toBe('la vraie')
    expect(extraireLecon('Fini, rien de durable.')).toBeNull()
  })
  it('les lignes qui parlent des tests', () => {
    expect(
      extraireTests(['Fait.\n- 42 tests passent (vitest)\n- le bouton est bleu', 'Tests: 3 passed']),
    ).toEqual(['42 tests passent (vitest)', 'Tests: 3 passed'])
  })
})

describe('nettoyerResume', () => {
  it('retire la leçon et la liste des rulings, garde le reste', () => {
    const r = 'La cause : un filtre.\n\nRulings I made:\n- un\n- deux\n\nLe correctif tient en une ligne.\nLeçon: x'
    expect(nettoyerResume(r)).toBe('La cause : un filtre.\n\nLe correctif tient en une ligne.')
  })
})

describe('resumerDemande', () => {
  it('sans capture, sans titre, en quelques lignes', () => {
    const d = '# Le panier\n\n![capture](atelier://x.png)\nLe panier se vide quand on revient.\n\n\nÉtapes :\n1. a\n2. b\n3. c\n4. d\n5. e'
    expect(resumerDemande(d)).toBe('Le panier se vide quand on revient.\n\nÉtapes :\n1. a\n2. b\n3. c')
  })
})

describe('corpsPR', () => {
  it('assemble les sections courtes, et le pied', () => {
    const c = corpsPR({
      ident: 'BAS-1',
      demande: 'Le panier se vide.',
      resume: 'La cause : le cache.\nLeçon: x',
      spec: '# Spec\nignorée',
      tests: ['42 tests passent'],
      etapes: [{ n: 1, action: 'Ouvrir le panier', attendu: '2 articles', note: '2 articles' }],
      rulings: ['pas de migration'],
      commits: [{ court: 'abc1234', sujet: 'fix(app): le cache' }],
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
    const c = corpsPR({
      ident: 'BAS-2', demande: '', resume: null, spec: '# Spec\n\nOn filtre.', tests: [], etapes: [], rulings: [], commits: [],
    })
    expect(c).toBe(
      "## Cause et correctif\n\nOn filtre.\n\n## Preuve\n\n- Captures dans l'atelier, BAS-2.\n\n## Rétrocompatibilité\n\n_À écrire : « rien ne casse », ou ce qui casserait pour une version déjà installée et comment c’est évité._\n\n---\nAtelier : BAS-2\n",
    )
  })
  it('reprend la ligne « Rétrocompatibilité » du résumé dans sa section, et l’ôte du résumé', () => {
    const c = corpsPR({
      ident: 'BAS-3', demande: '', resume: 'Colonne renommée.\nRétrocompatibilité : l’ancienne colonne reste jusqu’à la 1.4.', spec: null,
      tests: [], etapes: [], rulings: [], commits: [],
    })
    expect(c).toContain('## Cause et correctif\n\nColonne renommée.\n\n## Preuve')
    expect(retrocompatDe(c)).toBe('l’ancienne colonne reste jusqu’à la 1.4.')
  })
})

describe('ciDe', () => {
  const run = (status: string, conclusion: string | null) => ({ __typename: 'CheckRun', status, conclusion })
  it('dit rouge dès qu’un contrôle échoue, en cours tant qu’un tourne, verte quand tout est passé', () => {
    expect(ciDe([run('COMPLETED', 'SUCCESS'), run('COMPLETED', 'FAILURE')])).toBe('rouge')
    expect(ciDe([run('COMPLETED', 'SUCCESS'), run('IN_PROGRESS', null)])).toBe('en_cours')
    expect(ciDe([run('COMPLETED', 'SUCCESS'), run('COMPLETED', 'SKIPPED'), run('COMPLETED', 'NEUTRAL')])).toBe('verte')
    expect(ciDe([{ __typename: 'StatusContext', state: 'PENDING' }])).toBe('en_cours')
    expect(ciDe([{ __typename: 'StatusContext', state: 'ERROR' }])).toBe('rouge')
    expect(ciDe([])).toBe('')
    expect(ciDe(undefined)).toBe('')
  })
})

describe('retrocompatDe', () => {
  it('rend le texte de la section, vide s’il manque ou n’est que l’invite', () => {
    expect(retrocompatDe('## Preuve\n\nx\n\n## Rétrocompatibilité\n\nRien ne casse.\n\n## Commits\n\n- a')).toBe('Rien ne casse.')
    expect(retrocompatDe('## Preuve\n\nx')).toBe('')
    expect(retrocompatDe('## Rétrocompatibilité\n\n_À écrire : …_\n\n---')).toBe('')
    expect(retrocompatDe('## Retrocompatibilite\n\nRien.')).toBe('Rien.')
  })
})

describe('après', () => {
  it('lit le lien et le numéro', () => {
    const s = 'Creating pull request…\nhttps://github.com/o/r/pull/12\n'
    expect(lienDansSortie(s)).toBe('https://github.com/o/r/pull/12')
    expect(numeroDeLien('https://github.com/o/r/pull/12')).toBe(12)
    expect(lienDansSortie('rien')).toBeNull()
  })
  it('dit les erreurs en clair', () => {
    expect(erreurEnClair('pr', 'To get started with GitHub CLI, please run:  gh auth login')).toMatch(/pas connecté/)
    expect(erreurEnClair('push', '! [rejected] b -> b (fetch first)')).toMatch(/Rien n’a été écrasé/)
    expect(erreurEnClair('remote', '')).toMatch(/origin/)
  })
  it('ajoute la leçon au CLAUDE.md, une fois', () => {
    const un = ajouterLecon('# Projet\n\nRègles.\n\n', 'filtrer les 0')
    expect(un).toBe('# Projet\n\nRègles.\n\n- filtrer les 0\n')
    expect(ajouterLecon(un, 'deux')).toBe(`${un}- deux\n`)
    expect(ajouterLecon(un, 'filtrer les 0')).toBe(un)
    expect(ajouterLecon('', 'x')).toBe('- x\n')
  })
})
