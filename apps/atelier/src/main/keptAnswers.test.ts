import { describe, expect, it, beforeEach, vi } from 'vitest'
import { mkdtempSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import * as draft from './draft'
import { deliverKeptAnswers, startKeptDelivery, type KeptDeps } from './keptAnswers'
import { keptAnswersIn } from '../shared/keptAsk'
import { FROM_JARVIS } from '../shared/chat'

const ask = (folder: string, qid: string, session: string, question: string, later = true): void =>
  writeFileSync(
    join(draft.folderOf(folder), `ask-${qid}.json`),
    JSON.stringify({ session_id: session, tool_name: 'ask', tool_input: { questions: [{ header: 'Q', question }] }, ...(later ? { later: true } : {}) }),
  )

/** The real files (main/draft.ts), and a session that takes or refuses what it's handed. */
function setup(accept: (session: string) => boolean = () => true) {
  const sent: { folder: string; session: string; text: string }[] = []
  const deps: KeptDeps = {
    folders: draft.folders,
    answered: draft.answeredKeptAsks,
    drop: draft.dropAsk,
    deliver: async (folder, session, text) => {
      if (!accept(session)) return false
      sent.push({ folder, session, text })
      return true
    },
  }
  return { sent, deps }
}

describe('a kept question’s answer goes back to its session', () => {
  beforeEach(() => {
    draft.init(mkdtempSync(join(tmpdir(), 'atelier-kept-')))
    draft.create('mission-a')
    draft.create('other')
  })

  it('waits for the person: nothing goes while the card is unanswered', async () => {
    ask('mission-a', 'q1', 'brain', 'On livre ?')
    const { sent, deps } = setup()
    expect(await deliverKeptAnswers(deps)).toBe(0)
    expect(sent).toEqual([])
    expect(existsSync(join(draft.folderOf('mission-a'), 'ask-q1.json'))).toBe(true)
  })

  it('brings each session its answers in one message, marked as Jarvis’s, then drops the questions', async () => {
    ask('mission-a', 'q1', 'brain', 'On livre ?')
    ask('mission-a', 'q2', 'brain', 'Quel nom ?')
    draft.replyAsk('mission-a', 'q1', 'Q — On livre ?\nRéponse : Oui')
    draft.replyAsk('mission-a', 'q2', 'Q — Quel nom ?\nRéponse : Ritmo')
    const { sent, deps } = setup()
    expect(await deliverKeptAnswers(deps)).toBe(2)
    expect(sent).toHaveLength(1)
    expect(sent[0]).toMatchObject({ folder: 'mission-a', session: 'brain' })
    expect(sent[0].text.startsWith(FROM_JARVIS)).toBe(true)
    expect(keptAnswersIn(sent[0].text)).toEqual([
      { qid: 'q1', answer: 'Q — On livre ?\nRéponse : Oui' },
      { qid: 'q2', answer: 'Q — Quel nom ?\nRéponse : Ritmo' },
    ])
    expect(draft.answeredKeptAsks('mission-a')).toEqual([])
    expect(existsSync(join(draft.folderOf('mission-a'), 'ask-q1.json'))).toBe(false)
    // Told once.
    expect(await deliverKeptAnswers(deps)).toBe(0)
  })

  it('leaves a blocking question to the call that waits on it', async () => {
    ask('mission-a', 'q1', 'brain', 'On livre ?', false)
    draft.replyAsk('mission-a', 'q1', 'Oui')
    const { sent, deps } = setup()
    expect(await deliverKeptAnswers(deps)).toBe(0)
    expect(sent).toEqual([])
    expect(existsSync(join(draft.folderOf('mission-a'), 'ask-q1.reply'))).toBe(true)
  })

  it('keeps an answer its session could not take, and gives it at the next pass — after a restart too', async () => {
    ask('mission-a', 'q1', 'brain', 'On livre ?')
    draft.replyAsk('mission-a', 'q1', 'Oui')
    const refused = setup(() => false)
    expect(await deliverKeptAnswers(refused.deps)).toBe(0)
    // Jarvis restarts: its sweep keeps the kept question and its answer.
    draft.sweepAsks()
    const { sent, deps } = setup()
    expect(await deliverKeptAnswers(deps)).toBe(1)
    expect(sent[0].session).toBe('brain')
  })

  it('a delivery that throws keeps the answer', async () => {
    ask('mission-a', 'q1', 'brain', 'On livre ?')
    draft.replyAsk('mission-a', 'q1', 'Oui')
    const { deps } = setup()
    expect(await deliverKeptAnswers({ ...deps, deliver: async () => Promise.reject(new Error('boom')) })).toBe(0)
    expect(draft.answeredKeptAsks('mission-a')).toHaveLength(1)
  })

  it('one message per session, folder by folder', async () => {
    ask('mission-a', 'q1', 'brain', 'On livre ?')
    ask('other', 'q2', 'talk', 'Quel nom ?')
    draft.replyAsk('mission-a', 'q1', 'Oui')
    draft.replyAsk('other', 'q2', 'Ritmo')
    const { sent, deps } = setup()
    await deliverKeptAnswers(deps)
    expect(sent.map((x) => [x.folder, x.session])).toEqual([
      ['mission-a', 'brain'],
      ['other', 'talk'],
    ])
  })

  it('never runs two passes at once', async () => {
    vi.useFakeTimers()
    try {
      ask('mission-a', 'q1', 'brain', 'On livre ?')
      draft.replyAsk('mission-a', 'q1', 'Oui')
      let release = (): void => undefined
      const deliver = vi.fn(() => new Promise<boolean>((f) => (release = () => f(true))))
      const stop = startKeptDelivery({ ...setup().deps, deliver }, 100)
      await vi.advanceTimersByTimeAsync(500)
      expect(deliver).toHaveBeenCalledTimes(1)
      release()
      await vi.advanceTimersByTimeAsync(500)
      expect(deliver).toHaveBeenCalledTimes(1)
      stop()
    } finally {
      vi.useRealTimers()
    }
  })
})
