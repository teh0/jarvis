import { test } from 'node:test'
import assert from 'node:assert/strict'
import { tagsOf } from './tags.mjs'

test('a tag per value seen, none for unknown', () => {
  const tags = tagsOf({
    length: { value: 30, band: '16-30' },
    account: { value: 'before-value' },
    quiz: { value: { questions: 19, about: ['goal', 'pain'] } },
    permissions: { value: [] },
    social_proof: { value: ['user-count', 'testimonial'] },
    skip: { value: 'unknown' },
    plans: { value: [{ period: 'year', price: '100 €' }] },
  })
  assert.deepEqual(tags, [
    'account:before-value', 'length:16-30', 'permissions:none', 'quiz:goal', 'quiz:pain', 'quiz:yes',
    'social_proof:testimonial', 'social_proof:user-count',
  ])
})
