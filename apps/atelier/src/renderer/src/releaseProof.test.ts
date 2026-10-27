import { describe, expect, it } from 'vitest'
import { proofTests } from './releaseProof'

describe('proofTests', () => {
  it('reads node test runner counts', () => {
    expect(proofTests("Oui de la personne : « C'est bon » ; npm test sur main : # tests 8, # pass 8, # fail 0")).toBe(8)
  })
  it('says nothing when a test failed', () => {
    expect(proofTests('# tests 8, # pass 7, # fail 1')).toBeNull()
    expect(proofTests('Tests  3 failed | 40 passed (43)')).toBeNull()
  })
  it('reads vitest and jest summaries', () => {
    expect(proofTests('Tests  441 passed (441)')).toBe(441)
    expect(proofTests('Tests: 12 passed, 12 total')).toBe(12)
  })
  it('says nothing on a proof without tests', () => {
    expect(proofTests('deployed to production, exit 0')).toBeNull()
  })
})
