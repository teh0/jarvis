import { describe, expect, it } from 'vitest'
import {
  aMettreEnFile,
  durees,
  faitsDemo,
  file,
  issue,
  messageDeRetour,
  ordinal,
  prochaine,
  progressionDemo,
  rang,
  secretEnClair,
  suite,
  type DemoRow,
  type EtapeRow,
} from './demo.js'

const demo = (x: Partial<DemoRow>): DemoRow => ({
  id: 1,
  ticket: 't1',
  attempt: 1,
  state: 'queued',
  priority: 0,
  queued_at: '2026-10-10T10:00:00.000Z',
  started_at: null,
  ended_at: null,
  session: '',
  reason: '',
  feedback: '',
  planned_at: null,
  ...x,
})

const etape = (x: Partial<EtapeRow>): EtapeRow => ({
  id: 1,
  demo: 1,
  n: 1,
  action: 'choisir 4 repas et 1 petit-déjeuner',
  expected: 'la liste affiche 1 petit-déjeuner, sans ligne à 0',
  status: 'todo',
  note: '',
  ended_at: null,
  screenshot_path: '',
  screenshot: false,
  ...x,
})

describe('la file des démos', () => {
  const a = demo({ id: 1, ticket: 'a', queued_at: '2026-10-10T10:00:00Z' })
  const b = demo({ id: 2, ticket: 'b', queued_at: '2026-10-10T10:01:00Z' })
  const c = demo({ id: 3, ticket: 'c', queued_at: '2026-10-10T10:02:00Z' })

  it('premier arrivé, premier servi', () => {
    expect(file([c, a, b]).map((d) => d.ticket)).toEqual(['a', 'b', 'c'])
    expect(prochaine([c, b, a])?.ticket).toBe('a')
  })

  it('« Lancer la démo maintenant » passe devant', () => {
    expect(prochaine([a, b, { ...c, priority: 1 }])?.ticket).toBe('c')
  })

  it('une seule démo à la fois : rien ne démarre tant qu’une tourne', () => {
    expect(prochaine([{ ...a, state: 'running' }, b, c])).toBeNull()
  })

  it('la suivante démarre quand la précédente est finie', () => {
    expect(prochaine([{ ...a, state: 'passed' }, b, c])?.ticket).toBe('b')
  })

  it('le rang compte la démo en cours : la prochaine est 2e', () => {
    const l = [{ ...a, state: 'running' as const }, b, c]
    expect(rang(l, 'b')).toBe(2)
    expect(rang(l, 'c')).toBe(3)
    expect(rang(l, 'a')).toBeNull()
    expect(rang([b, c], 'b')).toBe(1)
  })

  it('les ordinaux', () => {
    expect([1, 2, 3].map(ordinal)).toEqual(['1re', '2e', '3e'])
  })
})

describe('issue et suite d’une démo', () => {
  it('pas d’issue tant qu’une étape reste à rapporter, ni sans plan', () => {
    expect(issue([])).toBeNull()
    expect(issue([{ status: 'ok' }, { status: 'todo' }])).toBeNull()
  })
  it('toutes vérifiées : passée', () => {
    expect(issue([{ status: 'ok' }, { status: 'ok' }, { status: 'ok' }])).toBe('passed')
  })
  it('une étape ratée : échec ; une étape bloquée l’emporte', () => {
    expect(issue([{ status: 'ok' }, { status: 'failed' }])).toBe('failed')
    expect(issue([{ status: 'failed' }, { status: 'blocked' }])).toBe('blocked')
  })
  it('un échec retourne au code une fois, puis t’attend', () => {
    expect(suite('failed', false)).toBe('retour_code')
    expect(suite('failed', true)).toBe('t_attend')
  })
  it('bloquée : t’attend directement ; passée : à vérifier', () => {
    expect(suite('blocked', false)).toBe('t_attend')
    expect(suite('passed', true)).toBe('a_verifier')
  })
})

describe('aMettreEnFile', () => {
  it('le code fini met la première démo en file', () => {
    expect(aMettreEnFile({ eligible: true, workflowFini: true, derniere: null })).toBe(1)
  })
  it('rien tant que le workflow travaille, ni pour un ticket d’avant la démo', () => {
    expect(aMettreEnFile({ eligible: true, workflowFini: false, derniere: null })).toBeNull()
    expect(aMettreEnFile({ eligible: false, workflowFini: true, derniere: null })).toBeNull()
  })
  it('après un retour au code, la suivante attend que le workflow ait REPRIS puis fini', () => {
    const d = { state: 'failed' as const, attempt: 1 }
    expect(aMettreEnFile({ eligible: true, workflowFini: true, derniere: { ...d, feedback: 'envoye' } })).toBeNull()
    expect(aMettreEnFile({ eligible: true, workflowFini: true, derniere: { ...d, feedback: 'repris' } })).toBe(2)
  })
  it('une démo passée, bloquée ou déjà en file ne se remet pas en file', () => {
    for (const etat of ['passed', 'blocked', 'queued', 'running'] as const)
      expect(aMettreEnFile({ eligible: true, workflowFini: true, derniere: { state: etat, feedback: '', attempt: 1 } })).toBeNull()
  })
})

describe('faitsDemo et progression', () => {
  const sans = { etapes: [], rang: null, aMettreEnFile: false, auRepos: false, precedenteRenvoyee: false }

  it('en file : « démo · en file, 2e »', () => {
    const f = faitsDemo({ ...sans, derniere: demo({}), rang: 2 })
    expect(f.etat).toBe('en_file')
    expect(progressionDemo(f)?.libelle).toBe('démo · en file, 2e')
  })

  it('en cours : « démo 3/5 »', () => {
    const etapes = [1, 2, 3, 4, 5].map((n) => etape({ id: n, n, status: n <= 3 ? 'ok' : 'todo' }))
    const f = faitsDemo({ ...sans, derniere: demo({ state: 'running' }), etapes })
    expect(f.etat).toBe('en_cours')
    expect(progressionDemo(f)).toMatchObject({ etape: 'demo', faites: 3, total: 5, libelle: 'démo 3/5' })
  })

  it('au repos sans avoir tout rapporté', () => {
    expect(faitsDemo({ ...sans, derniere: demo({ state: 'running' }), auRepos: true }).etat).toBe('au_repos')
  })

  it('à venir quand le code vient de finir', () => {
    const f = faitsDemo({ ...sans, derniere: null, aMettreEnFile: true })
    expect(f.etat).toBe('a_venir')
    expect(progressionDemo(f)?.libelle).toBe('démo · en file')
  })

  it('un échec renvoyé : retour au code, et la progression rend la main au workflow', () => {
    const f = faitsDemo({ ...sans, derniere: demo({ state: 'failed', feedback: 'envoye' }) })
    expect(f.etat).toBe('retour_code')
    expect(progressionDemo(f)).toBeNull()
  })

  it('un second échec : t’attend, avec l’étape ratée', () => {
    const etapes = [etape({ n: 1, status: 'ok' }), etape({ id: 2, n: 2, status: 'failed', note: 'une ligne à 0' })]
    const f = faitsDemo({ ...sans, derniere: demo({ state: 'failed', attempt: 2 }), etapes, precedenteRenvoyee: true })
    expect(f.etat).toBe('t_attend')
    expect(f.etape).toMatchObject({ n: 2, note: 'une ligne à 0' })
    expect(progressionDemo(f)?.libelle).toBe('démo · étape 2 ratée')
  })

  it('bloquée : t’attend, avec la raison', () => {
    const f = faitsDemo({ ...sans, derniere: demo({ state: 'blocked', reason: 'la session s’est arrêtée' }) })
    expect(f).toMatchObject({ etat: 't_attend', raison: 'la session s’est arrêtée' })
  })

  it('pas de démo : rien à dire', () => {
    expect(faitsDemo({ ...sans, derniere: null }).etat).toBe('aucune')
  })
})

describe('durées et retour', () => {
  it('chaque étape dure de la fin de la précédente (ou du plan) à la sienne', () => {
    const l = durees('2026-10-10T10:00:00Z', [
      { ended_at: '2026-10-10T10:00:30Z' },
      { ended_at: '2026-10-10T10:02:00Z' },
      { ended_at: null },
    ])
    expect(l).toEqual([30_000, 90_000, null])
  })

  it('le message de retour dit l’étape, l’attendu, le constaté et la capture', () => {
    const m = messageDeRetour(1, [
      etape({ n: 1, status: 'ok' }),
      etape({ id: 2, n: 2, status: 'failed', note: 'une ligne « Petit-déjeuner 0 »', screenshot_path: '/tmp/e2.png' }),
    ])
    expect(m).toContain('tentative 1')
    expect(m).toContain('Étape 2 — choisir 4 repas')
    expect(m).toContain('Attendu : la liste affiche 1 petit-déjeuner')
    expect(m).toContain('Constaté : une ligne « Petit-déjeuner 0 »')
    expect(m).toContain('Capture : /tmp/e2.png')
    expect(m).not.toContain('Étape 1')
  })
})

describe('aucun secret dans la fiche', () => {
  it('attrape un secret écrit en clair', () => {
    expect(secretEnClair('compte test@basta.fr, mot de passe : Basta2026!')).toBe(true)
    expect(secretEnClair('token=ghp_abcdefghijkl')).toBe(true)
  })
  it('laisse passer ce qui dit où le trouver', () => {
    expect(secretEnClair('le mot de passe est dans .env.local (TEST_PASSWORD)')).toBe(false)
    expect(secretEnClair('password: TEST_PASSWORD du trousseau')).toBe(false)
    expect(secretEnClair('demander le mot de passe à Theo')).toBe(false)
  })
})
