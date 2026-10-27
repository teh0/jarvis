import { describe, expect, it } from 'vitest'
import { chartOf, ticksOf } from './chart'

describe('a chart the AI writes', () => {
  it('reads its spec, bars by default, at most eight series, odd values as gaps', () => {
    const c = chartOf(JSON.stringify({ x: ['a', 'b'], series: Array.from({ length: 10 }, (_, k) => ({ name: `s${k}`, data: [1, 'x'] })) }))
    expect(c?.type).toBe('bar')
    expect(c?.series).toHaveLength(8)
    expect(c?.series[0].data).toEqual([1, null])
  })

  it('is no chart while it is being written, or without series', () => {
    expect(chartOf('{"type":"line","x":[1,2],"ser')).toBeNull()
    expect(chartOf('{"x":[1],"series":[]}')).toBeNull()
  })

  it('rules round ticks from zero', () => {
    expect(ticksOf(0, 22)).toEqual([0, 5, 10, 15, 20, 25])
    expect(ticksOf(-3, 8)).toEqual([-5, 0, 5, 10])
    expect(ticksOf(14, 100)).toEqual([0, 20, 40, 60, 80, 100])
    expect(ticksOf(0, 2, true)).toEqual([0, 1, 2])
  })
})
