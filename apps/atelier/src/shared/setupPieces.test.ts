import { describe, expect, it } from 'vitest'
import { activityOf, currentPiece, readEntries, settled, PIECES, SETUP_PIECES } from './setupPieces'

describe('currentPiece', () => {
  it('is the draft being written, otherwise the first left to do', () => {
    expect(currentPiece(['done', 'draft', 'todo', 'todo', 'todo', 'todo', 'todo', 'todo'])).toBe(1)
    expect(currentPiece(['done', 'done', 'skip', 'todo', 'todo', 'todo', 'todo', 'todo'])).toBe(3)
    expect(currentPiece(['done', 'done', 'skip', 'done', 'done', 'skip', 'done', 'done'])).toBe(-1)
  })
})

describe('readEntries', () => {
  it('keeps the first level of what was read inside the folder', () => {
    expect(
      readEntries(['/w/basta/CLAUDE.md', '/w/basta/app/lib/main.dart', '/w/basta/app/pubspec.yaml', '/elsewhere/x', 'docs/adr/0001.md'], '/w/basta'),
    ).toEqual(['CLAUDE.md', 'app/', 'docs/'])
  })
})

describe('activityOf', () => {
  it('says a tool call as an action, paths relative to the folder', () => {
    expect(activityOf('1', 'Read', { file_path: '/w/basta/app/lib/main.dart' }, '/w/basta')).toEqual({ id: '1', verb: 'read', target: 'app/lib/main.dart' })
    expect(activityOf('2', 'Grep', { pattern: 'session', path: '/w/basta/backend' }, '/w/basta')?.target).toBe('« session » dans backend')
    expect(activityOf('3', 'Bash', { command: 'flutter test', description: 'Run the app tests' }, '/w')?.target).toBe('Run the app tests')
    expect(activityOf('4', 'TodoWrite', {}, '/w')).toBeNull()
  })
})

describe('a piece passed in the conversation', () => {
  it('counts as passed once a later piece is written', () => {
    expect(settled(['done', 'todo', 'done', 'todo'])).toEqual(['done', 'skip', 'done', 'todo'])
    expect(settled(['done', 'todo', 'draft'])).toEqual(['done', 'skip', 'draft'])
    expect(settled(['todo', 'todo'])).toEqual(['todo', 'todo'])
  })
})

describe('the setup writes four pieces (decision 022)', () => {
  it('what the project is and how it runs, the tidy-up, the entry door; the rest stays on its page', () => {
    expect(SETUP_PIECES.map((p) => p.id)).toEqual(['parts', 'product', 'tidy', 'agents'])
    expect(PIECES.map((p) => p.id)).toEqual(expect.arrayContaining(['guardrails', 'glossary', 'architecture', 'signin', 'release']))
  })
})
