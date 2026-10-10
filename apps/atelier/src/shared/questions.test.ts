import { describe, expect, it } from 'vitest'
import type { Ask } from './entities.js'
import { questionsVivantes } from './questions.js'

const q = (qid: string, session: string): Ask => ({ qid, session, questions: [] })

describe('une question n’existe que tant que sa session tourne', () => {
  it('écarte les questions d’une session close, garde les autres', () => {
    const r = questionsVivantes([q('a', 'morte'), q('b', 'vive'), q('c', 'morte')], new Set(['morte']))
    expect(r.vivantes.map((x) => x.qid)).toEqual(['b'])
    expect(r.mortes.map((x) => x.qid)).toEqual(['a', 'c'])
  })

  it('garde une question dont on ne connaît pas la session', () => {
    expect(questionsVivantes([q('a', '')], new Set([''])).vivantes).toHaveLength(1)
  })

  it('ne touche à rien quand aucune session n’est close', () => {
    expect(questionsVivantes([q('a', 's')], new Set()).mortes).toEqual([])
  })
})
