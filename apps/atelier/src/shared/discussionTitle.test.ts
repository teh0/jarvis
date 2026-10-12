import { describe, expect, it } from 'vitest'
import { discussionTitle } from './discussionTitle'

const j = (o: unknown): string => JSON.stringify(o)

describe("a discussion's title", () => {
  it("is Claude Code's latest generated title", () => {
    expect(
      discussionTitle([
        j({ type: 'user', message: { content: 'Pourquoi le coupon retire des centimes ?' } }),
        j({ type: 'ai-title', aiTitle: 'Coupon en centimes' }),
        j({ type: 'ai-title', aiTitle: 'Coupon en pourcentage' }),
      ]),
    ).toBe('Coupon en pourcentage')
  })

  it("is the person's first words before one exists, cut short", () => {
    expect(discussionTitle([j({ type: 'user', message: { content: '<system-reminder>x' } }), j({ type: 'user', message: { content: 'Comment est calculé le total ?' } })])).toBe(
      'Comment est calculé le total ?',
    )
    expect(discussionTitle([j({ type: 'user', message: { content: 'a'.repeat(80) } })])).toHaveLength(60)
  })

  it('is empty for a discussion nobody has spoken in', () => {
    expect(discussionTitle([])).toBe('')
  })
})
