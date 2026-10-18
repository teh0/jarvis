import { test } from 'node:test'
import assert from 'node:assert'
import { existsSync } from 'node:fs'

test('the web part is in place', () => {
  assert.ok(existsSync(new URL('../src/web/server.js', import.meta.url)))
})
