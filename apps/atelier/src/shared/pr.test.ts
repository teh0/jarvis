import { describe, expect, it } from 'vitest'
import {
  checksOf,
  checkToSee,
  ciOf,
  mainPr,
  prRepoFromUrl,
  prsCi,
  prsState,
  type PrCi,
  type PrState,
  type TicketPr,
} from './pr'

describe('ciOf', () => {
  const run = (status: string, conclusion: string | null) => ({ __typename: 'CheckRun', status, conclusion })
  it('says red as soon as a check fails, running while one runs, green when all passed', () => {
    expect(ciOf([run('COMPLETED', 'SUCCESS'), run('COMPLETED', 'FAILURE')])).toBe('red')
    expect(ciOf([run('COMPLETED', 'SUCCESS'), run('IN_PROGRESS', null)])).toBe('running')
    expect(ciOf([run('COMPLETED', 'SUCCESS'), run('COMPLETED', 'SKIPPED'), run('COMPLETED', 'NEUTRAL')])).toBe('green')
    expect(ciOf([{ __typename: 'StatusContext', state: 'PENDING' }])).toBe('running')
    expect(ciOf([{ __typename: 'StatusContext', state: 'ERROR' }])).toBe('red')
    expect(ciOf([])).toBe('')
    expect(ciOf(undefined)).toBe('')
  })
})

describe("a ticket's PRs together", () => {
  const pr = (state: PrState | '', ci: PrCi = '', repo = 'o/app'): TicketPr => ({ repo, number: 1, url: `https://github.com/${repo}/pull/1`, state, ci, checks: [], own: repo === 'o/app' })
  it('open while one is still to merge, merged once every one not closed is', () => {
    expect(prsState([])).toBe('')
    expect(prsState([pr('MERGED'), pr('OPEN', '', 'o/infra')])).toBe('OPEN')
    expect(prsState([pr('MERGED'), pr('', '', 'o/infra')])).toBe('OPEN')
    expect(prsState([pr('MERGED'), pr('CLOSED', '', 'o/infra')])).toBe('MERGED')
    expect(prsState([pr('CLOSED'), pr('CLOSED', '', 'o/infra')])).toBe('CLOSED')
    // The infra merged first, the project's own PR not opened yet: its code isn't in main.
    expect(prsState([pr('MERGED', '', 'o/infra')])).toBe('OPEN')
    expect(prsState([pr('CLOSED'), pr('MERGED', '', 'o/infra')])).toBe('OPEN')
  })
  it('their CI: a red one wins, of those still to merge', () => {
    expect(prsCi([pr('OPEN', 'green'), pr('OPEN', 'red', 'o/infra')])).toBe('red')
    expect(prsCi([pr('MERGED', 'red'), pr('OPEN', 'running', 'o/infra')])).toBe('running')
    expect(prsCi([pr('MERGED', 'red')])).toBe('')
  })
  it("the one a line shows is the project's own, and a repo is read from a link", () => {
    expect(mainPr([pr('OPEN', '', 'o/infra'), pr('OPEN')])?.repo).toBe('o/app')
    expect(mainPr([pr('OPEN', '', 'o/infra')])?.repo).toBe('o/infra')
    expect(prRepoFromUrl('https://github.com/Les-Ignobles/appwin-infra/pull/44')).toBe('Les-Ignobles/appwin-infra')
  })
})

describe('the checks of a PR', () => {
  const rollup = [
    { __typename: 'CheckRun', name: 'lint', status: 'COMPLETED', conclusion: 'SUCCESS', detailsUrl: 'https://github.com/o/app/actions/runs/1' },
    { __typename: 'CheckRun', name: 'test', status: 'COMPLETED', conclusion: 'FAILURE', detailsUrl: 'https://github.com/o/app/actions/runs/2' },
    { __typename: 'StatusContext', context: 'deploy/preview', state: 'PENDING', targetUrl: 'https://vercel.com/o/app/3' },
  ]

  it('keeps each check as GitHub reports it: its name, its outcome, its run', () => {
    expect(checksOf(rollup)).toEqual([
      { name: 'lint', state: 'green', url: 'https://github.com/o/app/actions/runs/1' },
      { name: 'test', state: 'red', url: 'https://github.com/o/app/actions/runs/2' },
      { name: 'deploy/preview', state: 'running', url: 'https://vercel.com/o/app/3' },
    ])
  })

  it('points at the failing one first, then one running, and never at one without a page', () => {
    expect(checkToSee(checksOf(rollup))?.name).toBe('test')
    expect(checkToSee(checksOf([rollup[0], rollup[2]]))?.name).toBe('deploy/preview')
    expect(checkToSee([{ name: 'x', state: 'red', url: '' }])).toBeNull()
  })
})
