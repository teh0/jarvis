import { describe, expect, it } from 'vitest'
import { advance, phaseOf, repoNameOf, repoNameProblem, rowsOf } from './applySteps'

describe('applying a setup, step by step', () => {
  it('starts with every step to do', () => {
    expect(rowsOf('publish').map((r) => [r.id, r.state])).toEqual([
      ['merge', 'todo'],
      ['repo', 'todo'],
      ['push', 'todo'],
    ])
    expect(phaseOf(rowsOf('pr'))).toBe('idle')
  })

  it('lights the step at work, the ones before it done', () => {
    let rows = advance(rowsOf('publish'), { step: 'merge', state: 'running' })
    expect(phaseOf(rows)).toBe('running')
    rows = advance(rows, { step: 'merge', state: 'done' })
    rows = advance(rows, { step: 'repo', state: 'running' })
    expect(rows.map((r) => r.state)).toEqual(['done', 'running', 'todo'])
  })

  it('passes a step the main process skipped', () => {
    const rows = advance(rowsOf('publish'), { step: 'push', state: 'running' })
    expect(rows.map((r) => r.state)).toEqual(['done', 'done', 'running'])
  })

  it('stops on the step that failed, with its reason', () => {
    const rows = advance(advance(rowsOf('pr'), { step: 'push', state: 'running' }), { step: 'push', state: 'failed', reason: 'rejected' })
    expect(rows[1]).toEqual({ id: 'push', state: 'failed', reason: 'rejected' })
    expect(rows[2].state).toBe('todo')
    expect(phaseOf(rows)).toBe('failed')
  })

  it('is done once every step is', () => {
    expect(phaseOf(advance(rowsOf('local'), { step: 'merge', state: 'done' }))).toBe('done')
    expect(phaseOf(advance(rowsOf('pr'), { step: 'pr', state: 'done' }))).toBe('done')
  })

  it('ignores a step of another way', () => {
    const rows = rowsOf('local')
    expect(advance(rows, { step: 'pr', state: 'done' })).toBe(rows)
  })
})

describe('a repository name', () => {
  it('takes what GitHub takes', () => {
    expect(repoNameProblem('lol-overlay')).toBe('')
    expect(repoNameProblem('my_app.v2')).toBe('')
  })

  it('says what GitHub would refuse', () => {
    expect(repoNameProblem('')).toBe('empty')
    expect(repoNameProblem('mon app')).toBe('chars')
    expect(repoNameProblem('café')).toBe('chars')
    expect(repoNameProblem('..')).toBe('dots')
    expect(repoNameProblem('app.git')).toBe('dots')
    expect(repoNameProblem('a'.repeat(101))).toBe('long')
  })

  it('is made from a folder the way GitHub would', () => {
    expect(repoNameOf('lol-overlay')).toBe('lol-overlay')
    expect(repoNameOf('Mon Projet !')).toBe('Mon-Projet')
    expect(repoNameOf('app.git')).toBe('app')
  })
})
