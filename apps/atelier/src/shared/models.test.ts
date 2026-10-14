import { describe, expect, it } from 'vitest'
import { DEFAULT_PHASE_AGENTS, DEFAULT_SESSION_AGENTS, agentDefinitions, phaseAgentsOf, sessionAgentsOf } from './models.js'

describe('phase agents', () => {
  it('Fable plans by default', () => {
    expect(phaseAgentsOf('')).toEqual(DEFAULT_PHASE_AGENTS)
    expect(DEFAULT_PHASE_AGENTS.plan.model).toBe('fable')
  })
  it('keeps an exact model and an effort, drops an unknown effort, reads the older form', () => {
    const a = phaseAgentsOf('{"review":{"model":"claude-opus-4-8","effort":"xhigh"},"demo":{"effort":"turbo"},"plan":"claude-fable-5"}')
    expect(a.review).toEqual({ model: 'claude-opus-4-8', effort: 'xhigh' })
    expect(a.demo).toEqual(DEFAULT_PHASE_AGENTS.demo)
    expect(a.plan.model).toBe('claude-fable-5')
  })
  it('one subagent type per phase, with its model and its effort when set', () => {
    const d = agentDefinitions(phaseAgentsOf('{"review":{"model":"opus","effort":"high"}}'))
    expect(Object.keys(d)).toEqual(['jarvis-plan', 'jarvis-code', 'jarvis-review', 'jarvis-demo'])
    expect(d['jarvis-review']).toMatchObject({ model: 'opus', effort: 'high' })
    expect(d['jarvis-plan'].effort).toBeUndefined()
  })
  it('each session its own model, Opus by default', () => {
    expect(sessionAgentsOf('')).toEqual(DEFAULT_SESSION_AGENTS)
    expect(sessionAgentsOf('{"release":{"model":"fable","effort":"max"}}').release).toEqual({ model: 'fable', effort: 'max' })
  })
})
