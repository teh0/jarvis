/**
 * A project's « À faire » (Theo, 2026-12-02): the points the person jots to do later, while working with Jarvis. A line
 * is its text, done or not, and — noted by a session at the person's word — the conversation it was noted from. Kept in
 * Jarvis's base, per project, never in the repo.
 *
 * Plain JavaScript beside its types (todos.d.mts): the MCP server (mcp/server.mjs, run by node as it is) and Jarvis
 * write through the same rules.
 */

/** A line's length at most: a point to do, not a document. */
export const MAX_TODO = 500

/** A line's columns as the screen reads them (`TodoItem`). */
export const TODO_COLUMNS = 'id, project, text, session, created_at, done_at'

/** A line's text as kept: one line, its spaces folded, cut to its length; '' when nothing is left. */
export function todoText(raw) {
  return String(raw ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX_TODO)
}

/**
 * Adds a line to a project's list, whoever writes it — the person from the page (main/todos.ts) or a session through
 * todo_add (mcp/server.mjs), with its own session as the line's origin. The line written, or a refusal that says what
 * to change (`error`).
 */
export function insertTodo(db, { project, text, session = '', at = new Date().toISOString() }) {
  const clean = todoText(text)
  if (!project) return { error: 'Refused: no project.' }
  if (!clean) return { error: 'Refused: the line is empty.' }
  const { lastInsertRowid } = db.prepare('insert into todo (project, text, session, created_at) values (?, ?, ?, ?)').run(project, clean, session ?? '', at)
  return { todo: db.prepare(`select ${TODO_COLUMNS} from todo where id = ?`).get(lastInsertRowid) }
}
