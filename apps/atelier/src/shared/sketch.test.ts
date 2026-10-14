import { describe, expect, it } from 'vitest'
import { sketchOf, sketchStarted } from './sketch'

describe('the project sketch', () => {
  it('reads as empty when missing or malformed', () => {
    expect(sketchOf('').parts).toEqual([])
    expect(sketchOf('{nope').product.name).toBe('')
    expect(sketchStarted(sketchOf(''))).toBe(false)
  })

  it('keeps what the session declared, and nothing it did not', () => {
    const s = sketchOf(JSON.stringify({ chapters: [{ name: 'Produit', state: 'weird' }], parts: [{ name: 'App', stacks: ['Flutter', 3], decided: true }] }))
    expect(s.chapters).toEqual([{ name: 'Produit', state: 'pending', note: '' }])
    expect(s.parts[0]).toEqual({ name: 'App', role: '', stacks: ['Flutter'], decided: true })
    expect(sketchStarted(s)).toBe(true)
  })
})
