import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { open, dbPath } from './db.js'
import {
  closeDemo,
  demoRole,
  sheetHistory,
  revertChange,
  startDemo,
  activeDemos,
  demosOf,
  writeProjectSheet,
  writeSheetPart,
  demoStepsOf,
  projectSheet,
  enqueueDemo,
  jumpQueue,
  enqueueReply,
  requeueInterrupted,
} from './demo.js'
import { nextDemo } from '../shared/demo.js'

// The method is read from the plugin, which only Electron can locate.
vi.mock('./plugin.js', () => ({ method: () => [] }))

// A fresh test database for this file: `open` migrates it on first call.
beforeAll(() => {
  process.env['ATELIER_BASE'] = join(mkdtempSync(join(tmpdir(), 'base-demo-')), 'atelier.db')
})

describe('the project sheet', () => {
  it('is written and read back, every part as text', () => {
    expect(projectSheet('/p')).toBeNull()
    const f = writeProjectSheet('/p', {
      launch: ' pnpm dev, sur http://localhost:5173 ',
      view: "l'app sur le simulateur iOS, le back-office dans le navigateur",
      sign_in: '',
      verify: 'pnpm test',
      guardrails: 'la prod',
      release_process: ' tag app-v<version>, Codemagic ',
    })
    expect(f).toMatchObject({
      launch: 'pnpm dev, sur http://localhost:5173',
      view: "l'app sur le simulateur iOS, le back-office dans le navigateur",
      tried_at: null,
    })
    expect(f.guardrails).toBe('la prod')
    expect(f.release_process).toBe('tag app-v<version>, Codemagic')
    expect(f).not.toHaveProperty('url')
  })
})

describe('a part accepted at the set-up (ticket 17)', () => {
  it('enters the sheet, made if there is none, with its history under « setup »', () => {
    writeSheetPart('/imp', 'launch', ' flutter run ', 'Lu dans le README.')
    expect(projectSheet('/imp')).toMatchObject({ launch: 'flutter run', view: '' })
    writeSheetPart('/imp', 'launch', 'flutter run --flavor dev', 'Corrigé par toi.')
    writeSheetPart('/imp', 'launch', 'flutter run --flavor dev', 'rien de neuf')
    expect(sheetHistory('/imp').map((e) => [e.field, e.value_before, e.value_after, e.source, e.reason])).toEqual([
      ['launch', 'flutter run', 'flutter run --flavor dev', 'setup', 'Corrigé par toi.'],
      ['launch', '', 'flutter run', 'setup', 'Lu dans le README.'],
    ])
  })
})

describe('the sheet history', () => {
  it('keeps every part changed by hand, and can revert a change', () => {
    const f = writeProjectSheet('/h', { view: 'Terminal', launch: 'a', sign_in: '', verify: '', guardrails: '', release_process: '' })
    writeProjectSheet('/h', { ...f, launch: 'b', view: 'le terminal, rien à voir', release_process: 'tag' })
    const h = sheetHistory('/h')
    expect(h.map((e) => [e.field, e.value_before, e.value_after, e.source])).toEqual([
      ['release_process', '', 'tag', 'main'],
      ['view', 'Terminal', 'le terminal, rien à voir', 'main'],
      ['launch', 'a', 'b', 'main'],
      ['view', '', 'Terminal', 'main'],
      ['launch', '', 'a', 'main'],
    ])
    revertChange(h.find((e) => e.field === 'launch' && e.value_after === 'b')!.id)
    expect(projectSheet('/h')?.launch).toBe('a')
    expect(sheetHistory('/h')[0]).toMatchObject({ field: 'launch', value_before: 'b', value_after: 'a', source: 'main' })
    revertChange(h.find((e) => e.field === 'view' && e.value_after === 'le terminal, rien à voir')!.id)
    expect(projectSheet('/h')?.view).toBe('Terminal')
  })

  it('does not revert a row of the old « Adresse »: it is in « Lancer » now', () => {
    writeProjectSheet('/u', { view: '', launch: 'pnpm dev', sign_in: '', verify: '', guardrails: '', release_process: '' })
    const d = open(dbPath())
    d.prepare(
      "insert into sheet_history (project, field, value_before, value_after, source, ticket, reason, at) values ('/u', 'url', 'http://a', 'http://b', 'main', '', '', '')",
    ).run()
    revertChange((d.prepare("select id from sheet_history where field = 'url'").get() as { id: number }).id)
    expect(sheetHistory('/u')[0].field).toBe('url')
  })
})

describe('the demo role', () => {
  it('carries the atelier rule: do not break those who already have the product', () => {
    expect(demoRole(null)).toMatch(/ceux qui l'utilisent déjà/)
  })
  it('carries its parts of the sheet: Lancer, Voir, Entrer, Vérifier, the guardrails', () => {
    const c = demoRole({
      launch: 'flutter run',
      view: 'Simulateur iOS',
      sign_in: 'compte test',
      verify: 'flutter test',
      guardrails: 'Aucun paiement réel.',
      release_process: 'Tag',
    })
    for (const x of ['Lancer :\nflutter run', 'Voir :\nSimulateur iOS', 'Entrer :\ncompte test', 'Vérifier :\nflutter test', 'Aucun paiement réel.'])
      expect(c).toContain(x)
    expect(c).not.toContain('Livraison :')
  })
})

describe('the demo queue, in the database', () => {
  it('survives a restart: the interrupted demo goes back to the front, from scratch', () => {
    const a = enqueueDemo('ta', 1)
    enqueueDemo('tb', 1)
    startDemo(a, 's-a')
    open(dbPath())
      .prepare("insert into demo_step (demo, n, action, expected, status) values (?, 1, 'x', 'y', 'ok')")
      .run(a)
    expect(nextDemo(activeDemos())).toBeNull()

    // The atelier restarts.
    expect(requeueInterrupted()).toBe(1)
    const l = activeDemos()
    expect(l.find((d) => d.id === a)).toMatchObject({ state: 'queued', session: '', started_at: null })
    expect(demoStepsOf(a)).toEqual([])
    expect(nextDemo(l)?.ticket).toBe('ta')
  })

  it('"Lancer la démo maintenant" jumps ahead, without cutting off the running one', () => {
    for (const d of activeDemos()) closeDemo(d.id, 'cancelled')
    const x = enqueueDemo('tx', 1)
    enqueueDemo('ty', 1)
    startDemo(x)
    expect(jumpQueue('tx')).toBe(false)
    enqueueDemo('tz', 1)
    expect(jumpQueue('tz')).toBe(true)
    closeDemo(x, 'passed')
    expect(nextDemo(activeDemos())?.ticket).toBe('tz')
  })

  it('an answer to a blocked demo queues the next attempt first, carrying the answer', () => {
    for (const d of activeDemos()) closeDemo(d.id, 'cancelled')
    enqueueDemo('tq', 1)
    const b = enqueueDemo('tr', 1)
    startDemo(b)
    closeDemo(b, 'blocked')
    expect(enqueueReply('tr', 'utilise la base de staging')).toBe(true)
    expect(demosOf('tr').at(-1)).toMatchObject({ attempt: 2, state: 'queued', reply: 'utilise la base de staging', origin: 'reply' })
    expect(nextDemo(activeDemos())?.ticket).toBe('tr')
    // Not twice: the answered attempt is already waiting.
    expect(enqueueReply('tr', 'encore')).toBe(false)
  })

  it('a ticket with no queued demo gets one, at the next attempt', () => {
    const d = enqueueDemo('tw', 1)
    closeDemo(d, 'blocked', 'fiche incomplète')
    expect(jumpQueue('tw')).toBe(true)
    expect(demosOf('tw').map((x) => [x.attempt, x.state])).toEqual([
      [1, 'blocked'],
      [2, 'queued'],
    ])
  })
})
