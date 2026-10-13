import { describe, expect, it } from 'vitest'
import type { ThreadEvent } from './thread.js'
import { structureChapters } from './readable.js'
import { fillByPhase, phaseAt } from './phases.js'

const at = (m: number): string => `2026-10-13T10:${String(m).padStart(2, '0')}:00.000Z`
const skill = (m: number, s: string): ThreadEvent => ({ at: at(m), agent: 'main', kind: 'skill', text: `jarvis:${s}` })
const chapters = structureChapters([skill(1, 'plan'), skill(10, 'implement'), skill(20, 'review'), skill(30, 'implement')], {
  stageLabels: { plan: 'Plan', implement: 'Code', review: 'Relecture' },
})

describe('phaseAt', () => {
  it('the phase of the chapter running then; the first one before any', () => {
    expect([phaseAt(chapters, at(0)), phaseAt(chapters, at(10)), phaseAt(chapters, at(25)), phaseAt(chapters, at(40))]).toEqual([
      'Plan',
      'Code',
      'Relecture',
      'Code',
    ])
  })
})

describe('fillByPhase', () => {
  it('the first turn is the baseline; each increase goes to the phase of its turn', () => {
    const points = [
      { at: at(1), filled: 20_000 },
      { at: at(5), filled: 30_000 },
      { at: at(12), filled: 50_000 },
      { at: at(22), filled: 55_000 },
      { at: at(35), filled: 60_000 },
    ]
    expect(fillByPhase(points, chapters)).toEqual([
      { step: 'baseline', tokens: 20_000 },
      { step: 'plan', tokens: 10_000 },
      { step: 'implement', tokens: 25_000 },
      { step: 'review', tokens: 5_000 },
    ])
  })

  it('a compaction shrinks every share alike, then the next increases count again', () => {
    const points = [
      { at: at(1), filled: 20_000 },
      { at: at(5), filled: 60_000 },
      { at: at(12), filled: 100_000 },
      { at: at(13), filled: 50_000 }, // compacted: half of everything is left
      { at: at(22), filled: 60_000 },
    ]
    const shares = fillByPhase(points, chapters)
    expect(shares).toEqual([
      { step: 'baseline', tokens: 10_000 },
      { step: 'plan', tokens: 20_000 },
      { step: 'implement', tokens: 20_000 },
      { step: 'review', tokens: 10_000 },
    ])
    expect(shares.reduce((n, s) => n + s.tokens, 0)).toBe(60_000)
  })

  it('nothing read, nothing shown', () => {
    expect(fillByPhase([], chapters)).toEqual([])
  })
})
