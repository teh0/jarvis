import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { parseFlow, type Step } from './flow'
import { checkDone, checkStep, stepPaths } from './flowPaths.mjs'

const root = join(__dirname, '..', '..', '..', '..', 'skills')
const load = (skill: string): string | null => (existsSync(join(root, skill, 'flow.yaml')) ? readFileSync(join(root, skill, 'flow.yaml'), 'utf8') : null)
const paths = (s: Step, prefix = ''): string[] => s.steps.flatMap((c) => [`${prefix}${c.id}`, ...paths(c, `${prefix}${c.id}/`)])

describe('stepPaths', () => {
  it('lists the same steps as parseFlow, for the workflows a setup follows', () => {
    for (const flow of ['foundation', 'add-project']) expect(stepPaths(load(flow)!, load)).toEqual(paths(parseFlow(load(flow)!, load)))
  })
  it('goes into a plugged workflow', () => {
    expect(stepPaths(load('foundation')!, load)).toContain('product/brick')
  })
})

describe('checkStep', () => {
  const check = (step: string, from = '') => checkStep('foundation', step, load, from)
  it('starts at the first step, and goes on one step at a time', () => {
    expect(check('repo/read')).toBe('')
    expect(check('product/sources')).toContain('starts at')
    expect(check('product/sources', 'repo/understood')).toBe('')
    expect(check('product/mockup', 'product/sources')).toBe('')
    expect(check('product/brick', 'product/sources')).toContain('product/mockup')
  })
  it('refuses a step that holds steps, naming its first', () => {
    expect(check('product', 'product/sources')).toContain('product/sources')
  })
  it("leaves a composed step only from its last step", () => {
    expect(check('tech/parts', 'product/brick')).toContain('product/validate')
    expect(check('tech/parts', 'product/write')).toBe('')
  })
  it("leaves a gate forward only once the person was asked, and back at any time", () => {
    expect(checkStep('foundation', 'product/write', load, 'product/validate', false)).toContain('ask')
    expect(checkStep('foundation', 'product/write', load, 'product/validate', true)).toBe('')
    expect(checkStep('foundation', 'product/product', load, 'product/validate', false)).toBe('')
  })
  it('goes back anywhere, and on to the end', () => {
    expect(check('product/sources', 'rules/release')).toBe('')
    expect(check('build', 'rules/release')).toBe('')
    expect(check('tidy', 'build')).toBe('')
  })
})

describe('checkDone', () => {
  it('ends a flow at its last step only', () => {
    expect(checkDone('foundation', 'tidy', load)).toBe('')
    expect(checkDone('foundation', 'build', load)).toContain('tidy')
  })
})
