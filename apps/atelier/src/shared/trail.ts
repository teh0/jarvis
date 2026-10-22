/** A change's piece, as Claude Code reports it: where it starts, before and after, and its lines (' ', '-', '+'). */
export type TrailHunk = { oldStart: number; oldLines: number; newStart: number; newLines: number; lines: string[] }

/**
 * A file read or written by a session (main/trail.ts): when, by whom (`agent` and the `Agent` call that
 * started it, '' for the session itself), and for a change, its exact lines.
 */
export type TrailEvent = {
  at: number
  /** `ask`: a question to the person (Jarvis's `ask`), open from its start until answered — by whom it was asked */
  kind: 'read' | 'edit' | 'command' | 'ask'
  /** absolute, as the tool got it; '' for a command */
  file: string
  agent: string
  call: string
  /** the session that made it: a project's discussions share one folder */
  session?: string
  created?: boolean
  hunks?: TrailHunk[]
  /** seen by watching the folder, not told by the hook: who made it is unknown */
  watched?: boolean
  /** A command: its call (its start and its end share it), what's typed, what it's for, how it went, its output's end. */
  id?: string
  command?: string
  description?: string
  state?: 'running' | 'done' | 'failed'
  output?: string
}
