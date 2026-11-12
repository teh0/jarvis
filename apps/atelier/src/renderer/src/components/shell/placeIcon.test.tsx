// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import { PlaceIcon } from './placeIcon'
import type { Place } from './place'

afterEach(cleanup)

const drawn = (place: Place, mission = false): string => render(<PlaceIcon place={place} mission={mission} />).container.innerHTML

describe('a place’s icon', () => {
  it('is its page’s: a mission takes the missions’ rocket, a discussion the discussions’ bubble', () => {
    const p = '/p'
    expect(drawn({ kind: 'channel', project: p, session: 's' }, true)).toBe(drawn({ kind: 'list', project: p, of: 'missions' }))
    expect(drawn({ kind: 'channel', project: p, session: 's' })).toBe(drawn({ kind: 'list', project: p, of: 'discussions' }))
    expect(drawn({ kind: 'new', project: p, n: 1 })).toBe(drawn({ kind: 'list', project: p, of: 'discussions' }))
  })

  it('tells the kinds of page apart', () => {
    const p = '/p'
    const kinds: Place[] = [
      { kind: 'overview', project: p },
      { kind: 'design', project: p },
      { kind: 'list', project: p, of: 'missions' },
      { kind: 'list', project: p, of: 'discussions' },
      { kind: 'tool', project: p, tool: 'secrets' },
      { kind: 'home' },
    ]
    expect(new Set(kinds.map((k) => drawn(k))).size).toBe(kinds.length)
  })
})
