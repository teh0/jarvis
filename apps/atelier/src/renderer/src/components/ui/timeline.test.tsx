// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import { Timeline, TimelineDay, TimelineItem, withDays } from './timeline'
import { FlagFill, GavelFill } from './icons'

afterEach(cleanup)

describe('Timeline', () => {
  it('opens each new day with its ring, never twice the same day, none for a moment without one', () => {
    const moments = [{ d: 'today', s: 'a' }, { d: 'today', s: 'b' }, { d: 'yesterday', s: 'c' }, { d: '', s: 'd' }]
    const { container } = render(
      <Timeline>
        {withDays(moments, (x) => x.d, (x) => (
          <TimelineItem key={x.s} kind={x.s}>
            {x.s}
          </TimelineItem>
        ))}
      </Timeline>,
    )
    expect([...container.querySelectorAll('li')].map((li) => `${li.getAttribute('data-slot')}:${li.textContent}`)).toEqual([
      'timeline-day:today',
      'timeline-item:a a',
      'timeline-item:b b',
      'timeline-day:yesterday',
      'timeline-item:c c',
      'timeline-item:d d',
    ])
  })

  it('draws a day and its moments down one spine, each tile in its tone, the words neutral', () => {
    const { container, getByText, getByRole } = render(
      <Timeline label="history">
        <TimelineDay>today</TimelineDay>
        <TimelineItem icon={GavelFill} tone="accent" kind="decision" time="12:44">
          kept beside the gauge
        </TimelineItem>
        <TimelineItem icon={FlagFill} tone="success" kind="shipped" time="11:12" milestone>
          BAS-1
        </TimelineItem>
      </Timeline>,
    )
    expect(getByRole('list', { name: 'history' })).toBeTruthy()
    expect(getByText('today').className).toContain('heading-sm')
    const items = container.querySelectorAll('[data-slot=timeline-item]')
    expect(items).toHaveLength(2)
    // The tone colours the tile alone; who or what reads in the strong ink.
    expect(getByText('decision').className).toContain('text-strong')
    expect(items[0].querySelector('[data-slot=timeline-tile]')?.className).toContain('text-accent-text')
    expect(items[0].querySelector('[data-slot=timeline-tile]')?.className).toContain('size-5')
    // A milestone: the larger tile with its halo, its sentence a step heavier.
    expect(items[1].getAttribute('data-milestone')).toBe('true')
    expect(items[1].querySelector('[data-slot=timeline-tile]')?.className).toContain('ring-current/40')
    expect(getByText('BAS-1').className).toContain('font-medium')
    expect(container.querySelector('time')?.textContent).toBe('12:44')
  })

  it('breathes only when live and slides in only when fresh', () => {
    const { container, rerender } = render(
      <Timeline>
        <TimelineItem icon={GavelFill} kind="decision">
          said
        </TimelineItem>
      </Timeline>,
    )
    expect(container.innerHTML).not.toContain('animate-pulse')
    expect(container.innerHTML).not.toContain('anim-arrive')
    rerender(
      <Timeline>
        <TimelineItem icon={GavelFill} kind="decision" live fresh>
          said
        </TimelineItem>
      </Timeline>,
    )
    expect(container.innerHTML).toContain('motion-safe:animate-pulse')
    expect(container.innerHTML).toContain('anim-arrive')
  })

  it("takes a face for its tile, a fact at its right, and opens on a click", () => {
    let opened = 0
    const { container, getByText, getByRole } = render(
      <Timeline>
        <TimelineItem node={<span data-testid="face">E</span>} kind="Enquêteur" time="14:02" trailing="2 min" onClick={() => (opened += 1)} title="open" live>
          APP-51 · Plan du ticket
        </TimelineItem>
      </Timeline>,
    )
    expect(container.querySelector('[data-slot=timeline-tile] [data-testid=face]')).toBeTruthy()
    // A face is the tile, square and unclipped: its frame reaches past it.
    const tile = container.querySelector('[data-slot=timeline-tile]') as HTMLElement
    expect(tile.className).not.toMatch(/rounded-full|overflow-hidden/)
    expect(getByText('2 min')).toBeTruthy()
    getByRole('button', { name: /APP-51/ }).click()
    expect(opened).toBe(1)
    expect(container.innerHTML).toContain('motion-safe:animate-pulse')
  })
})
