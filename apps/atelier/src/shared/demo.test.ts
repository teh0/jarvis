import { describe, expect, it } from 'vitest'
import {
  stepDurations,
  demoFacts,
  demoOutcome,
  testResultMessage,
  demoProgress,
  hasPlainSecret,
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
  state: 'toTest',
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

describe('a demo’s outcome', () => {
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
})

describe('demoFacts and progress', () => {
  it('to test: "à tester 1/3"', () => {
    const steps = [1, 2, 3].map((n) => step({ id: n, n, status: n === 1 ? 'ok' : 'todo' }))
    const f = demoFacts({ latest: demo({}), steps })
    expect(f.state).toBe('toTest')
    expect(demoProgress(f)).toMatchObject({ stage: 'demo', done: 1, total: 3 })
  })

  it('running: "démo 3/5"', () => {
    const steps = [1, 2, 3, 4, 5].map((n) => step({ id: n, n, status: n <= 3 ? 'ok' : 'todo' }))
    const f = demoFacts({ latest: demo({ state: 'running' }), steps })
    expect(f.state).toBe('running')
    expect(demoProgress(f)).toMatchObject({ stage: 'demo', done: 3, total: 5, label: 'démo 3/5' })
  })

  it('failed: with the failed step', () => {
    const steps = [step({ n: 1, status: 'ok' }), step({ id: 2, n: 2, status: 'failed', note: 'une ligne à 0' })]
    const f = demoFacts({ latest: demo({ state: 'failed', attempt: 2 }), steps })
    expect(f.state).toBe('failed')
    expect(f.step).toMatchObject({ n: 2, note: 'une ligne à 0' })
    expect(demoProgress(f)?.label).toBe('démo · étape 2 ratée')
  })

  it('blocked: with the reason', () => {
    const f = demoFacts({ latest: demo({ state: 'blocked', reason: 'la session s’est arrêtée' }), steps: [] })
    expect(f).toMatchObject({ state: 'blocked', reason: 'la session s’est arrêtée' })
  })

  it('no demo, or a cancelled one: nothing to say', () => {
    expect(demoFacts({ latest: null, steps: [] }).state).toBe('none')
    expect(demoFacts({ latest: demo({ state: 'cancelled' }), steps: [] }).state).toBe('none')
  })
})

describe('durations', () => {
  it('each step lasts from the end of the previous one (or the plan) to its own', () => {
    const l = stepDurations('2026-10-10T10:00:00Z', [
      { ended_at: '2026-10-10T10:00:30Z' },
      { ended_at: '2026-10-10T10:02:00Z' },
      { ended_at: null },
    ])
    expect(l).toEqual([30_000, 90_000, null])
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
