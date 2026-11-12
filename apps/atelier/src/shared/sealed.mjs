import { constants, createCipheriv, createDecipheriv, generateKeyPairSync, privateDecrypt, publicEncrypt, randomBytes } from 'node:crypto'

/**
 * A value a session created (secret_set), on its way from the MCP server to Jarvis's main process without ever resting
 * in clear: the MCP server can't reach the keychain, so it seals the value with a public key the main process publishes
 * at its start (setting `secret.sealKey`) and keeps the private half in memory only. What waits in `secret_pending` is
 * sealed; a Jarvis restarted can no longer open it, and drops it.
 *
 * Hybrid: the value under a fresh AES-256-GCM key, that key under RSA-OAEP — a value of any length (a service
 * account's JSON) fits. Plain JavaScript, shared by the MCP server and the main process.
 */

export const SEAL_KEY_SETTING = 'secret.sealKey'

const OAEP = { padding: constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256' }

/** A key pair for this run of Jarvis: the public half, PEM, to publish; the private half, PEM, never written. */
export function sealKeys() {
  return generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  })
}

/** The value sealed for whoever holds the private key: `v1.<key>.<iv>.<tag>.<body>`, each part base64. */
export function seal(publicKey, value) {
  const key = randomBytes(32)
  const iv = randomBytes(12)
  const c = createCipheriv('aes-256-gcm', key, iv)
  const body = Buffer.concat([c.update(String(value), 'utf8'), c.final()])
  const wrapped = publicEncrypt({ key: publicKey, ...OAEP }, key)
  return ['v1', ...[wrapped, iv, c.getAuthTag(), body].map((b) => b.toString('base64'))].join('.')
}

/** The value back, or null: sealed for another key (an earlier run), or not sealed at all. */
export function unseal(privateKey, sealed) {
  const parts = String(sealed).split('.')
  if (parts.length !== 5 || parts[0] !== 'v1') return null
  try {
    const [wrapped, iv, tag, body] = parts.slice(1).map((p) => Buffer.from(p, 'base64'))
    const key = privateDecrypt({ key: privateKey, ...OAEP }, wrapped)
    const d = createDecipheriv('aes-256-gcm', key, iv)
    d.setAuthTag(tag)
    return Buffer.concat([d.update(body), d.final()]).toString('utf8')
  } catch {
    return null
  }
}
