import { test } from 'node:test'
import assert from 'node:assert/strict'
import { checkSignup } from '../src/signup.js'

test('a complete form passes', () => {
  assert.equal(checkSignup({ email: 'a@b.fr', password: 'secret123' }).ok, true)
})

test('a missing field fails', () => {
  assert.equal(checkSignup({ email: 'a@b.fr' }).ok, false)
})
