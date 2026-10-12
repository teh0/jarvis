import { describe, expect, it } from 'vitest'
import { currentPiece, readEntries } from './setupPieces'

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
