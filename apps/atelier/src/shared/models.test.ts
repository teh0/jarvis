import { describe, expect, it } from 'vitest'
import { DEFAULT_SESSION_AGENTS, MODEL_TIERS, modelLabel, modelTier, sessionAgentsOf, thinkingOf } from './models.js'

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

describe('a model\'s tier, for the frame round its face', () => {
  it('reads the family from an exact id or an alias', () => {
    expect(modelTier('claude-haiku-4-5-20251001')).toBe('haiku')
    expect(modelTier('claude-sonnet-5-5')).toBe('sonnet')
    expect(modelTier('claude-opus-5-5')).toBe('opus')
    expect(modelTier('claude-fable-5-1')).toBe('fable')
    expect(modelTier('opus')).toBe('opus')
    expect(modelTier('sonnet[1m]')).toBe('sonnet')
    expect(modelTier('claude-3-5-sonnet-20241022')).toBe('sonnet')
  })
  it('knows no tier for an unknown model, a synthetic message or nothing', () => {
    expect(modelTier('')).toBeNull()
    expect(modelTier('<synthetic>')).toBeNull()
    expect(modelTier('gpt-5')).toBeNull()
    expect(modelTier(undefined)).toBeNull()
  })
  it('ranks Haiku under Sonnet under Opus under Fable', () => {
    expect(MODEL_TIERS).toEqual(['haiku', 'sonnet', 'opus', 'fable'])
  })
})

describe('a model in words, for the tooltip on its frame', () => {
  it('names the family and its version', () => {
    expect(modelLabel('claude-opus-5-5')).toBe('Opus 5.5')
    expect(modelLabel('claude-fable-5-1')).toBe('Fable 5.1')
    expect(modelLabel('claude-haiku-4-5-20251001')).toBe('Haiku 4.5')
    expect(modelLabel('claude-3-5-sonnet-20241022')).toBe('Sonnet 3.5')
    expect(modelLabel('claude-opus-4')).toBe('Opus 4')
  })
  it('names the family alone for an alias, nothing for an unknown model', () => {
    expect(modelLabel('opus')).toBe('Opus')
    expect(modelLabel('sonnet[1m]')).toBe('Sonnet')
    expect(modelLabel('gpt-5')).toBe('')
  })
})

describe('the thinking a session asks for (Theo, 2026-12-04: the thought must show)', () => {
  it('asks Opus, Sonnet and the default model for a summarized thought, and leaves Haiku as it is', () => {
    for (const m of ['opus', 'sonnet', 'claude-opus-5-5', 'claude-sonnet-5-5[1m]', 'fable', ''])
      expect(thinkingOf(m)).toEqual({ type: 'adaptive', display: 'summarized' })
    expect(thinkingOf('haiku')).toBeNull()
    expect(thinkingOf('claude-haiku-4-5-20251001')).toBeNull()
  })
})
