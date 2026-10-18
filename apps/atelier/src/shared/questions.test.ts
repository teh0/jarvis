import { describe, expect, it } from 'vitest'
import type { Ask } from './entities.js'
import { splitLiveAsks } from './questions.js'

const q = (qid: string, session: string): Ask => ({ qid, session, questions: [] })

describe('a question only exists while its session is running', () => {
  it('drops the questions of a closed session, keeps the others', () => {
    const r = splitLiveAsks([q('a', 'morte'), q('b', 'vive'), q('c', 'morte')], new Set(['morte']))
    expect(r.live.map((x) => x.qid)).toEqual(['b'])
    expect(r.dead.map((x) => x.qid)).toEqual(['a', 'c'])
  })

  it('keeps a question whose session is unknown', () => {
    expect(splitLiveAsks([q('a', '')], new Set([''])).live).toHaveLength(1)
  })

  it('keeps a kept question, whose session ended on purpose', () => {
    expect(splitLiveAsks([{ ...q('a', 'morte'), later: true }], new Set(['morte'])).live).toHaveLength(1)
  })

  it('touches nothing when no session is closed', () => {
    expect(splitLiveAsks([q('a', 's')], new Set()).dead).toEqual([])
  })
})
