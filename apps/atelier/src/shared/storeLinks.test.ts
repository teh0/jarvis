import { describe, expect, it } from 'vitest'
import { copycatMessage, storeLinks } from './storeLinks'

describe('storeLinks', () => {
  it('reads an app page link, its id and its address without the query', () => {
    expect(storeLinks('https://apps.apple.com/fr/app/duolingo-language-lessons/id570060128?l=en')).toEqual([
      { id: '570060128', url: 'https://apps.apple.com/fr/app/duolingo-language-lessons/id570060128' },
    ])
  })
  it('reads several links in one paste, whatever separates them, once per app', () => {
    const text = 'https://apps.apple.com/us/app/calm/id571800810\nhttps://apps.apple.com/fr/app/headspace/id493145008, https://apps.apple.com/fr/app/calm/id571800810'
    expect(storeLinks(text).map((l) => l.id)).toEqual(['571800810', '493145008'])
  })
  it('takes a link without its scheme, and the short form without a name', () => {
    expect(storeLinks('apps.apple.com/app/id1234567')).toEqual([{ id: '1234567', url: 'https://apps.apple.com/app/id1234567' }])
  })
  it('leaves out what is not an app page', () => {
    expect(storeLinks('https://apps.apple.com/fr/developer/google-llc/id281956209')).toEqual([])
    expect(storeLinks('https://apps.apple.com/fr/app/calm/id571800810x')).toEqual([])
    expect(storeLinks('https://play.google.com/store/apps/details?id=com.duolingo')).toEqual([])
    expect(storeLinks('https://apps.apple.com/fr/app/duolingo')).toEqual([])
    expect(storeLinks('https://example.com/app/id570060128')).toEqual([])
    expect(storeLinks('duolingo')).toEqual([])
  })
  it('drops the punctuation a sentence leaves after a link', () => {
    expect(storeLinks('(see https://apps.apple.com/fr/app/calm/id571800810).')[0].url).toBe('https://apps.apple.com/fr/app/calm/id571800810')
  })
})

describe('copycatMessage', () => {
  it('starts with the command, then every link', () => {
    expect(copycatMessage(storeLinks('https://apps.apple.com/fr/app/calm/id571800810 https://apps.apple.com/fr/app/headspace/id493145008'))).toBe(
      '@copycat https://apps.apple.com/fr/app/calm/id571800810 https://apps.apple.com/fr/app/headspace/id493145008',
    )
  })
})
