import { describe, expect, it } from 'vitest'
import { pageName, remember, type RecentPage } from './recentPages'

const page = (url: string, title = ''): RecentPage => ({ url, title, project: '/p' })

describe('the pages opened in the browser', () => {
  it('keeps the latest first, once each, eight at most', () => {
    let list: RecentPage[] = []
    for (let k = 0; k < 10; k++) list = remember(list, page(`https://site${k}.dev/`))
    list = remember(list, page('https://site5.dev/'))
    expect(list).toHaveLength(8)
    expect(list[0].url).toBe('https://site5.dev/')
    expect(list.filter((p) => p.url === 'https://site5.dev/')).toHaveLength(1)
  })

  it('follows a page from link to link as one entry, its title as it comes', () => {
    let list = remember([], page('https://github.com/a/b'))
    list = remember(list, page('https://github.com/a/b/pull/3'), 'https://github.com/a/b')
    list = remember(list, page('https://github.com/a/b/pull/3', 'Fix · PR #3'))
    expect(list).toEqual([page('https://github.com/a/b/pull/3', 'Fix · PR #3')])
  })

  it('leaves out a blank page and names a page without a title by its address', () => {
    expect(remember([], page(''))).toEqual([])
    expect(pageName(page('https://staging.app.dev/settings'))).toEqual({ title: 'staging.app.dev/settings', site: 'staging.app.dev' })
  })
})
