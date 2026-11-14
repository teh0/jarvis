/**
 * An app of the App Store by its id, for the remake's page of the installer (`@copycat`): its name, its seller and its
 * icon, from Apple's public lookup — the French store first, then the default one for an app not sold in France. The
 * icon comes back as a data address: the window's policy loads no picture from Apple's servers.
 */
export type StoreApp = { id: string; name: string; seller: string; icon: string }

const LOOKUP = 'https://itunes.apple.com/lookup'
type Found = { trackName?: string; sellerName?: string; artworkUrl100?: string; artworkUrl60?: string }

const timed = (ms: number): AbortSignal => AbortSignal.timeout(ms)

async function found(id: string, country: string, get: typeof fetch): Promise<Found | null> {
  const r = await get(`${LOOKUP}?id=${id}${country ? `&country=${country}` : ''}`, { signal: timed(10_000) })
  if (!r.ok) return null
  const body = (await r.json()) as { results?: Found[] }
  return body.results?.find((x) => x.trackName) ?? null
}

async function picture(url: string, get: typeof fetch): Promise<string> {
  try {
    const r = await get(url, { signal: timed(10_000) })
    if (!r.ok) return ''
    const type = r.headers.get('content-type') ?? 'image/jpeg'
    return `data:${type};base64,${Buffer.from(await r.arrayBuffer()).toString('base64')}`
  } catch {
    return ''
  }
}

/** The app, or null when neither store knows the id (or the store can't be reached). */
export async function storeApp(id: string, get: typeof fetch = fetch): Promise<StoreApp | null> {
  if (!/^\d{6,}$/.test(id)) return null
  try {
    const app = (await found(id, 'fr', get)) ?? (await found(id, '', get))
    if (!app?.trackName) return null
    const art = app.artworkUrl100 ?? app.artworkUrl60 ?? ''
    return { id, name: app.trackName, seller: app.sellerName ?? '', icon: art ? await picture(art, get) : '' }
  } catch {
    return null
  }
}
