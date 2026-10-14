import { describe, expect, it } from 'vitest'
import { DEFAULT_PHASE_MODELS, phaseModelsOf } from './models.js'

describe('phase models', () => {
  it('Fable plans by default', () => {
    expect(phaseModelsOf('')).toEqual(DEFAULT_PHASE_MODELS)
    expect(DEFAULT_PHASE_MODELS.plan).toBe('fable')
  })
  it('keeps what is set, and drops what is not a model', () => {
    expect(phaseModelsOf('{"review":"fable","demo":"gpt"}')).toEqual({ ...DEFAULT_PHASE_MODELS, review: 'fable' })
  })
})
