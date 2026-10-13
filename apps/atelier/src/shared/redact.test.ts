import { describe, expect, it } from 'vitest'
import { MASK, leaksIn, maskable, redact, redactDeep } from './redact'

describe('redact', () => {
  it('masks every occurrence, the longest value first', () => {
    const values = maskable(['abcdef', 'abcdef123456'])
    expect(redact('key=abcdef123456 and abcdef', values)).toBe(`key=${MASK} and ${MASK}`)
  })

  it('leaves short values alone: they would match ordinary text', () => {
    expect(maskable(['12345', 'yes'])).toEqual([])
  })

  it('masks a value escaped in a JSON string, as a transcript writes it', () => {
    const values = maskable(['pa"ss\\word'])
    expect(redact(JSON.stringify({ out: 'pa"ss\\word' }), values)).toBe(`{"out":"${MASK}"}`)
  })

  it('goes through every string of a thread', () => {
    const values = maskable(['s3cr3t-token'])
    expect(redactDeep({ lines: [{ text: 'Bearer s3cr3t-token' }], n: 2 }, values)).toEqual({
      lines: [{ text: `Bearer ${MASK}` }],
      n: 2,
    })
  })
})

describe('leaksIn', () => {
  it('names the secrets whose value appears', () => {
    expect(leaksIn('{"content":"DB=postgres://u:p@h/db"}', { DATABASE_URL: 'postgres://u:p@h/db', OTHER: 'not-here-at-all' })).toEqual([
      'DATABASE_URL',
    ])
  })

  it('ignores a value too short to tell apart from text', () => {
    expect(leaksIn('the code is 1234', { PIN: '1234' })).toEqual([])
  })
})
