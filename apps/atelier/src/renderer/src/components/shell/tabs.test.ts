import { describe, expect, it } from 'vitest'
import { FORGOTTEN_MS, kept, marked, opened, ordered, pinned, readTabs, swept, tidied, unseenIn, type Tab } from './tabs'
import type { Place } from './place'

const P = '/p'
const talk = (session: string): Place => ({ kind: 'channel', project: P, session })
const home: Place = { kind: 'home' }
const tab = (place: Place, extra: Partial<Tab> = {}): Tab => ({ place, kept: true, pinned: false, seen: 0, ...extra })
const places = (tabs: Tab[]): string[] => tabs.map((x) => ('session' in x.place ? x.place.session : x.place.kind))

describe('the tabs of the bar', () => {
  it('gives none to a passing page: the overview, a list, a tool, Home', () => {
    const passing: Place[] = [{ kind: 'overview', project: P }, { kind: 'list', project: P, of: 'missions' }, { kind: 'list', project: P, of: 'discussions' }, { kind: 'tool', project: P, tool: 'secrets' }, home, { kind: 'app', app: 'git' }]
    for (const p of passing) expect(opened([], home, p)).toEqual([])
  })

  it('gives a thing a preview tab, which the next thing opened replaces', () => {
    let tabs = opened([], home, talk('a'), 1)
    expect(tabs).toEqual([{ place: talk('a'), kept: false, pinned: false, seen: 1 }])
    tabs = opened(tabs, talk('a'), { kind: 'design', project: P }, 2)
    expect(tabs).toEqual([{ place: { kind: 'design', project: P }, kept: false, pinned: false, seen: 2 }])
  })

  it('keeps the preview once you act in it, and the next thing comes as a new preview', () => {
    let tabs = kept(opened([], home, talk('a')), talk('a'))
    tabs = opened(tabs, talk('a'), talk('b'))
    expect(tabs.map((x) => x.kept)).toEqual([true, false])
    expect(places(opened(tabs, talk('b'), talk('c')))).toEqual(['a', 'c'])
  })

  it('shows a thing already there without moving it, seen now', () => {
    const tabs = [tab(talk('a')), tab(talk('b'), { kept: false })]
    expect(opened(tabs, home, talk('a'), 9)).toEqual([tab(talk('a'), { seen: 9 }), tab(talk('b'), { kept: false })])
  })

  it('turns a fresh discussion’s tab into its conversation’s, kept', () => {
    const fresh: Place = { kind: 'new', project: P, n: 1 }
    const tabs = opened([tab(talk('a'))], home, fresh)
    expect(opened(tabs, fresh, talk('s'), 3)).toEqual([tab(talk('a')), tab(talk('s'), { seen: 3 })])
  })

  it('pins a tab first, kept, and lets it go', () => {
    const tabs = pinned([tab(talk('a')), tab(talk('b'), { kept: false })], talk('b'), true)
    expect(places(ordered(tabs))).toEqual(['b', 'a'])
    expect(tabs[1]).toMatchObject({ kept: true, pinned: true })
    expect(pinned(tabs, talk('b'), false)[1].pinned).toBe(false)
  })

  it('closes at a launch the tabs not seen for a day, unless pinned or busy', () => {
    const now = 10 * FORGOTTEN_MS
    const old = now - FORGOTTEN_MS - 1
    const tabs = [tab(talk('fresh'), { seen: now - 1000 }), tab(talk('old'), { seen: old }), tab(talk('pin'), { seen: old, pinned: true }), tab(talk('busy'), { seen: old })]
    expect(places(tidied(tabs, (p) => 'session' in p && p.session === 'busy', now))).toEqual(['fresh', 'pin', 'busy'])
  })

  it('reads the tabs stored before as kept ones seen now, and today’s as they are', () => {
    expect(readTabs([talk('a'), { kind: 'overview', project: P }], 5)).toEqual([tab(talk('a'), { seen: 5 }), tab({ kind: 'overview', project: P }, { seen: 5 })])
    expect(readTabs([tab(talk('a'), { kept: false, seen: 2 })], 5)).toEqual([tab(talk('a'), { kept: false, seen: 2 })])
    expect(readTabs('nonsense')).toEqual([])
  })

  it('sweeps from a tab the others, those to its right, or all, and never a pinned one', () => {
    const tabs = [tab(talk('a')), tab(talk('pin'), { pinned: true }), tab(talk('b')), tab(talk('c'), { kept: false })]
    const names = (ps: Place[]): string[] => ps.map((p) => ('session' in p ? p.session : p.kind))
    expect(names(swept(tabs, talk('a'), 'others'))).toEqual(['b', 'c'])
    expect(names(swept(tabs, talk('a'), 'right'))).toEqual(['b', 'c'])
    expect(names(swept(tabs, talk('b'), 'right'))).toEqual(['c'])
    expect(names(swept(tabs, talk('c'), 'right'))).toEqual([])
    expect(names(swept(tabs, talk('pin'), 'right'))).toEqual(['a', 'b', 'c'])
    expect(names(swept(tabs, talk('b'), 'all'))).toEqual(['a', 'b', 'c'])
  })

  it('lights a tab whose conversation answered while it was not shown, and puts it out once shown', () => {
    const tabs = [tab(talk('a')), tab(talk('b')), tab({ kind: 'design', project: P })]
    const shownA = (p: Place): boolean => 'session' in p && p.session === 'a'
    const lit = marked(tabs, ['a', 'b', 'gone'], shownA)
    expect(lit.map((x) => !!x.unseen)).toEqual([false, true, false])
    expect(unseenIn(lit, 'b')).toBe(true)
    expect(unseenIn(lit, 'a')).toBe(false)
    // Nothing ended and nothing shown that was lit: the same list, nothing saved.
    expect(marked(lit, [], shownA)).toBe(lit)
    const seen = marked(lit, [], (p) => 'session' in p && p.session === 'b')
    expect(seen.map((x) => !!x.unseen)).toEqual([false, false, false])
  })

  it('keeps a lit tab lit across a launch', () => {
    expect(readTabs([tab(talk('a'), { unseen: true }), tab(talk('b'))], 5).map((x) => !!x.unseen)).toEqual([true, false])
  })
})
