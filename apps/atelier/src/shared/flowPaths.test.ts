import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { parseFlow, type Step } from './flow'
import { checkStep, stepPaths } from './flowPaths.mjs'

const root = join(__dirname, '..', '..', '..', '..', 'skills')
const load = (skill: string): string | null => (existsSync(join(root, skill, 'flow.yaml')) ? readFileSync(join(root, skill, 'flow.yaml'), 'utf8') : null)
const paths = (s: Step, prefix = ''): string[] => s.steps.flatMap((c) => [`${prefix}${c.id}`, ...paths(c, `${prefix}${c.id}/`)])

describe('stepPaths', () => {
  it('lists the same steps as parseFlow, for the workflows a setup follows', () => {
    for (const flow of ['create-project', 'import-project']) expect(stepPaths(load(flow)!, load)).toEqual(paths(parseFlow(load(flow)!, load)))
  })
  it('goes into a plugged workflow', () => {
    expect(stepPaths(load('create-project')!, load)).toContain('understand/brief/domains')
  })
})

describe('checkStep', () => {
  const check = (step: string, from = '') => checkStep('create-project', step, load, from)
  it('starts at the first step, and goes on one step at a time', () => {
    expect(check('understand/brief/sources')).toBe('')
    expect(check('understand/brief/draft')).toContain('starts at')
    expect(check('understand/brief/mockup', 'understand/brief/sources')).toBe('')
    expect(check('understand/brief/domains', 'understand/brief/sources')).toContain('understand/brief/mockup')
  })
  it('refuses a step that holds steps, naming its first', () => {
    expect(check('understand/brief', 'understand/brief/sources')).toContain('understand/brief/sources')
  })
  it("leaves a composed step only from its last step", () => {
    expect(check('understand/stack/parts', 'understand/brief/domains')).toContain('understand/brief/gaps')
    expect(check('understand/stack/parts', 'understand/brief/write')).toBe('')
  })
  it("leaves a gate forward only once the person was asked, and back at any time", () => {
    expect(checkStep('create-project', 'build/scaffold', load, 'recap', false)).toContain('ask')
    expect(checkStep('create-project', 'build/scaffold', load, 'recap', true)).toBe('')
    expect(checkStep('create-project', 'understand/brief/sources', load, 'recap', false)).toBe('')
  })
  it('goes back anywhere, and forward where a choice leads', () => {
    expect(check('understand/brief/sources', 'recap')).toBe('')
    expect(check('build/scaffold', 'recap')).toBe('')
    expect(checkStep('import-project', 'understand/brief/sources', load, 'understand/understood')).toBe('')
  })
})
