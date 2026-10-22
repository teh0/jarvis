import { describe, expect, it } from 'vitest'
import { DEFAULT_SESSION_AGENTS, sessionAgentsOf } from './models.js'

describe('session agents', () => {
  it('each session its own model, Opus by default', () => {
    expect(sessionAgentsOf('')).toEqual(DEFAULT_SESSION_AGENTS)
    expect(sessionAgentsOf('{"setup":{"model":"fable","effort":"max"}}').setup).toEqual({ model: 'fable', effort: 'max' })
  })
  it('drops an unknown effort, and a kind that is no longer launched', () => {
    const a = sessionAgentsOf('{"discussion":{"model":"claude-opus-4-8","effort":"turbo"},"ticket":{"model":"sonnet"}}')
    expect(a.discussion).toEqual({ model: 'claude-opus-4-8', effort: '' })
    expect(Object.keys(a)).toEqual(['discussion', 'setup'])
  })
})
