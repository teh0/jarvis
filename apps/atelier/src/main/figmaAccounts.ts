import {
  figmaAccounts,
  figmaTokenCipher,
  setFigmaToken,
  setFigmaTokenState,
} from './db.js'
import { fileKeyOf, nodeIdOf, partitionOf, serverNameOf, tokenVarOf, type FigmaAccount } from '../shared/figma.js'
import { t } from '../shared/i18n/index.js'

/**
 * A Figma account's "MCP access": its personal token, ENCRYPTED.
 *
 * The rule: the token is encrypted as soon as it arrives (Electron's
 * `safeStorage`, injected here so the tests use a fake one), stored encrypted
 * in the base, and decrypted only to go into the ENVIRONMENT of a session's
 * `claude` process, as `JARVIS_FIGMA_TOKEN_<ACCOUNT>`. Never in a file, never
 * in an argument, never in a log, never sent back to the screen. Session MCP
 * files carry only `${JARVIS_FIGMA_TOKEN_<ACCOUNT>}`, which Claude Code
 * replaces when it starts Framelink.
 */

/** Encryption, as Electron's `safeStorage` gives it. */
export type Cipher = {
  available(): boolean
  encrypt(plain: string): Buffer
  decrypt(encrypted: Buffer): string
}

/** `fetch`, injected: the tests simulate Figma. */
export type Fetch = (url: string, init: { headers: Record<string, string> }) => Promise<{ status: number; json(): Promise<unknown> }>

export const ME_URL = 'https://api.figma.com/v1/me'

/** Who a token belongs to, by `GET /v1/me`. A 403 is a token expired or revoked. */
export async function whoIs(
  token: string,
  fetchFn: Fetch,
): Promise<{ ok: true; handle: string; email: string } | { ok: false; reason: 'forbidden' | 'network' | 'unexpected' }> {
  let r: Awaited<ReturnType<Fetch>>
  try {
    r = await fetchFn(ME_URL, { headers: { 'X-Figma-Token': token } })
  } catch {
    return { ok: false, reason: 'network' }
  }
  if (r.status === 403 || r.status === 401) return { ok: false, reason: 'forbidden' }
  if (r.status !== 200) return { ok: false, reason: 'unexpected' }
  const body = (await r.json().catch(() => null)) as { handle?: unknown; email?: unknown } | null
  if (!body || typeof body.handle !== 'string') return { ok: false, reason: 'unexpected' }
  return { ok: true, handle: body.handle, email: typeof body.email === 'string' ? body.email : '' }
}

/** What the screen says when a token is refused. No token in it. */
const REASONS = {
  forbidden: t('main.figmaToken.forbidden'),
  network: t('main.figmaToken.network'),
  unexpected: t('main.figmaToken.unexpected'),
  encryption: t('main.figmaToken.encryption'),
  empty: t('main.figmaToken.empty'),
}

/**
 * Add (or replace) an account's token: checked by `/v1/me`, encrypted, stored
 * with who it belongs to and its expiry — Figma exposes none, so it's the
 * duration chosen when the token was created, noted here.
 */
export async function addToken(
  id: number,
  token: string,
  days: number,
  deps: { cipher: Cipher; fetch: Fetch; now?: Date },
): Promise<{ ok: true; account: FigmaAccount } | { ok: false; reason: string }> {
  const clean = token.trim()
  if (!clean) return { ok: false, reason: REASONS.empty }
  if (!deps.cipher.available()) return { ok: false, reason: REASONS.encryption }
  const who = await whoIs(clean, deps.fetch)
  if (!who.ok) return { ok: false, reason: REASONS[who.reason] }
  const now = deps.now ?? new Date()
  setFigmaToken(id, {
    cipher: deps.cipher.encrypt(clean).toString('base64'),
    handle: who.handle,
    addedAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + days * 86_400_000).toISOString(),
  })
  const account = figmaAccounts().find((a) => a.id === id)
  return account ? { ok: true, account } : { ok: false, reason: 'Ce compte n’existe plus.' }
}

/** Forget an account's token. */
export function removeToken(id: number): void {
  setFigmaToken(id, { cipher: '', handle: '', addedAt: '', expiresAt: '' })
}

/** The clear token of an account, for a session's environment, or the clipboard on a click (never the screen); null without one. */
export function decrypted(id: number, cipher: Cipher): string | null {
  const stored = figmaTokenCipher(id)
  if (!stored || !cipher.available()) return null
  try {
    return cipher.decrypt(Buffer.from(stored, 'base64'))
  } catch {
    return null
  }
}

/** Ask Figma again whether the token still works: a 403 marks it "to redo". */
export async function checkToken(id: number, deps: { cipher: Cipher; fetch: Fetch }): Promise<FigmaAccount | null> {
  const token = decrypted(id, deps.cipher)
  if (token) {
    const who = await whoIs(token, deps.fetch)
    if (who.ok) setFigmaTokenState(id, 'ok')
    else if (who.reason === 'forbidden') setFigmaTokenState(id, 'redo')
  }
  return figmaAccounts().find((a) => a.id === id) ?? null
}

/** The pinned Framelink, without telemetry, without reading the project's `.env`, without writing images. */
export const FRAMELINK_ARGS = [
  '-y',
  'figma-developer-mcp@0.13.2',
  '--stdio',
  '--env=/dev/null',
  '--no-telemetry',
  '--skip-image-downloads',
] as const

/** One Framelink entry of a session's MCP file: the token is a `${VAR}`, never a value. */
export const framelinkServer = (slug: string): Record<string, unknown> => ({
  command: 'npx',
  args: [...FRAMELINK_ARGS],
  // NODE_ENV: a development Jarvis passes its own on, and Framelink then writes its debug logs into
  // the session's folder — the person's repo.
  env: { FIGMA_API_KEY: `\${${tokenVarOf(slug)}}`, NODE_ENV: 'production' },
})

/**
 * What a session gets for the given accounts: one Framelink per account whose
 * token decrypts, in the MCP file (`servers`), and its token in the `claude`
 * process environment (`env`). An account without a usable token gets nothing.
 */
export function sessionFigma(
  accountIds: Iterable<number>,
  cipher: Cipher,
): { servers: Record<string, unknown>; env: Record<string, string>; slugs: Map<number, string> } {
  const wanted = new Set(accountIds)
  const servers: Record<string, unknown> = {}
  const env: Record<string, string> = {}
  const slugs = new Map<number, string>()
  for (const a of figmaAccounts()) {
    if (!wanted.has(a.id) || !a.token || a.token.state === 'redo') continue
    const token = decrypted(a.id, cipher)
    if (!token) continue
    servers[serverNameOf(a.slug)] = framelinkServer(a.slug)
    env[tokenVarOf(a.slug)] = token
    slugs.set(a.id, a.slug)
  }
  return { servers, env, slugs }
}

/**
 * What the session is told about its designs: which Framelink server reads
 * which file. Instructions for the agent, so in French and in the code.
 * Empty when there is nothing to say.
 */
export function figmaNote(
  files: { name: string; link: string; account: number | null }[],
  slugs: Map<number, string>,
): string {
  const servers = [...new Set(slugs.values())].map(serverNameOf)
  if (files.length === 0 && servers.length === 0) return ''
  const lines = files.map((f) => {
    const slug = f.account != null ? slugs.get(f.account) : undefined
    const key = fileKeyOf(f.link)
    const node = nodeIdOf(f.link)
    const target = key ? ` — fileKey ${key}${node ? `, nodeId ${node}` : ''}` : ''
    return slug
      ? `- ${f.name}: ${f.link}${target} → server ${serverNameOf(slug)}`
      : `- ${f.name}: ${f.link} → no MCP access for its account: ask for a screenshot if you need one`
  })
  return [
    '═══ THE FIGMA MOCKUPS ═══',
    '',
    servers.length > 0
      ? `You read the mockups through Framelink: the get_figma_data tool (fileKey, and nodeId for a screen) of their account's server (${servers.join(', ')}). Read the screen you need, not the whole file: each read counts against a Figma quota.`
      : "No Figma account of these mockups has MCP access: you can't read them yourself.",
    ...(lines.length > 0 ? ['', ...lines] : []),
  ].join('\n')
}

/**
 * What reads a Figma file for the Design page (designFigma.ts): the token of the account its link in the project names
 * first, then any account's with a usable token, and that account's web connection, to open its frames signed in.
 */
export function fileAccess(file: string, links: { link: string; account: number | null }[], cipher: Cipher): { token: string; partition: string } | null {
  const usable = figmaAccounts().filter((a) => a.token && a.token.state !== 'redo')
  const own = links.find((l) => fileKeyOf(l.link) === file)?.account
  for (const a of [...usable.filter((x) => x.id === own), ...usable.filter((x) => x.id !== own)]) {
    const token = decrypted(a.id, cipher)
    if (token) return { token, partition: partitionOf(a.slug) }
  }
  return null
}
