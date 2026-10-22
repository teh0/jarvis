import { describe, expect, it } from 'vitest'
import {
  activatePane,
  autoOpen,
  toggleSplit,
  moveView,
  closable,
  closeView,
  closeNeighbors,
  initialLayout,
  readLayout,
  pruneViews,
  openViews,
  openView,
  placeView,
  documentShortcut,
  resizePanes,
  reopenView,
  splitView,
  moveToOtherPane,
  visible,
  neighbors,
  type Layout,
} from './layout'

const single = (tabs: string[], active = tabs[0]): Layout => ({
  panes: [{ tabs, active }],
  focus: 0,
  size: 50,
  closed: [],
  known: [],
})

describe('the initial layout', () => {
  it('opens the ticket in front, then what gets looked up', () => {
    const d = initialLayout()
    expect(d.panes).toEqual([{ tabs: ['ticket', 'plan', 'changes'], active: 'ticket' }])
  })
  it('gives ⌥1 to the ticket and ⌥4 to the demo', () => {
    expect(documentShortcut('ticket')).toBe('⌥1')
    expect(documentShortcut('demo')).toBe('⌥4')
  })
})

describe('open', () => {
  it('shows an already open view without duplicating it', () => {
    const d = openView(single(['ticket', 'plan']), 'plan')
    expect(d.panes[0]).toEqual({ tabs: ['ticket', 'plan'], active: 'plan' })
  })
  it('puts a closed view right after the active tab, in front', () => {
    const d = openView(single(['ticket', 'plan', 'changes'], 'plan'), 'files')
    expect(d.panes[0]).toEqual({ tabs: ['ticket', 'plan', 'files', 'changes'], active: 'files' })
  })
  it('goes into the focused pane', () => {
    const d = splitView(single(['ticket', 'plan']), 'plan', 'right')
    const e = openView(d, 'changes')
    expect(e.panes[1].tabs).toEqual(['plan', 'changes'])
    expect(e.focus).toBe(1)
  })
  it('focuses the pane already showing the view', () => {
    const d = splitView(single(['ticket', 'plan']), 'plan', 'right')
    expect(openView(d, 'ticket').focus).toBe(0)
  })
  it('removes the view from the closed stack', () => {
    const d = closeView(single(['ticket', 'plan']), 'plan')
    expect(openView(d, 'plan').closed).toEqual([])
  })
})

describe('close', () => {
  it('never closes the last tab', () => {
    const d = single(['ticket'])
    expect(closable(d, 'ticket')).toBe(false)
    expect(closeView(d, 'ticket')).toBe(d)
  })
  it('brings the right neighbor forward, else the left one', () => {
    expect(closeView(single(['a', 'b', 'c'], 'b'), 'b').panes[0].active).toBe('c')
    expect(closeView(single(['a', 'b', 'c'], 'c'), 'c').panes[0].active).toBe('b')
  })
  it('keeps the active tab when another tab is closed', () => {
    expect(closeView(single(['a', 'b', 'c'], 'a'), 'c').panes[0].active).toBe('a')
  })
  it('puts the view on the stack, most recent last, without duplicates', () => {
    let d = single(['a', 'b', 'c'])
    d = closeView(d, 'b')
    d = closeView(d, 'c')
    expect(d.closed).toEqual(['b', 'c'])
    d = closeView(openView(d, 'b'), 'b')
    expect(d.closed).toEqual(['c', 'b'])
  })
  it('unsplits when a pane empties', () => {
    const d = splitView(single(['ticket', 'plan']), 'plan', 'right')
    const e = closeView(d, 'plan')
    expect(e.panes).toEqual([{ tabs: ['ticket'], active: 'ticket' }])
    expect(e.focus).toBe(0)
  })
  it('won’t close the last tab, even when split', () => {
    const d = splitView(single(['ticket', 'plan']), 'plan', 'right')
    expect(closable(closeView(d, 'ticket'), 'plan')).toBe(false)
  })
})

describe('reopen (⌘⇧T)', () => {
  it('reopens the last closed, then the one before', () => {
    let d = single(['a', 'b', 'c'])
    d = closeView(closeView(d, 'b'), 'c')
    d = reopenView(d)
    expect(openViews(d)).toContain('c')
    expect(openViews(d)).not.toContain('b')
    d = reopenView(d)
    expect(openViews(d)).toContain('b')
    expect(reopenView(d)).toEqual(d)
  })
  it('skips a view that no longer exists', () => {
    const d = closeView(closeView(single(['a', 'b', 'view:3']), 'b'), 'view:3')
    const e = reopenView(d, (v) => v !== 'view:3')
    expect(openViews(e)).toContain('b')
  })
})

describe('reorder by dragging', () => {
  it('moves a tab within its pane', () => {
    const d = moveView(single(['a', 'b', 'c']), 'a', 0, 2)
    expect(d.panes[0].tabs).toEqual(['b', 'c', 'a'])
    expect(d.panes[0].active).toBe('a')
  })
  it('moves a tab to the other pane, at the chosen position', () => {
    const d = splitView(single(['a', 'b', 'c']), 'c', 'right')
    const e = moveView(d, 'a', 1, 0)
    expect(e.panes[0].tabs).toEqual(['b'])
    expect(e.panes[1].tabs).toEqual(['a', 'c'])
    expect(e.focus).toBe(1)
  })
  it('closes the pane left empty, and follows the focus', () => {
    const d = splitView(single(['a', 'b']), 'a', 'left')
    const e = moveView(d, 'a', 1, 0)
    expect(e.panes).toEqual([{ tabs: ['a', 'b'], active: 'a' }])
    expect(e.focus).toBe(0)
  })
})

describe('split', () => {
  it('splits above or below: the two panes stacked, the first on top', () => {
    const d = splitView(initialLayout(), 'plan', 'bottom')
    expect(d.axis).toBe('vertical')
    expect(d.panes.map((g) => g.tabs)).toEqual([['ticket', 'changes'], ['plan']])
    const back = splitView(d, 'plan', 'left')
    expect(back.axis).toBeUndefined()
  })
  it('puts the view in a new pane on the chosen side', () => {
    const d = splitView(single(['a', 'b', 'c'], 'b'), 'b', 'right')
    expect(d.panes).toEqual([
      { tabs: ['a', 'c'], active: 'c' },
      { tabs: ['b'], active: 'b' },
    ])
    const g = splitView(single(['a', 'b', 'c'], 'a'), 'c', 'left')
    expect(g.panes[0]).toEqual({ tabs: ['c'], active: 'c' })
    expect(g.panes[1].active).toBe('a')
    expect(g.focus).toBe(0)
  })
  it('doesn’t split a lone tab', () => {
    const d = single(['a'])
    expect(splitView(d, 'a', 'right')).toBe(d)
  })
  it('opens a closed view on that side', () => {
    const d = splitView(single(['a']), 'plan', 'right')
    expect(d.panes).toEqual([
      { tabs: ['a'], active: 'a' },
      { tabs: ['plan'], active: 'plan' },
    ])
  })
  it('when already split, moves the view to the target pane', () => {
    const d = splitView(single(['a', 'b', 'c']), 'c', 'right')
    const e = splitView(d, 'a', 'right')
    expect(e.panes[1].tabs).toEqual(['c', 'a'])
  })
  it('⌘\\ splits the active tab to the right, then merges everything back', () => {
    const d = toggleSplit(single(['a', 'b', 'c'], 'b'))
    expect(d.panes.map((g) => g.tabs)).toEqual([['a', 'c'], ['b']])
    const e = toggleSplit(d)
    expect(e.panes).toEqual([{ tabs: ['a', 'c', 'b'], active: 'b' }])
  })
  it('keeps both panes at a reasonable width', () => {
    expect(resizePanes(initialLayout(), 95).size).toBe(80)
    expect(resizePanes(initialLayout(), 5).size).toBe(20)
  })
})

describe('views that appear on their own', () => {
  it('open once without coming to the front', () => {
    const d = autoOpen(single(['ticket']), 'view:4')
    expect(d.panes[0]).toEqual({ tabs: ['ticket', 'view:4'], active: 'ticket' })
  })
  it('don’t come back once closed', () => {
    const d = closeView(autoOpen(single(['ticket']), 'view:4'), 'view:4')
    expect(openViews(autoOpen(d, 'view:4'))).toEqual(['ticket'])
  })
  it('come to the front when asked', () => {
    expect(visible(autoOpen(single(['ticket']), 'demo', true), 'demo')).toBe(true)
  })
})

describe('save and read back', () => {
  it('reads back what it wrote', () => {
    const d = activatePane(splitView(single(['a', 'b']), 'b', 'right'), 0)
    expect(readLayout(JSON.stringify(d))).toEqual(d)
  })
  it('returns the initial layout for anything unreadable', () => {
    expect(readLayout('{pas du json')).toEqual(initialLayout())
    // The Fichiers tab is gone: a layout saved with it reopens without it.
    expect(readLayout(JSON.stringify({ panes: [{ tabs: ['ticket', 'files'], active: 'files' }] })).panes).toEqual([{ tabs: ['ticket'], active: 'ticket' }])
    expect(readLayout(null)).toEqual(initialLayout())
    expect(readLayout('{"groupes":[]}')).toEqual(initialLayout())
  })
  it('repairs a broken layout: duplicates, missing active', () => {
    const d = readLayout(JSON.stringify({ panes: [{ tabs: ['a', 'a', 'b'], active: 'z' }, { tabs: ['b'] }], focus: 4 }))
    expect(d.panes).toEqual([{ tabs: ['a', 'b'], active: 'a' }])
    expect(d.focus).toBe(0)
  })
  it('forgets deleted previews, never the ticket', () => {
    const d = pruneViews(single(['ticket', 'view:1', 'view:2'], 'view:1'), (v) => v !== 'view:1')
    expect(d.panes[0]).toEqual({ tabs: ['ticket', 'view:2'], active: 'ticket' })
    expect(pruneViews(single(['view:1']), () => false).panes[0].tabs).toEqual(['ticket'])
  })
})

describe('place', () => {
  it('opens a closed view at the chosen position', () => {
    const d = placeView(single(['a', 'b']), 'plan', 0, 1)
    expect(d.panes[0]).toEqual({ tabs: ['a', 'plan', 'b'], active: 'plan' })
  })
  it('moves an already open view', () => {
    const d = placeView(single(['a', 'b', 'c']), 'c', 0, 0)
    expect(d.panes[0].tabs).toEqual(['c', 'a', 'b'])
  })
})

describe('the right-click menu', () => {
  const twoPanes = (): Layout => ({
    ...single(['ticket', 'plan']),
    panes: [
      { tabs: ['ticket', 'plan'], active: 'ticket' },
      { tabs: ['changes', 'files'], active: 'changes' },
    ],
  })

  it('closes the pane’s other tabs, and brings this one forward', () => {
    const d = closeNeighbors(single(['ticket', 'plan', 'changes'], 'ticket'), 'plan', 'others')
    expect(d.panes).toEqual([{ tabs: ['plan'], active: 'plan' }])
    expect(d.closed).toEqual(['ticket', 'changes'])
  })

  it('closes only to the right or to the left', () => {
    const base = single(['ticket', 'plan', 'changes', 'files'], 'files')
    expect(openViews(closeNeighbors(base, 'plan', 'right'))).toEqual(['ticket', 'plan'])
    expect(openViews(closeNeighbors(base, 'changes', 'left'))).toEqual(['changes', 'files'])
  })

  it('leaves the other pane alone', () => {
    const d = closeNeighbors(twoPanes(), 'plan', 'others')
    expect(d.panes).toEqual([
      { tabs: ['plan'], active: 'plan' },
      { tabs: ['changes', 'files'], active: 'changes' },
    ])
  })

  it('does nothing when there is nothing to close', () => {
    const base = single(['ticket', 'plan'])
    expect(neighbors(base, 'plan', 'right')).toEqual([])
    expect(closeNeighbors(base, 'plan', 'right')).toBe(base)
  })

  it('moves a tab to the end of the other pane', () => {
    const d = moveToOtherPane(twoPanes(), 'plan')
    expect(d.panes[0].tabs).toEqual(['ticket'])
    expect(d.panes[1]).toEqual({ tabs: ['changes', 'files', 'plan'], active: 'plan' })
    expect(d.focus).toBe(1)
  })

  it('unsplits if the pane it left empties', () => {
    const base = twoPanes()
    const d = moveToOtherPane(moveToOtherPane(base, 'plan'), 'ticket')
    expect(d.panes).toHaveLength(1)
    expect(d.panes[0].tabs).toEqual(['changes', 'files', 'plan', 'ticket'])
  })

  it('moves nothing without a split', () => {
    const base = single(['ticket', 'plan'])
    expect(moveToOtherPane(base, 'plan')).toBe(base)
  })
})

describe('a layout saved by an older version', () => {
  it('drops the old workflows’ journal', () => {
    const d = readLayout(JSON.stringify({ panes: [{ tabs: ['ticket', 'journal', 'plan'], active: 'plan' }], known: ['journal'] }))
    expect(d.panes[0].tabs).toEqual(['ticket', 'plan'])
    expect(d.known).toEqual([])
  })
})
