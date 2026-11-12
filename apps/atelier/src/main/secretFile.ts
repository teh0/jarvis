import { readFileSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { isAbsolute, join } from 'node:path'
import type { Cipher } from './figmaAccounts.js'
import { answerRequest, pendingRequests } from './secrets.js'

/**
 * A secret that is a file (`secret_request` with `value` `file-path` or `file-contents`): the person picks it — chosen,
 * dropped, or its path pasted — and the main process makes the value of it here. Its text, when that is the value,
 * is read here and goes where the request says like a pasted value: never to the screen, never to the session. The
 * file itself stays where it is.
 */

/** Past this, a file is not a key or a certificate: refused, said, rather than stored whole. */
export const MAX_FILE_BYTES = 64 * 1024

type Out = { ok: true; path: string; value: string } | { ok: false; reason: 'not-file' | 'too-big' | 'binary' | 'gone' }

/** A path as the person gives it: the Finder's « Copy as pathname » quoted or not, `~` for their home. */
const pathOf = (raw: string): string => {
  const p = raw.trim().replace(/^(['"])(.*)\1$/, '$2')
  return p === '~' ? homedir() : p.startsWith('~/') ? join(homedir(), p.slice(2)) : p
}

/** The value a file gives for a request of this kind: its path, or its text — refused when it is no text one can store. */
export function fileValue(kind: 'file-path' | 'file-contents', raw: string): Out {
  const path = pathOf(raw)
  if (!isAbsolute(path)) return { ok: false, reason: 'not-file' }
  let size: number
  try {
    const s = statSync(path)
    if (!s.isFile()) return { ok: false, reason: 'not-file' }
    size = s.size
  } catch {
    return { ok: false, reason: 'not-file' }
  }
  if (kind === 'file-path') return { ok: true, path, value: path }
  if (size > MAX_FILE_BYTES) return { ok: false, reason: 'too-big' }
  const bytes = readFileSync(path)
  if (bytes.includes(0)) return { ok: false, reason: 'binary' }
  try {
    return { ok: true, path, value: new TextDecoder('utf-8', { fatal: true }).decode(bytes) }
  } catch {
    return { ok: false, reason: 'binary' }
  }
}

/** Whether this file can answer that request, for the card to say before « Ranger »: the path it keeps, never the text. */
export function checkRequestFile(id: number, raw: string): { ok: boolean; reason: string; path: string } {
  const r = pendingRequests().find((x) => x.id === id)
  if (!r || r.kind === 'text') return { ok: false, reason: 'gone', path: '' }
  const out = fileValue(r.kind, raw)
  return out.ok ? { ok: true, reason: '', path: out.path } : { ok: false, reason: out.reason, path: '' }
}

/** Answer a request with a file: its path or its text stored where the request says, as a pasted value would be. */
export function answerWithFile(cipher: Cipher, id: number, raw: string): { ok: boolean; reason: string } {
  const r = pendingRequests().find((x) => x.id === id)
  if (!r || r.kind === 'text') return { ok: false, reason: 'gone' }
  const out = fileValue(r.kind, raw)
  return out.ok ? answerRequest(cipher, id, out.value) : out
}
