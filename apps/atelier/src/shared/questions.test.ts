import { describe, expect, it } from 'vitest'
import type { Ask } from './entities.js'
import { splitLiveAsks } from './questions.js'

const q = (qid: string, session: string): Ask => ({ qid, session, questions: [] })

describe('une question n’existe que tant que sa session tourne', () => {
  it('écarte les questions d’une session close, garde les autres', () => {
    const r = splitLiveAsks([q('a', 'morte'), q('b', 'vive'), q('c', 'morte')], new Set(['morte']))
    expect(r.live.map((x) => x.qid)).toEqual(['b'])
    expect(r.dead.map((x) => x.qid)).toEqual(['a', 'c'])
  })

  it('garde une question dont on ne connaît pas la session', () => {
    expect(splitLiveAsks([q('a', '')], new Set([''])).live).toHaveLength(1)
  })

  it('ne touche à rien quand aucune session n’est close', () => {
    expect(splitLiveAsks([q('a', 's')], new Set()).dead).toEqual([])
  })
})
