import { open, dbPath } from './db.js'
import { TODO_COLUMNS, insertTodo, todoText, type TodoItem } from '../shared/todos.mjs'

/**
 * A project's « À faire » in the base (shared/todos.mjs): read and changed by its page, added to by the person there or
 * by a session through the MCP server (todo_add), by the same rules.
 */

/** A project's lines: those to do, the newest first, then those done, the last done first. */
export function list(project: string): TodoItem[] {
  return open(dbPath())
    .prepare(`select ${TODO_COLUMNS} from todo where project = ? order by done_at is not null, coalesce(done_at, created_at) desc, id desc`)
    .all(project) as unknown as TodoItem[]
}

/** Adds a line to a project's list, noted from `session` when a session wrote it; null when its text is empty. */
export function add(project: string, text: string, session = '', at = new Date().toISOString()): TodoItem | null {
  const r = insertTodo(open(dbPath()), { project, text, session, at })
  return r.todo ?? null
}

const one = (id: number): TodoItem | null => (open(dbPath()).prepare(`select ${TODO_COLUMNS} from todo where id = ?`).get(id) as TodoItem | undefined) ?? null

/**
 * A line changed: its text — an empty one changes nothing —, ticked or unticked (ticked again, it keeps when it was
 * first done). The line as it is now; null when it no longer exists.
 */
export function update(id: number, change: { text?: string; done?: boolean }, at = new Date().toISOString()): TodoItem | null {
  const d = open(dbPath())
  const text = change.text === undefined ? '' : todoText(change.text)
  if (text) d.prepare('update todo set text = ? where id = ?').run(text, id)
  if (change.done === true) d.prepare('update todo set done_at = coalesce(done_at, ?) where id = ?').run(at, id)
  if (change.done === false) d.prepare('update todo set done_at = null where id = ?').run(id)
  return one(id)
}

/** Removes a line; the line removed, null when there was none. */
export function remove(id: number): TodoItem | null {
  const gone = one(id)
  if (gone) open(dbPath()).prepare('delete from todo where id = ?').run(id)
  return gone
}
