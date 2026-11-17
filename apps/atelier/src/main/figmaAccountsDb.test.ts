import { describe, expect, it } from 'vitest'
import {
  addFigmaAccount, figmaAccounts, figmaFileAccounts, figmaTokenCipher, removeFigmaAccount,
  setFigmaFileAccount, setFigmaToken, setFigmaTokenState,
} from './db.js'

/** The accounts in the base: a file of their own, so the in-memory base starts without account. */
describe('Figma accounts in the base', () => {
  it('keep which account reads which file, by its key; a removed account lets its files go', () => {
    process.env['ATELIER_BASE'] = ':memory:'
    const [studio] = addFigmaAccount('Acme')
    expect(studio).toMatchObject({ name: 'Acme', slug: 'acme', token: null })
    const client = addFigmaAccount('Basta')[1]
    setFigmaFileAccount('AAA', studio.id)
    setFigmaFileAccount('BBB', client.id)
    setFigmaFileAccount('BBB', client.id)
    expect([...figmaFileAccounts()]).toEqual([['AAA', studio.id], ['BBB', client.id]])
    setFigmaFileAccount('AAA', null)
    expect([...figmaFileAccounts()]).toEqual([['BBB', client.id]])

    // Removing an account forgets its files: the first account reads them again.
    removeFigmaAccount(client.id)
    expect([...figmaFileAccounts()]).toEqual([])
    expect(() => addFigmaAccount('  ')).toThrow()
    // Same name, another slug: the slug never changes nor collides.
    expect(addFigmaAccount('Acme').at(-1)?.slug).toBe('acme-2')
  })

  it('never return the token, only who it belongs to and until when', () => {
    process.env['ATELIER_BASE'] = ':memory:'
    const a = addFigmaAccount('Token').at(-1)!
    setFigmaToken(a.id, { cipher: 'Q0lQSEVS', handle: 'Theo', addedAt: '2026-10-11', expiresAt: '2027-01-09' })
    const seen = figmaAccounts().find((x) => x.id === a.id)!
    expect(seen.token).toEqual({ handle: 'Theo', addedAt: '2026-10-11', expiresAt: '2027-01-09', state: 'ok' })
    expect(JSON.stringify(figmaAccounts())).not.toContain('Q0lQSEVS')
    expect(figmaTokenCipher(a.id)).toBe('Q0lQSEVS')
    setFigmaTokenState(a.id, 'redo')
    expect(figmaAccounts().find((x) => x.id === a.id)!.token?.state).toBe('redo')
    setFigmaToken(a.id, { cipher: '', handle: '', addedAt: '', expiresAt: '' })
    expect(figmaAccounts().find((x) => x.id === a.id)!.token).toBeNull()
  })

})
