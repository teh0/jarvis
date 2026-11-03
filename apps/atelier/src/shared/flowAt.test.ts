import { describe, expect, it } from 'vitest'
import { parseFlow } from './flow'
import { stateAt, titlesUnder } from './flowAt'

const flow = parseFlow(`f:
  steps:
    understand:
      title: Comprendre
      steps:
        brief: { title: Brief, steps: { draft: { title: Brouillon }, domains: { title: Les domaines } } }
        stack: { title: Stack }
    recap: { title: Récap }
    build: { title: Construire }
`)

describe('where a setup stands', () => {
  it('lights the steps holding the one declared, the ones before done, the rest to come', () => {
    expect(stateAt(flow, 'understand', 'understand/brief/domains')).toBe('current')
    expect(stateAt(flow, 'understand/brief/draft', 'understand/brief/domains')).toBe('done')
    expect(stateAt(flow, 'recap', 'understand/brief/domains')).toBe('todo')
    expect(stateAt(flow, 'understand', 'recap')).toBe('done')
  })
  it('makes what follows to come again on a way back', () => {
    expect(stateAt(flow, 'recap', 'understand/stack')).toBe('todo')
  })
  it('names the step at work under its phase', () => {
    expect(titlesUnder(flow, 'understand/brief/domains')).toEqual(['Brief', 'Les domaines'])
    expect(titlesUnder(flow, 'recap')).toEqual([])
  })
})
