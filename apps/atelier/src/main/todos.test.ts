import { DatabaseSync } from 'node:sqlite'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import { migrate } from './db.js'
import { add, list, remove, update } from './todos.js'

/** A project's « À faire », as its page and the sessions write it. */
beforeAll(() => {
  const path = join(mkdtempSync(join(tmpdir(), 'base-todos-')), 'atelier.db')
  const d = new DatabaseSync(path)
  migrate(d)
  d.close()
  process.env['ATELIER_BASE'] = path
})

describe("a project's to-do list", () => {
  it('adds a line on one line, its origin when a session noted it, and refuses an empty one', () => {
    const a = add('/p/a', '  Vérifier le paywall\n sur iPhone SE ', '', '2026-12-01T10:00:00Z')
    const b = add('/p/a', 'Repasser « Récemment supprimé »', 's1', '2026-12-01T11:00:00Z')
    expect(a?.text).toBe('Vérifier le paywall sur iPhone SE')
    expect(a?.session).toBe('')
    expect(b?.session).toBe('s1')
    expect(b?.done_at).toBeNull()
    expect(add('/p/a', '   ')).toBeNull()
    // Each project its own.
    add('/p/b', 'Ailleurs')
    expect(list('/p/a').map((x) => x.text)).toEqual(['Repasser « Récemment supprimé »', 'Vérifier le paywall sur iPhone SE'])
  })

  it('ticks a line into the done ones, the last done first, and brings it back unticked', () => {
    const [newest, oldest] = list('/p/a')
    update(oldest.id, { done: true }, '2026-12-01T12:00:00Z')
    update(newest.id, { done: true }, '2026-12-01T13:00:00Z')
    expect(list('/p/a').map((x) => [x.text, x.done_at])).toEqual([
      [newest.text, '2026-12-01T13:00:00Z'],
      [oldest.text, '2026-12-01T12:00:00Z'],
    ])
    // Ticked again, it keeps when it was first done.
    expect(update(oldest.id, { done: true }, '2026-12-02T09:00:00Z')?.done_at).toBe('2026-12-01T12:00:00Z')
    const fresh = add('/p/a', 'Encore une', '', '2026-12-01T14:00:00Z')
    expect(update(oldest.id, { done: false })?.done_at).toBeNull()
    // To do first, the newest at the top; then the done ones.
    expect(list('/p/a').map((x) => x.text)).toEqual([fresh?.text, oldest.text, newest.text])
  })

  it('edits a line, an empty text changing nothing', () => {
    const [first] = list('/p/a')
    expect(update(first.id, { text: '  Encore une, mieux dite ' })?.text).toBe('Encore une, mieux dite')
    expect(update(first.id, { text: '  ' })?.text).toBe('Encore une, mieux dite')
    expect(update(9999, { text: 'x' })).toBeNull()
  })

  it('removes a line', () => {
    const [first] = list('/p/a')
    expect(remove(first.id)?.project).toBe('/p/a')
    expect(list('/p/a').some((x) => x.id === first.id)).toBe(false)
    expect(remove(first.id)).toBeNull()
  })
})
