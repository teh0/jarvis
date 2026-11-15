import { execFile } from 'node:child_process'
import type { CatalogueAnalysis, CatalogueApp, CatalogueReply } from '../shared/catalogue.js'

/**
 * The studio's catalogue, read for the Catalogue page (apps/catalogue, the same service as the `catalogue_*` tools of
 * mcp/catalogue.mjs). The person's GitHub token (`gh auth token`) proves they belong to the studio: it is read here,
 * sent to the catalogue alone, and never reaches the renderer nor a log.
 */
const URL_ = process.env.JARVIS_CATALOGUE_URL || 'https://catalogue-production-1a414784.up.railway.app'

/** The token `gh` holds on this Mac, '' without one. */
function token(): Promise<string> {
  return new Promise((resolve) => {
    execFile('gh', ['auth', 'token'], { timeout: 10000, encoding: 'utf8' }, (e, stdout) => resolve(e ? '' : (stdout ?? '').trim()))
  })
}

async function read<T>(path: string): Promise<CatalogueReply<T>> {
  const t = await token()
  if (!t) return { ok: false, reason: 'gh' }
  try {
    const res = await fetch(`${URL_}${path}`, { headers: { authorization: `Bearer ${t}` }, signal: AbortSignal.timeout(20000) })
    if (res.status === 401) return { ok: false, reason: 'member' }
    if (!res.ok) return { ok: false, reason: 'network' }
    return { ok: true, data: (await res.json()) as T }
  } catch {
    return { ok: false, reason: 'network' }
  }
}

/** Every app of the catalogue, with its latest analysis. */
export const catalogueApps = (): Promise<CatalogueReply<CatalogueApp[]>> => read('/apps')

/** A capture's weight in bytes, read from the bucket's answer to its first byte (the link is signed for a GET); null when unknown. */
async function weightOf(url: string): Promise<number | null> {
  try {
    const res = await fetch(url, { headers: { range: 'bytes=0-0' }, signal: AbortSignal.timeout(5000) })
    const total = Number(res.headers.get('content-range')?.split('/')[1])
    await res.body?.cancel()
    return Number.isFinite(total) && total > 0 ? total : null
  } catch {
    return null
  }
}

/**
 * One analysis whole, its screenshots' links signed for an hour; each paywall capture with its weight, which tells the
 * page complete from one caught as it fades in (shared/catalogueBrowse.ts, `leadScreen`).
 */
export async function catalogueAnalysis(id: number): Promise<CatalogueReply<CatalogueAnalysis>> {
  const r = await read<CatalogueAnalysis>(`/analyses/${Math.trunc(Number(id))}`)
  if (r.ok) await Promise.all(r.data.screens.filter((s) => s.flow === 'paywall').map(async (s) => void (s.bytes = await weightOf(s.url))))
  return r
}
