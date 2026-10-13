import { describe, expect, it } from 'vitest'
import { finishPreparation, mustWait, newPreparation, runningStep, setStep, withInstalls } from './preparation.js'

describe('preparation: the steps between « Démarrer » and the session', () => {
  it('starts with the worktree and the env files, pending', () => {
    const p = newPreparation()
    expect(p.steps.map((s) => [s.kind, s.state])).toEqual([
      ['worktree', 'pending'],
      ['env', 'pending'],
    ])
    expect(p.finished).toBe(false)
    expect(mustWait(p)).toBe(true)
  })

  it('appends one install step per part, with its folder and command', () => {
    const p = withInstalls(newPreparation(), [
      { path: 'app', command: 'flutter pub get' },
      { path: 'api', command: 'npm ci' },
    ])
    expect(p.steps.slice(2)).toEqual([
      { kind: 'install', state: 'pending', part: 'app', command: 'flutter pub get' },
      { kind: 'install', state: 'pending', part: 'api', command: 'npm ci' },
    ])
  })

  it('moves one step without touching the others, and says which one runs', () => {
    let p = withInstalls(newPreparation(), [{ path: '.', command: 'npm ci' }])
    p = setStep(p, 0, 'done')
    p = setStep(p, 1, 'done')
    p = setStep(p, 2, 'running')
    expect(p.steps.map((s) => s.state)).toEqual(['done', 'done', 'running'])
    expect(runningStep(p)?.command).toBe('npm ci')
    expect(setStep(p, 9, 'failed')).toBe(p)
  })

  it('a failed install does not stop the next one, and the end is still reached', () => {
    let p = withInstalls(newPreparation(), [
      { path: 'a', command: 'x' },
      { path: 'b', command: 'y' },
    ])
    p = setStep(setStep(p, 0, 'done'), 1, 'done')
    p = setStep(p, 2, 'failed')
    p = setStep(p, 3, 'done')
    p = finishPreparation(p)
    expect(p.steps.map((s) => s.state)).toEqual(['done', 'done', 'failed', 'done'])
    expect(p.finished).toBe(true)
    expect(mustWait(p)).toBe(false)
    expect(runningStep(p)).toBeNull()
  })

  it('finishing after a failed worktree leaves nothing waiting', () => {
    const p = finishPreparation(setStep(newPreparation(), 0, 'failed'))
    expect(p.steps.map((s) => s.state)).toEqual(['failed', 'failed'])
  })

  it('no preparation, nothing to wait for', () => {
    expect(mustWait(null)).toBe(false)
    expect(mustWait(undefined)).toBe(false)
  })
})
