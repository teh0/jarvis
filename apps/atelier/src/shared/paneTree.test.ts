import { describe, expect, it } from 'vitest'
import { close, join, open, openTabs, panes, place, readTree, single, split, type Node } from './paneTree'

const shape = (n: Node): unknown => ('pane' in n ? n.pane.tabs : { [n.split.axis]: [shape(n.split.a), shape(n.split.b)] })

describe('paneTree', () => {
  it('splits into a 2 × 2 grid, one pane at a time', () => {
    let n = single(['tickets', 'live', 'note', 'feed'])
    n = split(n, 'note', panes(n)[0].id, 'right')
    n = split(n, 'live', panes(n)[0].id, 'bottom')
    n = split(n, 'feed', panes(n).find((p) => p.tabs.includes('note'))!.id, 'bottom')
    expect(shape(n)).toEqual({ horizontal: [{ vertical: [['tickets'], ['live']] }, { vertical: [['note'], ['feed']] }] })
    expect(panes(n)).toHaveLength(4)
  })

  it('folds a pane left empty: its neighbour takes its room', () => {
    let n = single(['tickets', 'live'])
    n = split(n, 'live', panes(n)[0].id, 'right')
    n = close(n, 'live')
    expect(shape(n)).toEqual(['tickets'])
  })

  it("moves a tab into another pane, the old one folding when it was its last", () => {
    let n = single(['tickets', 'live', 'note'])
    n = split(n, 'note', panes(n)[0].id, 'bottom')
    n = place(n, 'note', panes(n)[0].id, 0)
    expect(shape(n)).toEqual(['note', 'tickets', 'live'])
  })

  it("doesn't split a pane on its only tab", () => {
    const n = single(['tickets'])
    expect(split(n, 'tickets', panes(n)[0].id, 'right')).toBe(n)
  })

  it('joins everything back, and opens a view where it already is', () => {
    let n = single(['tickets', 'live'])
    n = split(n, 'live', panes(n)[0].id, 'right')
    expect(panes(open(n, 'live')).find((p) => p.tabs.includes('live'))!.active).toBe('live')
    expect(openTabs(join(n))).toEqual(['tickets', 'live'])
  })

  it('reads back a saved tree, a view it lacks joining the first pane', () => {
    const saved = JSON.stringify({ split: { axis: 'horizontal', size: 60, a: { pane: { id: 'x', tabs: ['tickets', 'gone'], active: 'tickets' } }, b: { pane: { id: 'y', tabs: ['note'], active: 'note' } } } })
    const n = readTree(saved, ['tickets', 'live', 'note'], () => single(['tickets']))
    expect(shape(n)).toEqual({ horizontal: [['tickets', 'live'], ['note']] })
  })

  it('leaves an optional view closed, and keeps it where it was saved', () => {
    const closed = JSON.stringify({ pane: { id: 'x', tabs: ['tickets'], active: 'tickets' } })
    expect(shape(readTree(closed, ['tickets', 'files'], () => single(['tickets']), ['files']))).toEqual(['tickets'])
    const open = JSON.stringify({ split: { axis: 'horizontal', size: 50, a: { pane: { id: 'x', tabs: ['tickets'], active: 'tickets' } }, b: { pane: { id: 'y', tabs: ['files'], active: 'files' } } } })
    expect(shape(readTree(open, ['tickets', 'files'], () => single(['tickets']), ['files']))).toEqual({ horizontal: [['tickets'], ['files']] })
  })
})
