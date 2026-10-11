import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, describe, expect, it } from 'vitest'
import { addFigmaAccount, figmaAccounts, figmaTokenCipher } from './db.js'
import { addToken, checkToken, figmaNote, removeToken, sessionFigma, whoIs, ME_URL, type Cipher, type Fetch } from './figmaAccounts.js'
import { create, init, mcpConfig } from './draft.js'

/**
 * The token of an account, with a FAKE encryption and a FAKE Figma: no real
 * token, no network. What is checked is where the token goes, and where it
 * never goes.
 */
const TOKEN = 'figd_FAKE-token-for-tests-0123456789'

const cipher: Cipher = {
  available: () => true,
  encrypt: (s) => Buffer.from(`enc:${[...s].reverse().join('')}`),
  decrypt: (b) => {
    const s = b.toString()
    if (!s.startsWith('enc:')) throw new Error('not ours')
    return [...s.slice(4)].reverse().join('')
  },
}

/** Figma's `/v1/me`, simulated: who the token is, or a 403. */
function fakeFigma(answer: { status: number; body?: unknown } | 'down'): { fetch: Fetch; calls: { url: string; token: string }[] } {
  const calls: { url: string; token: string }[] = []
  return {
    calls,
    fetch: async (url, init) => {
      calls.push({ url, token: init.headers['X-Figma-Token'] })
      if (answer === 'down') throw new Error('ENOTFOUND')
      return { status: answer.status, json: async () => answer.body }
    },
  }
}

const ME = { status: 200, body: { id: '1', handle: 'Theo', email: 'theo@example.com', img_url: '' } }
const now = new Date('2026-10-11T12:00:00Z')

describe('who a token belongs to', () => {
  it('asks Figma with the token in its header', async () => {
    const f = fakeFigma(ME)
    expect(await whoIs(TOKEN, f.fetch)).toEqual({ ok: true, handle: 'Theo', email: 'theo@example.com' })
    expect(f.calls).toEqual([{ url: ME_URL, token: TOKEN }])
  })

  it('reads a 403 as a token to redo, and says when Figma does not answer', async () => {
    expect(await whoIs(TOKEN, fakeFigma({ status: 403 }).fetch)).toEqual({ ok: false, reason: 'forbidden' })
    expect(await whoIs(TOKEN, fakeFigma('down').fetch)).toEqual({ ok: false, reason: 'network' })
    expect(await whoIs(TOKEN, fakeFigma({ status: 500 }).fetch)).toEqual({ ok: false, reason: 'unexpected' })
  })
})

describe('an account’s MCP access', () => {
  let id = 0
  beforeEach(() => {
    process.env['ATELIER_BASE'] = ':memory:'
    id = addFigmaAccount(`Studio ${Math.random()}`).at(-1)!.id
  })

  it('is stored encrypted, with who it belongs to and its expiry', async () => {
    const r = await addToken(id, `  ${TOKEN} `, 90, { cipher, fetch: fakeFigma(ME).fetch, now })
    expect(r).toMatchObject({ ok: true, account: { token: { handle: 'Theo', state: 'ok', expiresAt: '2027-01-09T12:00:00.000Z' } } })
    expect(figmaTokenCipher(id)).not.toContain(TOKEN)
    expect(Buffer.from(figmaTokenCipher(id), 'base64').toString()).not.toContain(TOKEN)
    // The screen never gets it back.
    expect(JSON.stringify(figmaAccounts())).not.toContain(TOKEN)
    expect(JSON.stringify(r)).not.toContain(TOKEN)
  })

  it('is refused when Figma refuses it, or when it cannot be encrypted, and nothing is stored', async () => {
    const refused = await addToken(id, TOKEN, 90, { cipher, fetch: fakeFigma({ status: 403 }).fetch })
    expect(refused).toMatchObject({ ok: false })
    expect(JSON.stringify(refused)).not.toContain(TOKEN)
    const noKeychain = await addToken(id, TOKEN, 90, { cipher: { ...cipher, available: () => false }, fetch: fakeFigma(ME).fetch })
    expect(noKeychain).toMatchObject({ ok: false })
    expect(figmaTokenCipher(id)).toBe('')
    expect(await addToken(id, '   ', 90, { cipher, fetch: fakeFigma(ME).fetch })).toMatchObject({ ok: false })
  })

  it('becomes « à refaire » on a 403, and fine again when Figma accepts it', async () => {
    await addToken(id, TOKEN, 30, { cipher, fetch: fakeFigma(ME).fetch })
    const f = fakeFigma({ status: 403 })
    expect((await checkToken(id, { cipher, fetch: f.fetch }))?.token?.state).toBe('redo')
    // The decrypted token went to Figma, and only there.
    expect(f.calls).toEqual([{ url: ME_URL, token: TOKEN }])
    expect((await checkToken(id, { cipher, fetch: fakeFigma(ME).fetch }))?.token?.state).toBe('ok')
    // A network failure says nothing about the token.
    expect((await checkToken(id, { cipher, fetch: fakeFigma('down').fetch }))?.token?.state).toBe('ok')
    removeToken(id)
    expect(figmaAccounts().find((a) => a.id === id)?.token).toBeNull()
  })
})

describe('Framelink in a session', () => {
  it('goes in the MCP file with `${VAR}`, and the token only in the environment', async () => {
    process.env['ATELIER_BASE'] = ':memory:'
    const studio = addFigmaAccount('Les Ignobles Session').at(-1)!
    const client = addFigmaAccount('Basta Session').at(-1)!
    const display = addFigmaAccount('Affichage seul').at(-1)!
    await addToken(studio.id, TOKEN, 90, { cipher, fetch: fakeFigma(ME).fetch })
    await addToken(client.id, 'figd_OTHER-fake', 90, { cipher, fetch: fakeFigma(ME).fetch })

    const s = sessionFigma([studio.id, display.id], cipher)
    // The client's account isn't asked for; the display-only one has no token.
    expect(Object.keys(s.servers)).toEqual(['figma-les-ignobles-session'])
    expect(s.servers['figma-les-ignobles-session']).toEqual({
      command: 'npx',
      args: ['-y', 'figma-developer-mcp@0.13.2', '--stdio', '--env=/dev/null', '--no-telemetry', '--skip-image-downloads'],
      env: { FIGMA_API_KEY: '${JARVIS_FIGMA_TOKEN_LES_IGNOBLES_SESSION}' },
    })
    expect(s.env).toEqual({ JARVIS_FIGMA_TOKEN_LES_IGNOBLES_SESSION: TOKEN })

    init(mkdtempSync(join(tmpdir(), 'atelier-figma-')))
    create('t1')
    const repo = mkdtempSync(join(tmpdir(), 'repo-'))
    const file = mcpConfig('t1', repo, { phase: 'workflow', server: 's.mjs', dbPath: '', session: 's' }, s.servers)
    const written = readFileSync(file, 'utf8')
    expect(written).not.toContain(TOKEN)
    expect(JSON.parse(written).mcpServers['figma-les-ignobles-session'].env.FIGMA_API_KEY).toBe(
      '${JARVIS_FIGMA_TOKEN_LES_IGNOBLES_SESSION}',
    )
    expect(JSON.parse(written).mcpServers.atelier).toBeDefined()

    // A token to redo is not handed to a session.
    await checkToken(studio.id, { cipher, fetch: fakeFigma({ status: 403 }).fetch })
    expect(sessionFigma([studio.id], cipher).servers).toEqual({})
  })

  it('tells the session which server reads which file', () => {
    const note = figmaNote(
      [
        { name: 'App', link: 'https://www.figma.com/design/AAA/App?node-id=1-2', account: 1 },
        { name: 'Client', link: 'https://www.figma.com/design/BBB/Client', account: 2 },
      ],
      new Map([[1, 'studio']]),
    )
    expect(note).toContain('- App : https://www.figma.com/design/AAA/App?node-id=1-2 — fileKey AAA, nodeId 1:2 → serveur figma-studio')
    expect(note).toContain("- Client : https://www.figma.com/design/BBB/Client → pas d'accès MCP")
    expect(note).toContain('get_figma_data')
    expect(figmaNote([], new Map())).toBe('')
  })
})
