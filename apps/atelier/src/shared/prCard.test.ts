import { describe, expect, it } from 'vitest'
import { checksCount, commitStatOf, diffCells, pageKey, prCardOf, prLookOf } from './prCard'

describe('prLookOf', () => {
  it('maps GitHub states to the colours GitHub uses', () => {
    expect(prLookOf('OPEN', false)).toBe('open')
    expect(prLookOf('OPEN', true)).toBe('draft')
    expect(prLookOf('MERGED', false)).toBe('merged')
    // A merged or closed PR is no draft any more, whatever its flag still says.
    expect(prLookOf('MERGED', true)).toBe('merged')
    expect(prLookOf('CLOSED', true)).toBe('closed')
    expect(prLookOf('LOCKED', false)).toBeNull()
    expect(prLookOf(undefined, false)).toBeNull()
  })
})

describe('checksCount', () => {
  it('counts the failed and the running checks, the rest passed', () => {
    expect(
      checksCount([
        { __typename: 'CheckRun', status: 'COMPLETED', conclusion: 'SUCCESS' },
        { __typename: 'CheckRun', status: 'COMPLETED', conclusion: 'SKIPPED' },
        { __typename: 'CheckRun', status: 'COMPLETED', conclusion: 'FAILURE' },
        { __typename: 'CheckRun', status: 'IN_PROGRESS', conclusion: null },
        { __typename: 'StatusContext', state: 'PENDING' },
      ]),
    ).toEqual({ total: 5, failed: 1, running: 2 })
    expect(checksCount(undefined)).toEqual({ total: 0, failed: 0, running: 0 })
  })
})

describe('prCardOf', () => {
  it('reads what gh pr view --json gives', () => {
    const json = JSON.parse(
      '{"additions":412,"author":{"login":"theo"},"baseRefName":"main","changedFiles":23,"deletions":187,"headRefName":"refacto/domain","isDraft":false,"state":"OPEN","statusCheckRollup":[{"__typename":"CheckRun","status":"COMPLETED","conclusion":"SUCCESS"}],"title":"Refacto : les règles métier"}',
    )
    expect(prCardOf(json)).toEqual({
      look: 'open',
      title: 'Refacto : les règles métier',
      additions: 412,
      deletions: 187,
      files: 23,
      head: 'refacto/domain',
      base: 'main',
      author: 'theo',
      checks: { total: 1, failed: 0, running: 0 },
    })
  })
  it('holds no field it was not given, and refuses what is not a PR', () => {
    expect(prCardOf({ state: 'MERGED' })).toMatchObject({ look: 'merged', title: '', additions: 0, files: 0, author: '', checks: { total: 0 } })
    expect(prCardOf(null)).toBeNull()
    expect(prCardOf('MERGED')).toBeNull()
    expect(prCardOf({ message: 'Could not resolve to a PullRequest' })).toBeNull()
  })
})

describe('commitStatOf', () => {
  it("reads git's own line", () => {
    expect(commitStatOf('3 files changed, 42 insertions(+), 7 deletions(-)')).toEqual({ files: 3, plus: 42, minus: 7 })
    expect(commitStatOf(' 1 file changed, 1 insertion(+)')).toEqual({ files: 1, plus: 1, minus: 0 })
    expect(commitStatOf('1 file changed, 9 deletions(-)')).toEqual({ files: 1, plus: 0, minus: 9 })
    expect(commitStatOf('')).toBeNull()
  })
})

describe('diffCells', () => {
  it('shares the cells by the lines added and taken away', () => {
    expect(diffCells(412, 187)).toEqual({ plus: 7, minus: 3, rest: 0 })
    expect(diffCells(100, 0)).toEqual({ plus: 10, minus: 0, rest: 0 })
    expect(diffCells(0, 40)).toEqual({ plus: 0, minus: 10, rest: 0 })
  })
  it('fills only as many cells as a small change has lines', () => {
    expect(diffCells(2, 1)).toEqual({ plus: 2, minus: 1, rest: 7 })
    expect(diffCells(0, 0)).toEqual({ plus: 0, minus: 0, rest: 10 })
  })
  it('keeps a cell for a side that changed, however small', () => {
    expect(diffCells(1000, 1)).toEqual({ plus: 9, minus: 1, rest: 0 })
    expect(diffCells(1, 1000)).toEqual({ plus: 1, minus: 9, rest: 0 })
  })
  it('always sums to its cells', () => {
    for (const [p, m] of [[3, 5], [17, 4], [1, 1], [999, 998]]) {
      const d = diffCells(p, m, 5)
      expect(d.plus + d.minus + d.rest).toBe(5)
    }
  })
})

describe('pageKey', () => {
  it('names a page by its address, whatever its anchor or last slash', () => {
    expect(pageKey('https://vite.dev/guide/#start')).toBe('https://vite.dev/guide')
    expect(pageKey(' http://localhost:5173/ ')).toBe('http://localhost:5173')
  })
})
