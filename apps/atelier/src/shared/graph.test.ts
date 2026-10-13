import { describe, expect, it } from 'vitest'
import type { ThreadEvent } from './thread.js'
import { structureChapters } from './readable.js'
import { buildGraph, type GraphRow } from './graph.js'

const at = (m: number): string => `2026-10-13T10:${String(m).padStart(2, '0')}:00.000Z`
const STAGES = { plan: 'Plan', implement: 'Code', review: 'Relecture' }

const skill = (m: number, s: string): ThreadEvent => ({ at: at(m), agent: 'main', kind: 'skill', text: `jarvis:${s}` })
const commit = (m: number, agent = 'main'): ThreadEvent => ({ at: at(m), agent, kind: 'commit', text: `abc${m} feat`, hash: `abc${m}` })
const launched = (m: number, agent: string): ThreadEvent => ({ at: at(m), agent, kind: 'launched', text: '', description: agent })
const finished = (m: number, agent: string): ThreadEvent => ({ at: at(m), agent, kind: 'finished', text: '' })

/** A row, read short: what it is, where its dot sits, how its branch leaves or comes back. */
const short = (r: GraphRow): string => {
  const what = r.item.kind === 'event' ? `${r.item.event.kind}:${r.item.event.agent}` : `${r.item.kind}:${r.item.title}`
  return [what, `@${r.lane}`, r.fork ? `fork ${r.fork.from}→${r.fork.to}` : '', r.merge ? `merge ${r.merge.from}→${r.merge.to}` : '']
    .filter(Boolean)
    .join(' ')
}

describe('buildGraph', () => {
  const events = [
    skill(1, 'plan'),
    commit(2),
    skill(3, 'implement'),
    launched(4, 'implement·1'),
    launched(5, 'implement·2'),
    finished(6, 'implement·1'),
    finished(7, 'implement·2'),
    skill(8, 'review'),
    commit(9),
  ]
  const chapters = structureChapters(events, { stageLabels: STAGES })

  it('each chapter leaves the trunk and comes back; subagents leave their chapter side by side', () => {
    const g = buildGraph(events, chapters)
    expect(g.rows.map(short)).toEqual([
      'close:Relecture @1 merge 1→0',
      'commit:main @1',
      'open:Relecture @1 fork 0→1',
      'close:Code @1 merge 1→0',
      'finished:implement·2 @3 merge 3→1',
      'finished:implement·1 @2 merge 2→1',
      'launched:implement·2 @3 fork 1→3',
      'launched:implement·1 @2 fork 1→2',
      'open:Code @1 fork 0→1',
      'close:Plan @1 merge 1→0',
      'commit:main @1',
      'open:Plan @1 fork 0→1',
    ])
    expect(g.lanes).toBe(4)
    // The colour is the phase's; a subagent takes its chapter's.
    expect(g.rows.map((r) => r.color)).toEqual(['review', 'review', 'review', 'implement', 'implement', 'implement', 'implement', 'implement', 'implement', 'plan', 'plan', 'plan'])
  })

  it('lanes cross the rows between a branch’s ends; the trunk always does', () => {
    const g = buildGraph(events, chapters)
    const lanes = (i: number): number[] => g.rows[i].through.map((x) => x.lane)
    expect(lanes(6)).toEqual([0, 1, 2]) // implement·2 leaves: Code and implement·1 go on
    expect(lanes(1)).toEqual([0])
    expect(g.rows[1]).toMatchObject({ up: true, down: true })
    expect(g.rows[0]).toMatchObject({ up: false, down: true })
    expect(g.rows[11]).toMatchObject({ up: true, down: false })
  })

  it('what still works stays open to the top', () => {
    const running = events.slice(0, 6)
    const g = buildGraph(running, structureChapters(running, { stageLabels: STAGES }))
    expect(g.rows.map(short)).toEqual([
      'finished:implement·1 @2 merge 2→1',
      'launched:implement·2 @3 fork 1→3',
      'launched:implement·1 @2 fork 1→2',
      'open:Code @1 fork 0→1',
      'close:Plan @1 merge 1→0',
      'commit:main @1',
      'open:Plan @1 fork 0→1',
    ])
    expect(g.rows[0].through.map((x) => x.lane)).toEqual([0, 1, 3])
  })

  it('a phase filter keeps only its chapters and their subagents', () => {
    const g = buildGraph(events, chapters, { phase: 'Code' })
    expect(g.rows.map(short)).toEqual([
      'close:Code @1 merge 1→0',
      'finished:implement·2 @3 merge 3→1',
      'finished:implement·1 @2 merge 2→1',
      'launched:implement·2 @3 fork 1→3',
      'launched:implement·1 @2 fork 1→2',
      'open:Code @1 fork 0→1',
    ])
  })

  it('a second pass says so; a cut list keeps the newest rows', () => {
    const again = [...events, skill(10, 'review')]
    const g = buildGraph(again, structureChapters(again, { stageLabels: STAGES }), { limit: 3 })
    expect(g.rows.map(short)).toEqual(['close:Relecture ⟳2 @1 merge 1→0', 'open:Relecture ⟳2 @1 fork 0→1', 'close:Relecture @1 merge 1→0'])
  })

  it('a subagent back after its chapter handed back rejoins the trunk', () => {
    const late = [skill(1, 'implement'), launched(2, 'implement·1'), skill(3, 'review'), finished(4, 'implement·1')]
    const g = buildGraph(late, structureChapters(late, { stageLabels: STAGES }))
    expect(g.rows.map(short)).toEqual([
      'finished:implement·1 @2 merge 2→0',
      'close:Relecture @1 merge 1→0',
      'open:Relecture @1 fork 0→1',
      'close:Code @1 merge 1→0',
      'launched:implement·1 @2 fork 1→2',
      'open:Code @1 fork 0→1',
    ])
  })
})
