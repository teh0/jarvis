import { describe, expect, it } from 'vitest'
import { storeApp } from './storeApp'

const json = (body: unknown): Response => new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } })

describe('storeApp', () => {
  it('reads the French store, then the default one', async () => {
    const asked: string[] = []
    const get = (async (url: string) => {
      asked.push(url)
      if (url.includes('country=fr')) return json({ results: [] })
      if (url.includes('lookup')) return json({ results: [{ trackName: 'Calm', sellerName: 'Calm.com, Inc.', artworkUrl100: 'https://x/icon.jpg' }] })
      return new Response(new Uint8Array([1, 2, 3]), { headers: { 'content-type': 'image/jpeg' } })
    }) as typeof fetch
    expect(await storeApp('571800810', get)).toEqual({ id: '571800810', name: 'Calm', seller: 'Calm.com, Inc.', icon: 'data:image/jpeg;base64,AQID' })
    expect(asked).toEqual(['https://itunes.apple.com/lookup?id=571800810&country=fr', 'https://itunes.apple.com/lookup?id=571800810', 'https://x/icon.jpg'])
  })
  it('says null for an unknown id, a refused one, or a store out of reach', async () => {
    expect(await storeApp('123456', (async () => json({ results: [] })) as typeof fetch)).toBeNull()
    expect(await storeApp('12;rm', (async () => json({})) as typeof fetch)).toBeNull()
    expect(await storeApp('123456', (async () => Promise.reject(new Error('offline'))) as typeof fetch)).toBeNull()
  })
})
