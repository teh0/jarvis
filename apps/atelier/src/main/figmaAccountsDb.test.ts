import { describe, expect, it } from 'vitest'
import {
  addFigmaAccount, addFigmaFile, figmaAccountOfData, figmaAccounts, figmaFiles, figmaTokenCipher, figmaView, removeFigmaAccount,
  setFigmaFileAccount, setFigmaToken, setFigmaTokenState, setFigmaView,
} from './db.js'

/** The accounts in the base: a file of their own, so the in-memory base starts without account. */
describe('Figma accounts in the base', () => {
  it('give the links without account to the first account, and only to it', () => {
    process.env['ATELIER_BASE'] = ':memory:'
    addFigmaFile('/basta', '', 'https://www.figma.com/design/AAA/Basta')
    expect(figmaFiles('/basta')[0].account).toBeNull()
    const [studio] = addFigmaAccount('Les Ignobles')
    expect(studio).toMatchObject({ name: 'Les Ignobles', slug: 'les-ignobles', token: null })
    expect(figmaFiles('/basta')[0].account).toBe(studio.id)

    addFigmaFile('/basta', 'Autre', 'https://www.figma.com/design/BBB/Autre')
    const client = addFigmaAccount('Basta')[1]
    expect(figmaFiles('/basta').map((f) => f.account)).toEqual([studio.id, null])
    setFigmaFileAccount(figmaFiles('/basta')[1].id, client.id)
    expect(figmaFiles('/basta').map((f) => f.account)).toEqual([studio.id, client.id])
    // A link given its account at once.
    expect(addFigmaFile('/basta', '', 'https://www.figma.com/design/CCC/C', client.id)[2].account).toBe(client.id)

    // Removing an account sends its links back to « no account ».
    removeFigmaAccount(client.id)
    expect(figmaFiles('/basta').map((f) => f.account)).toEqual([studio.id, null, null])
    expect(() => addFigmaAccount('  ')).toThrow()
    // Same name, another slug: the slug never changes nor collides.
    expect(addFigmaAccount('Les Ignobles').at(-1)?.slug).toBe('les-ignobles-2')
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

  it('find the account of a creation draft’s link by its slug', () => {
    process.env['ATELIER_BASE'] = ':memory:'
    const a = addFigmaAccount('Draft Account').at(-1)!
    expect(figmaAccountOfData(JSON.stringify({ account: a.slug }))).toBe(a.id)
    expect(figmaAccountOfData(JSON.stringify({ account: 'gone' }))).toBeNull()
    expect(figmaAccountOfData('')).toBeNull()
    expect(figmaAccountOfData('not json')).toBeNull()
  })

  it('keep the screen looked at, one per ticket', () => {
    process.env['ATELIER_BASE'] = ':memory:'
    expect(figmaView('t1')).toBeNull()
    setFigmaView('t1', { link: 'https://www.figma.com/design/K/x?node-id=1-2', fileKey: 'K', nodeId: '1:2', account: 1 })
    setFigmaView('t1', { link: 'https://www.figma.com/design/K/x?node-id=3-4', fileKey: 'K', nodeId: '3:4', account: 1 })
    expect(figmaView('t1')).toEqual({ link: 'https://www.figma.com/design/K/x?node-id=3-4', file_key: 'K', node_id: '3:4', account: 1 })
  })
})
