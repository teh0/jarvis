import { describe, expect, it } from 'vitest'
import {
  shouldQueue,
  stepDurations,
  demoFacts,
  demoQueue,
  demoOutcome,
  feedbackMessage,
  ordinal,
  nextDemo,
  demoProgress,
  queueRank,
  hasPlainSecret,
  nextAfterDemo,
  type DemoRow,
  type DemoStepRow,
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

const step = (x: Partial<DemoStepRow>): DemoStepRow => ({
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
    expect(demoQueue([c, a, b]).map((d) => d.ticket)).toEqual(['a', 'b', 'c'])
    expect(nextDemo([c, b, a])?.ticket).toBe('a')
  })

  it('« Lancer la démo maintenant » passe devant', () => {
    expect(nextDemo([a, b, { ...c, priority: 1 }])?.ticket).toBe('c')
  })

  it('une seule démo à la fois : rien ne démarre tant qu’une tourne', () => {
    expect(nextDemo([{ ...a, state: 'running' }, b, c])).toBeNull()
  })

  it('la suivante démarre quand la précédente est finie', () => {
    expect(nextDemo([{ ...a, state: 'passed' }, b, c])?.ticket).toBe('b')
  })

  it('le rang compte la démo en cours : la prochaine est 2e', () => {
    const l = [{ ...a, state: 'running' as const }, b, c]
    expect(queueRank(l, 'b')).toBe(2)
    expect(queueRank(l, 'c')).toBe(3)
    expect(queueRank(l, 'a')).toBeNull()
    expect(queueRank([b, c], 'b')).toBe(1)
  })

  it('les ordinaux', () => {
    expect([1, 2, 3].map(ordinal)).toEqual(['1re', '2e', '3e'])
  })
})

describe('issue et suite d’une démo', () => {
  it('pas d’issue tant qu’une étape reste à rapporter, ni sans plan', () => {
    expect(demoOutcome([])).toBeNull()
    expect(demoOutcome([{ status: 'ok' }, { status: 'todo' }])).toBeNull()
  })
  it('toutes vérifiées : passée', () => {
    expect(demoOutcome([{ status: 'ok' }, { status: 'ok' }, { status: 'ok' }])).toBe('passed')
  })
  it('une étape ratée : échec ; une étape bloquée l’emporte', () => {
    expect(demoOutcome([{ status: 'ok' }, { status: 'failed' }])).toBe('failed')
    expect(demoOutcome([{ status: 'failed' }, { status: 'blocked' }])).toBe('blocked')
  })
  it('un échec retourne au code une fois, puis t’attend', () => {
    expect(nextAfterDemo('failed', false)).toBe('retour_code')
    expect(nextAfterDemo('failed', true)).toBe('t_attend')
  })
  it('bloquée : t’attend directement ; passée : à vérifier', () => {
    expect(nextAfterDemo('blocked', false)).toBe('t_attend')
    expect(nextAfterDemo('passed', true)).toBe('a_verifier')
  })
})

describe('aMettreEnFile', () => {
  it('le code fini met la première démo en file', () => {
    expect(shouldQueue({ eligible: true, workflowDone: true, latest: null })).toBe(1)
  })
  it('rien tant que le workflow travaille, ni pour un ticket d’avant la démo', () => {
    expect(shouldQueue({ eligible: true, workflowDone: false, latest: null })).toBeNull()
    expect(shouldQueue({ eligible: false, workflowDone: true, latest: null })).toBeNull()
  })
  it('après un retour au code, la suivante attend que le workflow ait REPRIS puis fini', () => {
    const d = { state: 'failed' as const, attempt: 1 }
    expect(shouldQueue({ eligible: true, workflowDone: true, latest: { ...d, feedback: 'envoye' } })).toBeNull()
    expect(shouldQueue({ eligible: true, workflowDone: true, latest: { ...d, feedback: 'repris' } })).toBe(2)
  })
  it('une démo passée, bloquée ou déjà en file ne se remet pas en file', () => {
    for (const state of ['passed', 'blocked', 'queued', 'running'] as const)
      expect(shouldQueue({ eligible: true, workflowDone: true, latest: { state: state, feedback: '', attempt: 1 } })).toBeNull()
  })
})

describe('faitsDemo et progression', () => {
  const defaults = { steps: [], queueRank: null, shouldQueue: false, idle: false, previousSentBack: false }

  it('en file : « démo · en file, 2e »', () => {
    const f = demoFacts({ ...defaults, latest: demo({}), queueRank: 2 })
    expect(f.state).toBe('en_file')
    expect(demoProgress(f)?.label).toBe('démo · en file, 2e')
  })

  it('en cours : « démo 3/5 »', () => {
    const steps = [1, 2, 3, 4, 5].map((n) => step({ id: n, n, status: n <= 3 ? 'ok' : 'todo' }))
    const f = demoFacts({ ...defaults, latest: demo({ state: 'running' }), steps: steps })
    expect(f.state).toBe('en_cours')
    expect(demoProgress(f)).toMatchObject({ stage: 'demo', done: 3, total: 5, label: 'démo 3/5' })
  })

  it('au repos sans avoir tout rapporté', () => {
    expect(demoFacts({ ...defaults, latest: demo({ state: 'running' }), idle: true }).state).toBe('au_repos')
  })

  it('à venir quand le code vient de finir', () => {
    const f = demoFacts({ ...defaults, latest: null, shouldQueue: true })
    expect(f.state).toBe('a_venir')
    expect(demoProgress(f)?.label).toBe('démo · en file')
  })

  it('un échec renvoyé : retour au code, et la progression rend la main au workflow', () => {
    const f = demoFacts({ ...defaults, latest: demo({ state: 'failed', feedback: 'envoye' }) })
    expect(f.state).toBe('retour_code')
    expect(demoProgress(f)).toBeNull()
  })

  it('un second échec : t’attend, avec l’étape ratée', () => {
    const steps = [step({ n: 1, status: 'ok' }), step({ id: 2, n: 2, status: 'failed', note: 'une ligne à 0' })]
    const f = demoFacts({ ...defaults, latest: demo({ state: 'failed', attempt: 2 }), steps: steps, previousSentBack: true })
    expect(f.state).toBe('t_attend')
    expect(f.step).toMatchObject({ n: 2, note: 'une ligne à 0' })
    expect(demoProgress(f)?.label).toBe('démo · étape 2 ratée')
  })

  it('bloquée : t’attend, avec la raison', () => {
    const f = demoFacts({ ...defaults, latest: demo({ state: 'blocked', reason: 'la session s’est arrêtée' }) })
    expect(f).toMatchObject({ state: 't_attend', reason: 'la session s’est arrêtée' })
  })

  it('pas de démo : rien à dire', () => {
    expect(demoFacts({ ...defaults, latest: null }).state).toBe('aucune')
  })
})

describe('durées et retour', () => {
  it('chaque étape dure de la fin de la précédente (ou du plan) à la sienne', () => {
    const l = stepDurations('2026-10-10T10:00:00Z', [
      { ended_at: '2026-10-10T10:00:30Z' },
      { ended_at: '2026-10-10T10:02:00Z' },
      { ended_at: null },
    ])
    expect(l).toEqual([30_000, 90_000, null])
  })

  it('le message de retour dit l’étape, l’attendu, le constaté et la capture', () => {
    const m = feedbackMessage(1, [
      step({ n: 1, status: 'ok' }),
      step({ id: 2, n: 2, status: 'failed', note: 'une ligne « Petit-déjeuner 0 »', screenshot_path: '/tmp/e2.png' }),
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
    expect(hasPlainSecret('compte test@basta.fr, mot de passe : Basta2026!')).toBe(true)
    expect(hasPlainSecret('token=ghp_abcdefghijkl')).toBe(true)
  })
  it('laisse passer ce qui dit où le trouver', () => {
    expect(hasPlainSecret('le mot de passe est dans .env.local (TEST_PASSWORD)')).toBe(false)
    expect(hasPlainSecret('password: TEST_PASSWORD du trousseau')).toBe(false)
    expect(hasPlainSecret('demander le mot de passe à Theo')).toBe(false)
  })
})
