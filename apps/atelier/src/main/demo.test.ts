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
  demoStepsOf,
  projectSheet,
  enqueueDemo,
  jumpQueue,
  requeueInterrupted,
} from './demo.js'
import { nextDemo } from '../shared/demo.js'

// La méthode se lit dans le plugin, que seul Electron sait trouver.
vi.mock('./plugin.js', () => ({ method: () => [] }))

// Une base de test, neuve pour ce fichier : `open` la migre au premier appel.
beforeAll(() => {
  process.env['ATELIER_BASE'] = join(mkdtempSync(join(tmpdir(), 'base-demo-')), 'atelier.db')
})

describe('la fiche projet', () => {
  it('s’écrit et se relit ; une valeur de « voir » inconnue est vidée', () => {
    expect(projectSheet('/p')).toBeNull()
    const f = writeProjectSheet('/p', {
      view: 'browser',
      launch: ' pnpm dev ',
      url: 'http://localhost:5173',
      sign_in: '',
      verify: 'pnpm test',
      guardrails: 'la prod',
      release_process: ' tag app-v<version>, Codemagic ',
    })
    expect(f).toMatchObject({ view: 'browser', launch: 'pnpm dev', url: 'http://localhost:5173', tried_at: null })
    expect(f.guardrails).toBe('la prod')
    expect(f.release_process).toBe('tag app-v<version>, Codemagic')
    expect(writeProjectSheet('/p', { ...f, view: 'fusée' as never }).view).toBe('')
  })
})

describe('l’historique de la fiche', () => {
  it('garde chaque champ changé à la main, et sait revenir avant un changement', () => {
    const f = writeProjectSheet('/h', { view: 'terminal', launch: 'a', url: '', sign_in: '', verify: '', guardrails: '', release_process: '' })
    writeProjectSheet('/h', { ...f, launch: 'b', release_process: 'tag' })
    const h = sheetHistory('/h')
    expect(h.map((e) => [e.field, e.value_before, e.value_after, e.source])).toEqual([
      ['release_process', '', 'tag', 'main'],
      ['launch', 'a', 'b', 'main'],
      ['launch', '', 'a', 'main'],
      ['view', '', 'terminal', 'main'],
    ])
    revertChange(h.find((e) => e.field === 'launch' && e.value_after === 'b')!.id)
    expect(projectSheet('/h')?.launch).toBe('a')
    expect(sheetHistory('/h')[0]).toMatchObject({ field: 'launch', value_before: 'b', value_after: 'a', source: 'main' })
  })
})

describe('la consigne de la démo', () => {
  it('porte la règle de l’atelier : ne pas casser ceux qui ont déjà le produit', () => {
    expect(demoRole()).toMatch(/ceux qui l'utilisent déjà/)
  })
})

describe('la file des démos, en base', () => {
  it('survit à un redémarrage : la démo interrompue repart en tête, à zéro', () => {
    const a = enqueueDemo('ta', 1)
    enqueueDemo('tb', 1)
    startDemo(a, 's-a')
    open(dbPath())
      .prepare("insert into demo_step (demo, n, action, expected, status) values (?, 1, 'x', 'y', 'ok')")
      .run(a)
    expect(nextDemo(activeDemos())).toBeNull()

    // L'atelier redémarre.
    expect(requeueInterrupted()).toBe(1)
    const l = activeDemos()
    expect(l.find((d) => d.id === a)).toMatchObject({ state: 'queued', session: '', started_at: null })
    expect(demoStepsOf(a)).toEqual([])
    expect(nextDemo(l)?.ticket).toBe('ta')
  })

  it('« Lancer la démo maintenant » passe devant, sans couper celle qui tourne', () => {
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

  it('un ticket sans démo en file en reçoit une, à la tentative suivante', () => {
    const d = enqueueDemo('tw', 1)
    closeDemo(d, 'blocked', 'fiche incomplète')
    expect(jumpQueue('tw')).toBe(true)
    expect(demosOf('tw').map((x) => [x.attempt, x.state])).toEqual([
      [1, 'blocked'],
      [2, 'queued'],
    ])
  })
})
