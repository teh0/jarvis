import { describe, expect, it } from 'vitest'
import {
  shouldQueue,
  stepDurations,
  demoFacts,
  demoQueue,
  demoOutcome,
  feedbackMessage,
  testResultMessage,
  ordinal,
  nextDemo,
  demoProgress,
  queueRank,
  hasPlainSecret,
  nextAfterDemo,
  viewAsSentence,
  withAddress,
  sheetRole,
  todoOf,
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
  summary: '',
  todo: '[]',
  reply: '',
  origin: '',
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

describe('the demo queue', () => {
  const a = demo({ id: 1, ticket: 'a', queued_at: '2026-10-10T10:00:00Z' })
  const b = demo({ id: 2, ticket: 'b', queued_at: '2026-10-10T10:01:00Z' })
  const c = demo({ id: 3, ticket: 'c', queued_at: '2026-10-10T10:02:00Z' })

  it('first come, first served', () => {
    expect(demoQueue([c, a, b]).map((d) => d.ticket)).toEqual(['a', 'b', 'c'])
    expect(nextDemo([c, b, a])?.ticket).toBe('a')
  })

  it('"Lancer la démo maintenant" jumps the queue', () => {
    expect(nextDemo([a, b, { ...c, priority: 1 }])?.ticket).toBe('c')
  })

  it('one demo at a time: nothing starts while one runs', () => {
    expect(nextDemo([{ ...a, state: 'running' }, b, c])).toBeNull()
  })

  it('the next starts when the previous one is done', () => {
    expect(nextDemo([{ ...a, state: 'passed' }, b, c])?.ticket).toBe('b')
  })

  it('the rank counts the running demo: the next one is 2nd', () => {
    const l = [{ ...a, state: 'running' as const }, b, c]
    expect(queueRank(l, 'b')).toBe(2)
    expect(queueRank(l, 'c')).toBe(3)
    expect(queueRank(l, 'a')).toBeNull()
    expect(queueRank([b, c], 'b')).toBe(1)
  })

  it('ordinals', () => {
    expect([1, 2, 3].map(ordinal)).toEqual(['1re', '2e', '3e'])
  })
})

describe('a demo’s outcome and what follows', () => {
  it('no outcome while a step is left to report, nor without a plan', () => {
    expect(demoOutcome([])).toBeNull()
    expect(demoOutcome([{ status: 'ok' }, { status: 'todo' }])).toBeNull()
  })
  it('all verified: passed', () => {
    expect(demoOutcome([{ status: 'ok' }, { status: 'ok' }, { status: 'ok' }])).toBe('passed')
  })
  it('a failed step: failed; a blocked step wins', () => {
    expect(demoOutcome([{ status: 'ok' }, { status: 'failed' }])).toBe('failed')
    expect(demoOutcome([{ status: 'failed' }, { status: 'blocked' }])).toBe('blocked')
  })
  it('a failure goes back to code once, then waits on you', () => {
    expect(nextAfterDemo('failed', false)).toBe('backToCode')
    expect(nextAfterDemo('failed', true)).toBe('waitingOnYou')
  })
  it('blocked: waits on you directly; passed: to review', () => {
    expect(nextAfterDemo('blocked', false)).toBe('waitingOnYou')
    expect(nextAfterDemo('passed', true)).toBe('toReview')
  })
})

describe('shouldQueue', () => {
  it('finished code queues the first demo', () => {
    expect(shouldQueue({ eligible: true, workflowDone: true, latest: null })).toBe(1)
  })
  it('nothing while the workflow works, nor for a ticket older than the demo', () => {
    expect(shouldQueue({ eligible: true, workflowDone: false, latest: null })).toBeNull()
    expect(shouldQueue({ eligible: false, workflowDone: true, latest: null })).toBeNull()
  })
  it('after a send-back to code, the next waits for the workflow to PICK IT UP then finish', () => {
    const d = { state: 'failed' as const, attempt: 1 }
    expect(shouldQueue({ eligible: true, workflowDone: true, latest: { ...d, feedback: 'sent' } })).toBeNull()
    expect(shouldQueue({ eligible: true, workflowDone: true, latest: { ...d, feedback: 'resumed' } })).toBe(2)
  })
  it('a passed, blocked or already queued demo is not queued again', () => {
    for (const state of ['passed', 'blocked', 'queued', 'running'] as const)
      expect(shouldQueue({ eligible: true, workflowDone: true, latest: { state, feedback: '', attempt: 1 } })).toBeNull()
  })
})

describe('demoFacts and progress', () => {
  const defaults = { steps: [], queueRank: null, shouldQueue: false, idle: false, previousSentBack: false }

  it('queued: "démo · en file, 2e"', () => {
    const f = demoFacts({ ...defaults, latest: demo({}), queueRank: 2 })
    expect(f.state).toBe('queued')
    expect(demoProgress(f)?.label).toBe('démo · en file, 2e')
  })

  it('running: "démo 3/5"', () => {
    const steps = [1, 2, 3, 4, 5].map((n) => step({ id: n, n, status: n <= 3 ? 'ok' : 'todo' }))
    const f = demoFacts({ ...defaults, latest: demo({ state: 'running' }), steps })
    expect(f.state).toBe('running')
    expect(demoProgress(f)).toMatchObject({ stage: 'demo', done: 3, total: 5, label: 'démo 3/5' })
  })

  it('idle without having reported everything', () => {
    expect(demoFacts({ ...defaults, latest: demo({ state: 'running' }), idle: true }).state).toBe('idle')
  })

  it('upcoming when the code just finished', () => {
    const f = demoFacts({ ...defaults, latest: null, shouldQueue: true })
    expect(f.state).toBe('upcoming')
    expect(demoProgress(f)?.label).toBe('démo · en file')
  })

  it('a sent-back failure: back to code, and progress hands over to the workflow', () => {
    const f = demoFacts({ ...defaults, latest: demo({ state: 'failed', feedback: 'sent' }) })
    expect(f.state).toBe('backToCode')
    expect(demoProgress(f)).toBeNull()
  })

  it('a second failure: waits on you, with the failed step', () => {
    const steps = [step({ n: 1, status: 'ok' }), step({ id: 2, n: 2, status: 'failed', note: 'une ligne à 0' })]
    const f = demoFacts({ ...defaults, latest: demo({ state: 'failed', attempt: 2 }), steps, previousSentBack: true })
    expect(f.state).toBe('waitingOnYou')
    expect(f.step).toMatchObject({ n: 2, note: 'une ligne à 0' })
    expect(demoProgress(f)?.label).toBe('démo · étape 2 ratée')
  })

  it('blocked: waits on you, with the reason', () => {
    const f = demoFacts({ ...defaults, latest: demo({ state: 'blocked', reason: 'la session s’est arrêtée' }) })
    expect(f).toMatchObject({ state: 'waitingOnYou', reason: 'la session s’est arrêtée' })
  })

  it('no demo: nothing to say', () => {
    expect(demoFacts({ ...defaults, latest: null }).state).toBe('none')
  })
})

describe('durations and feedback', () => {
  it('each step lasts from the end of the previous one (or the plan) to its own', () => {
    const l = stepDurations('2026-10-10T10:00:00Z', [
      { ended_at: '2026-10-10T10:00:30Z' },
      { ended_at: '2026-10-10T10:02:00Z' },
      { ended_at: null },
    ])
    expect(l).toEqual([30_000, 90_000, null])
  })

  it('the feedback message gives the step, the expected, the observed and the screenshot', () => {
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

describe('no secret in the sheet', () => {
  it('catches a secret written in plain text', () => {
    expect(hasPlainSecret('compte test@basta.fr, mot de passe : Basta2026!')).toBe(true)
    expect(hasPlainSecret('token=ghp_abcdefghijkl')).toBe(true)
  })
  it('lets through what says where to find it', () => {
    expect(hasPlainSecret('le mot de passe est dans .env.local (TEST_PASSWORD)')).toBe(false)
    expect(hasPlainSecret('password: TEST_PASSWORD du trousseau')).toBe(false)
    expect(hasPlainSecret('demander le mot de passe à Theo')).toBe(false)
  })
})

describe('« Voir » as a sentence (the old fixed value, taken over)', () => {
  it('turns the stored list, or an old single value, into a French sentence', () => {
    expect(viewAsSentence('["ios-simulator","browser"]')).toBe('Simulateur iOS et navigateur')
    expect(viewAsSentence('ios-simulator')).toBe('Simulateur iOS')
    expect(viewAsSentence('["ios-simulator","android-emulator","browser"]')).toBe(
      'Simulateur iOS, émulateur Android et navigateur',
    )
    expect(viewAsSentence(['browser'])).toBe('Navigateur')
    expect(viewAsSentence('["none"]')).toBe('Aucun')
    expect(viewAsSentence('[]')).toBe('')
    expect(viewAsSentence('')).toBe('')
  })
  it('keeps free text as written: nothing is lost', () => {
    expect(viewAsSentence("l'app sur le simulateur iOS, le back-office dans le navigateur")).toBe(
      "l'app sur le simulateur iOS, le back-office dans le navigateur",
    )
  })
})

describe('the address joins « Lancer »', () => {
  it('is added after the launch text, unless already there', () => {
    expect(withAddress('pnpm dev', 'http://localhost:5173')).toBe('pnpm dev\n\nAdresse : http://localhost:5173')
    expect(withAddress('', 'http://localhost:5173')).toBe('Adresse : http://localhost:5173')
    expect(withAddress('pnpm dev, puis http://localhost:5173', 'http://localhost:5173')).toBe(
      'pnpm dev, puis http://localhost:5173',
    )
    expect(withAddress('flutter run', '  ')).toBe('flutter run')
  })
})

describe('each session receives its parts of the sheet', () => {
  const sheet = {
    launch: 'flutter run',
    view: 'Simulateur iOS',
    sign_in: 'compte test, .env.local',
    verify: 'flutter test',
    guardrails: 'Aucun paiement réel.',
    release_process: 'Tag app-v<version>',
  }
  const text = (s: Parameters<typeof sheetRole>[0]): string => sheetRole(s, sheet).join('\n')

  it('the workflow: Vérifier and the guardrails', () => {
    const c = text('workflow')
    expect(c).toContain('Vérifier :\nflutter test')
    expect(c).not.toContain('flutter run')
    expect(c).not.toContain('Tag app-v')
    expect(c).toContain('Aucun paiement réel.')
  })
  it('the cleanup: the guardrails only', () => {
    const c = text('cleanup')
    expect(c).not.toContain('FICHE DU PROJET')
    expect(c).not.toContain('flutter test')
    expect(c).toContain('Aucun paiement réel.')
  })
  it('the demo: Lancer, Voir, Entrer, Vérifier and the guardrails', () => {
    const c = text('demo')
    for (const x of ['Lancer :\nflutter run', 'Voir :\nSimulateur iOS', 'Entrer :\ncompte test', 'Vérifier :\nflutter test'])
      expect(c).toContain(x)
    expect(c).not.toContain('Tag app-v')
    expect(c.indexOf('Aucun paiement réel.')).toBeGreaterThan(c.indexOf('flutter test'))
  })
  it('the release: Livraison and the guardrails', () => {
    const c = text('release')
    expect(c).toContain('Livraison :\nTag app-v<version>')
    expect(c).not.toContain('flutter run')
    expect(c).toContain('Aucun paiement réel.')
  })
  it('always carries the atelier rule; an empty part or a missing sheet is said', () => {
    expect(text('cleanup')).toMatch(/ceux qui l'utilisent déjà/)
    expect(sheetRole('demo', { ...sheet, sign_in: '' }).join('\n')).toContain('Entrer :\n(non dit)')
    const none = sheetRole('demo', null).join('\n')
    expect(none).toContain("pas encore de fiche")
    expect(none).toMatch(/ceux qui l'utilisent déjà/)
    expect(none).toMatch(/pas encore écrit de garde-fous/)
  })
})

describe('todoOf', () => {
  it('reads the list, and a broken value as nothing', () => {
    expect(todoOf('["Appliquer la migration", " "]')).toEqual(['Appliquer la migration'])
    expect(todoOf('pas du json')).toEqual([])
    expect(todoOf(undefined)).toEqual([])
  })
})

describe('testResultMessage: the person tested by hand', () => {
  it('lists every step, works or not with what they saw, under "Test"', () => {
    const m = testResultMessage(2, [
      step({ n: 1, action: 'ouvrir la liste', expected: '1 petit-déjeuner', status: 'ok' }),
      step({ id: 2, n: 2, action: 'choisir 4 repas', expected: 'pas de ligne à 0', status: 'failed', note: 'une ligne à 0 en bas' }),
    ])
    expect(m.split('\n')[0]).toBe('Test (attempt 2): the person tested by hand.')
    expect(m).toContain('1. ouvrir la liste → 1 petit-déjeuner — works')
    expect(m).toContain("2. choisir 4 repas → pas de ligne à 0 — doesn't work: une ligne à 0 en bas")
  })
})
