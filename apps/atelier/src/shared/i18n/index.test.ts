import { describe, expect, it } from 'vitest'
import { t, translate } from './index'

describe('t', () => {
  it('reads a message by its key', () => {
    expect(t('common.cancel')).toBe('Annuler')
  })
  it('fills slots and picks the plural form', () => {
    const c = { hello: 'Bonjour {{name}}', items_one: '{{count}} ticket', items_other: '{{count}} tickets', a: { b: 'deep' } }
    expect(translate(c, 'hello', { name: 'Theo' })).toBe('Bonjour Theo')
    expect(translate(c, 'items', { count: 1 })).toBe('1 ticket')
    expect(translate(c, 'items', { count: 0 })).toBe('0 ticket')
    expect(translate(c, 'items', { count: 3 })).toBe('3 tickets')
    expect(translate(c, 'a.b')).toBe('deep')
    expect(translate(c, 'missing')).toBe('missing')
  })
})
