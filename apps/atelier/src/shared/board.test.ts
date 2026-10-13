import { describe, expect, it } from 'vitest'
import { boardStateOf, lifeBoardState } from './board.js'

const alive = { hasSession: true, ended: false, alive: true, busy: false, subagents: 0, started: true, question: false, workDone: false }

describe('boardStateOf', () => {
  it('without a workflow session, the ticket is to do — raw included', () => {
    expect(boardStateOf({ ...alive, hasSession: false })).toBe('todo')
  })

  it('an unanswered question: the ticket waits on you, even mid-turn', () => {
    expect(boardStateOf({ ...alive, busy: true, question: true })).toBe('waitingOnYou')
  })

  it('a live session that is answering: in progress', () => {
    expect(boardStateOf({ ...alive, busy: true })).toBe('inProgress')
  })

  it('a live session that has handed back: it waits on you', () => {
    expect(boardStateOf(alive)).toBe('waitingOnYou')
  })

  it('a session just born that has not answered yet: in progress', () => {
    expect(boardStateOf({ ...alive, started: false })).toBe('inProgress')
  })

  it('an ended session: to review', () => {
    expect(boardStateOf({ ...alive, alive: false, ended: true })).toBe('toReview')
  })

  it('the workflow finished all its tasks and hands back: to review', () => {
    expect(boardStateOf({ ...alive, workDone: true })).toBe('toReview')
  })

  it('all tasks done but still answering: in progress', () => {
    expect(boardStateOf({ ...alive, workDone: true, busy: true })).toBe('inProgress')
  })

  it('all tasks done but a question pending: it waits on you', () => {
    expect(boardStateOf({ ...alive, workDone: true, question: true })).toBe('waitingOnYou')
  })

  it('alive, idle, but a subagent is working: in progress', () => {
    expect(boardStateOf({ ...alive, subagents: 1 })).toBe('inProgress')
  })

  it('all tasks marked done but a subagent still working: in progress', () => {
    expect(boardStateOf({ ...alive, workDone: true, subagents: 1 })).toBe('inProgress')
  })

  it('an active subagent does not hide a question', () => {
    expect(boardStateOf({ ...alive, subagents: 2, question: true })).toBe('waitingOnYou')
  })

  it('a subagent marked active in a session with a dead terminal: it waits on you', () => {
    expect(boardStateOf({ ...alive, alive: false, subagents: 1 })).toBe('waitingOnYou')
  })

  it('an open session whose terminal is dead is paused: it waits on you', () => {
    expect(boardStateOf({ ...alive, alive: false })).toBe('waitingOnYou')
  })
})

describe('boardStateOf, with the demo (decision 015)', () => {
  const finished = { ...alive, workDone: true }
  it('finished code is no longer enough: an upcoming demo keeps the ticket in progress', () => {
    expect(boardStateOf({ ...finished, demo: { state: 'upcoming' } })).toBe('inProgress')
  })
  it('demo queued or running: in progress, even if the workflow has handed back', () => {
    expect(boardStateOf({ ...finished, demo: { state: 'queued' } })).toBe('inProgress')
    expect(boardStateOf({ ...alive, demo: { state: 'running' } })).toBe('inProgress')
  })
  it('"to review" only once the demo has passed', () => {
    expect(boardStateOf({ ...finished, demo: { state: 'passed' } })).toBe('toReview')
    expect(boardStateOf({ ...alive, alive: false, ended: true, demo: { state: 'passed' } })).toBe('toReview')
  })
  it('demo blocked, or failed twice: it waits on you', () => {
    expect(boardStateOf({ ...finished, demo: { state: 'waitingOnYou' } })).toBe('waitingOnYou')
  })
  it('demo session idle without reporting everything: it waits on you', () => {
    expect(boardStateOf({ ...finished, demo: { state: 'idle' } })).toBe('waitingOnYou')
  })
  it('back to code: in progress, whether or not the workflow has resumed', () => {
    expect(boardStateOf({ ...finished, demo: { state: 'backToCode' } })).toBe('inProgress')
    expect(boardStateOf({ ...alive, busy: true, demo: { state: 'backToCode' } })).toBe('inProgress')
  })
  it('a question from the demo comes before everything', () => {
    expect(boardStateOf({ ...finished, question: true, demo: { state: 'running' } })).toBe('waitingOnYou')
  })
  it('the workflow working again after a passed demo: in progress', () => {
    expect(boardStateOf({ ...alive, busy: true, demo: { state: 'passed' } })).toBe('inProgress')
  })
  it('a ticket without a demo reads as before', () => {
    expect(boardStateOf({ ...finished, demo: { state: 'none' } })).toBe('toReview')
  })
})

describe('lifeBoardState: a ticket carried by jarvis:ticket says where it is', () => {
  it('the declared state gives the column; a question waits on you first', () => {
    expect(lifeBoardState('', false)).toBe('inProgress')
    expect(lifeBoardState('working', false)).toBe('inProgress')
    expect(lifeBoardState('to_test', false)).toBe('toReview')
    expect(lifeBoardState('ready', false)).toBe('toReview')
    expect(lifeBoardState('waiting', false)).toBe('waitingOnYou')
    expect(lifeBoardState('to_test', true)).toBe('waitingOnYou')
  })
})
