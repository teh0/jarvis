import { describe, expect, it } from 'vitest'
import type { ThreadEvent } from './thread.js'
import { structureChapters } from './readable.js'
import { phaseAt } from './phases.js'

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
