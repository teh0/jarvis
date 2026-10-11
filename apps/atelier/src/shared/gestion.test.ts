import { describe, expect, it } from 'vitest'
import { boardStateOf } from './gestion.js'

const alive = { hasSession: true, ended: false, alive: true, busy: false, subagents: 0, started: true, question: false, workDone: false }

describe('boardStateOf', () => {
  it('without a workflow session, the ticket is to do — raw included', () => {
    expect(boardStateOf({ ...alive, hasSession: false })).toBe('a_faire')
  })

  it('an unanswered question: the ticket waits on you, even mid-turn', () => {
    expect(boardStateOf({ ...alive, busy: true, question: true })).toBe('t_attend')
  })

  it('a live session that is answering: in progress', () => {
    expect(boardStateOf({ ...alive, busy: true })).toBe('en_cours')
  })

  it('a live session that has handed back: it waits on you', () => {
    expect(boardStateOf(alive)).toBe('t_attend')
  })

  it('a session just born that has not answered yet: in progress', () => {
    expect(boardStateOf({ ...alive, started: false })).toBe('en_cours')
  })

  it('an ended session: to review', () => {
    expect(boardStateOf({ ...alive, alive: false, ended: true })).toBe('a_verifier')
  })

  it('the workflow finished all its tasks and hands back: to review', () => {
    expect(boardStateOf({ ...alive, workDone: true })).toBe('a_verifier')
  })

  it('all tasks done but still answering: in progress', () => {
    expect(boardStateOf({ ...alive, workDone: true, busy: true })).toBe('en_cours')
  })

  it('all tasks done but a question pending: it waits on you', () => {
    expect(boardStateOf({ ...alive, workDone: true, question: true })).toBe('t_attend')
  })

  it('alive, idle, but a subagent is working: in progress', () => {
    expect(boardStateOf({ ...alive, subagents: 1 })).toBe('en_cours')
  })

  it('all tasks marked done but a subagent still working: in progress', () => {
    expect(boardStateOf({ ...alive, workDone: true, subagents: 1 })).toBe('en_cours')
  })

  it('an active subagent does not hide a question', () => {
    expect(boardStateOf({ ...alive, subagents: 2, question: true })).toBe('t_attend')
  })

  it('a subagent marked active in a session with a dead terminal: it waits on you', () => {
    expect(boardStateOf({ ...alive, alive: false, subagents: 1 })).toBe('t_attend')
  })

  it('an open session whose terminal is dead is paused: it waits on you', () => {
    expect(boardStateOf({ ...alive, alive: false })).toBe('t_attend')
  })
})

describe('boardStateOf, with the demo (decision 015)', () => {
  const finished = { ...alive, workDone: true }
  it('finished code is no longer enough: an upcoming demo keeps the ticket in progress', () => {
    expect(boardStateOf({ ...finished, demo: { state: 'a_venir' } })).toBe('en_cours')
  })
  it('demo queued or running: in progress, even if the workflow has handed back', () => {
    expect(boardStateOf({ ...finished, demo: { state: 'en_file' } })).toBe('en_cours')
    expect(boardStateOf({ ...alive, demo: { state: 'en_cours' } })).toBe('en_cours')
  })
  it('"to review" only once the demo has passed', () => {
    expect(boardStateOf({ ...finished, demo: { state: 'passee' } })).toBe('a_verifier')
    expect(boardStateOf({ ...alive, alive: false, ended: true, demo: { state: 'passee' } })).toBe('a_verifier')
  })
  it('demo blocked, or failed twice: it waits on you', () => {
    expect(boardStateOf({ ...finished, demo: { state: 't_attend' } })).toBe('t_attend')
  })
  it('demo session idle without reporting everything: it waits on you', () => {
    expect(boardStateOf({ ...finished, demo: { state: 'au_repos' } })).toBe('t_attend')
  })
  it('back to code: in progress, whether or not the workflow has resumed', () => {
    expect(boardStateOf({ ...finished, demo: { state: 'retour_code' } })).toBe('en_cours')
    expect(boardStateOf({ ...alive, busy: true, demo: { state: 'retour_code' } })).toBe('en_cours')
  })
  it('a question from the demo comes before everything', () => {
    expect(boardStateOf({ ...finished, question: true, demo: { state: 'en_cours' } })).toBe('t_attend')
  })
  it('the workflow working again after a passed demo: in progress', () => {
    expect(boardStateOf({ ...alive, busy: true, demo: { state: 'passee' } })).toBe('en_cours')
  })
  it('a ticket without a demo reads as before', () => {
    expect(boardStateOf({ ...finished, demo: { state: 'aucune' } })).toBe('a_verifier')
  })
})
