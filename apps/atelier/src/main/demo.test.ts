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

// The method is read from the plugin, which only Electron can locate.
vi.mock('./plugin.js', () => ({ method: () => [] }))

// A fresh test database for this file: `open` migrates it on first call.
beforeAll(() => {
  process.env['ATELIER_BASE'] = join(mkdtempSync(join(tmpdir(), 'base-demo-')), 'atelier.db')
})

describe('the project sheet', () => {
  it('is written and read back; an unknown view value is dropped', () => {
    expect(projectSheet('/p')).toBeNull()
    const f = writeProjectSheet('/p', {
      view: ['ios-simulator', 'browser'],
      launch: ' pnpm dev ',
      url: 'http://localhost:5173',
      sign_in: '',
      verify: 'pnpm test',
      guardrails: 'la prod',
      release_process: ' tag app-v<version>, Codemagic ',
    })
    expect(f).toMatchObject({ view: ['ios-simulator', 'browser'], launch: 'pnpm dev', url: 'http://localhost:5173', tried_at: null })
    expect(f.guardrails).toBe('la prod')
    expect(f.release_process).toBe('tag app-v<version>, Codemagic')
    expect(writeProjectSheet('/p', { ...f, view: ['fusée', 'browser'] as never }).view).toEqual(['browser'])
  })
})

describe('the sheet history', () => {
  it('keeps every field changed by hand, and can revert a change', () => {
    const f = writeProjectSheet('/h', { view: ['terminal'], launch: 'a', url: '', sign_in: '', verify: '', guardrails: '', release_process: '' })
    writeProjectSheet('/h', { ...f, launch: 'b', release_process: 'tag' })
    const h = sheetHistory('/h')
    expect(h.map((e) => [e.field, e.value_before, e.value_after, e.source])).toEqual([
      ['release_process', '', 'tag', 'main'],
      ['launch', 'a', 'b', 'main'],
      ['launch', '', 'a', 'main'],
      ['view', '[]', '["terminal"]', 'main'],
    ])
    revertChange(h.find((e) => e.field === 'launch' && e.value_after === 'b')!.id)
    expect(projectSheet('/h')?.launch).toBe('a')
    expect(sheetHistory('/h')[0]).toMatchObject({ field: 'launch', value_before: 'b', value_after: 'a', source: 'main' })
  })
})

describe('the demo role', () => {
  it('carries the atelier rule: do not break those who already have the product', () => {
    expect(demoRole()).toMatch(/ceux qui l'utilisent déjà/)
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
