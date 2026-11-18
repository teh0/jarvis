import { describe, expect, it } from 'vitest'
import type { GithubListed } from '../../../../shared/githubRepos'
import { githubState, gridStep, localState, matches, trailOf } from './sourceModel'

const gh = (o: Partial<GithubListed>): GithubListed => ({
  slug: 'o/n', owner: 'o', name: 'n', description: '', language: '', pushedAt: '', private: false, fork: false, archived: false, local: null, inJarvis: null, ...o,
})

describe('a card’s state', () => {
  it('says a Mac repo chosen, already in Jarvis, or free', () => {
    const r = { path: '/a', name: 'a', touchedAt: 0, inJarvis: null }
    expect(localState(r, [])).toBe('free')
    expect(localState(r, ['/a'])).toBe('chosen')
    expect(localState({ ...r, inJarvis: 'Basta' }, [])).toBe('inJarvis')
  })

  it('says a GitHub repo cloned here already, in Jarvis through its clone, chosen, or free', () => {
    expect(githubState(gh({}), [])).toBe('free')
    expect(githubState(gh({ local: '/x' }), [])).toBe('onMac')
    expect(githubState(gh({ local: '/x', inJarvis: 'Basta' }), [])).toBe('inJarvis')
    expect(githubState(gh({ local: '/x' }), ['/x'])).toBe('chosen')
  })
})

describe('the search', () => {
  it('finds every word, whatever the case and the accents', () => {
    expect(matches('', ['anything'])).toBe(true)
    expect(matches('ignobles SITE', ['Les-Ignobles/site', 'Le site du studio'])).toBe(true)
    expect(matches('ecole', ['École'])).toBe(true)
    expect(matches('jarvis web', ['teh0/jarvis'])).toBe(false)
  })
})

describe('the arrows in a grid', () => {
  const none = Array(7).fill(false)
  it('go round left and right, by a row up and down, and up from the first row to the field', () => {
    expect(gridStep(0, 'ArrowRight', none, 3)).toBe(1)
    expect(gridStep(6, 'ArrowRight', none, 3)).toBe(0)
    expect(gridStep(0, 'ArrowLeft', none, 3)).toBe(6)
    expect(gridStep(1, 'ArrowDown', none, 3)).toBe(4)
    expect(gridStep(5, 'ArrowDown', none, 3)).toBe(6)
    expect(gridStep(4, 'ArrowUp', none, 3)).toBe(1)
    expect(gridStep(2, 'ArrowUp', none, 3)).toBe(-1)
    expect(gridStep(0, 'Enter', none, 3)).toBeNull()
    expect(gridStep(0, 'ArrowRight', [], 3)).toBeNull()
  })

  it('pass over the cards that can’t be taken, keeping the rows as laid out', () => {
    const off = [false, true, false, false, true, false, false]
    expect(gridStep(0, 'ArrowRight', off, 3)).toBe(2)
    expect(gridStep(2, 'ArrowLeft', off, 3)).toBe(0)
    expect(gridStep(3, 'ArrowDown', off, 3)).toBe(6)
    expect(gridStep(1 + 3, 'ArrowUp', off, 3)).toBe(0)
    expect(gridStep(0, 'ArrowDown', off, 3)).toBe(3)
    expect(gridStep(2, 'ArrowDown', off, 3)).toBe(5)
  })
})

describe('a path’s trail', () => {
  it('draws each path’s pages and what comes after them', () => {
    expect(trailOf('import')).toEqual(['source', 'others', 'reading'])
    expect(trailOf('import', { cloning: true })).toEqual(['source', 'clone', 'others', 'reading'])
    expect(trailOf('import', { prepared: true })).toEqual(['source', 'others', 'prepared'])
    expect(trailOf('create')).toEqual(['name', 'setup'])
    expect(trailOf('copycat')).toEqual(['apps', 'name', 'discussion'])
  })
})
