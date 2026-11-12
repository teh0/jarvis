import { describe, expect, it } from 'vitest'
import { checkDiscussionTitle, discussionTitle, MAX_DISCUSSION_TITLE } from './discussionTitle.mjs'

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
    expect(discussionTitle([j({ type: 'user', message: { content: '<system-reminder>x' } }), j({ type: 'user', message: { content: 'How is the total computed?' } })])).toBe(
      'How is the total computed?',
    )
    expect(discussionTitle([j({ type: 'user', message: { content: 'a'.repeat(80) } })])).toHaveLength(60)
  })

  it('is empty for a discussion nobody has spoken in', () => {
    expect(discussionTitle([])).toBe('')
  })
})

describe('a title asked for a discussion', () => {
  const others = ['Design du projet', 'Coupon en centimes']

  it('is kept on one line, trimmed', () => {
    expect(checkDiscussionTitle('  Barre latérale :\n  icônes des projets ', others)).toEqual({ title: 'Barre latérale : icônes des projets' })
  })

  it('is refused empty, or with nothing but punctuation', () => {
    expect(checkDiscussionTitle('', others).error).toBe('empty')
    expect(checkDiscussionTitle(' — ', others).error).toBe('empty')
    expect(checkDiscussionTitle(undefined, others).error).toBe('empty')
  })

  it('is refused too long for a row', () => {
    expect(checkDiscussionTitle('a'.repeat(MAX_DISCUSSION_TITLE), others).error).toBeUndefined()
    expect(checkDiscussionTitle('a'.repeat(MAX_DISCUSSION_TITLE + 1), others).error).toBe('long')
  })

  it("is refused when another discussion of the project shows it, whatever its case, accents or punctuation, and says which", () => {
    expect(checkDiscussionTitle('design DU projét !', others)).toEqual({
      error: 'taken',
      twin: 'Design du projet',
      message: 'another conversation of this project is already called « Design du projet »',
    })
    expect(checkDiscussionTitle('Design du projet : la barre', others).error).toBeUndefined()
  })
})
