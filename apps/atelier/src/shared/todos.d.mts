/** The types of todos.mjs, read there. */

/** One line of a project's « À faire », as the screen reads it. */
export type TodoItem = {
  id: number
  /** its project's path */
  project: string
  text: string
  /** the session it was noted from by Jarvis; '' when the person wrote it */
  session: string
  created_at: string
  /** when it was ticked; null while it is still to do */
  done_at: string | null
}

export declare const MAX_TODO: number
export declare const TODO_COLUMNS: string

export declare function todoText(raw: unknown): string

/** The base's few calls todos.mjs makes, as node:sqlite's `DatabaseSync` answers them. */
type TodoDb = {
  prepare(sql: string): { run(...params: unknown[]): { lastInsertRowid: number | bigint }; get(...params: unknown[]): unknown }
}
export declare function insertTodo(
  db: TodoDb,
  input: { project: string; text: unknown; session?: string; at?: string },
): { todo: TodoItem; error?: undefined } | { error: string; todo?: undefined }
