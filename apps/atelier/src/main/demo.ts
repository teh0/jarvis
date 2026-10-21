import { open, dbPath } from './db.js'
import type { DemoRow, DemoStepRow } from '../shared/demo.js'

/**
 * The demo, in the database (decision 015).
 * Everything is here, screenshots included: a database moves in one piece, a
 * folder of images does not.
 *
 * Sessions write through the MCP server (`src/mcp/server.mjs`), which talks to
 * the same database: this module only reads, starts and closes.
 */

// ── Demos ───────────────────────────────────────────────────────────────────

const readDemo = (r: unknown): DemoRow => r as DemoRow

/** A ticket's demos, oldest first. */
export function demosOf(ticket: string): DemoRow[] {
  return (open(dbPath()).prepare('select * from demo where ticket = ? order by id').all(ticket) as unknown[]).map(
    readDemo,
  )
}

/** The AI demo playing now, if any: only one at a time, two would fight over the simulator or a port. */
export function runningDemo(): DemoRow | null {
  const r = open(dbPath()).prepare("select * from demo where state = 'running' order by id limit 1").get()
  return r ? readDemo(r) : null
}

export function demo(id: number): DemoRow | null {
  const r = open(dbPath()).prepare('select * from demo where id = ?').get(id)
  return r ? readDemo(r) : null
}

/** A demo's steps, without the screenshots (they are read one by one). */
export function demoStepsOf(demoId: number): DemoStepRow[] {
  return (
    open(dbPath())
      .prepare(
        `select id, demo, n, action, expected, surface, title, status, note, ended_at, screenshot_path,
                (screenshot is not null) as screenshot
         from demo_step where demo = ? order by n`,
      )
      .all(demoId) as (Omit<DemoStepRow, 'screenshot'> & { screenshot: number })[]
  ).map((e) => ({ ...e, screenshot: e.screenshot === 1 }))
}

/** A step's screenshot, as bytes. */
export function screenshotOf(stepId: number): Uint8Array | null {
  const r = open(dbPath()).prepare('select screenshot from demo_step where id = ?').get(stepId) as
    | { screenshot: Uint8Array | null }
    | undefined
  return r?.screenshot ?? null
}

/** The person checked a step by hand: it works, it doesn't (and what they saw), or back to do. */
export function markStep(stepId: number, status: 'ok' | 'failed' | 'todo', note = ''): void {
  open(dbPath())
    .prepare('update demo_step set status = ?, note = ?, ended_at = ? where id = ?')
    .run(status, status === 'failed' ? note.trim() : '', status === 'todo' ? null : new Date().toISOString(), stepId)
}

/** Every step back to do: the AI demo plays the plan from the start. */
export function resetSteps(demoId: number): void {
  open(dbPath()).prepare("update demo_step set status = 'todo', note = '', ended_at = null where demo = ?").run(demoId)
}

/** The AI demo starts: a subagent of the ticket session plays it. */
export function startDemo(id: number, session = ''): void {
  open(dbPath())
    .prepare("update demo set state = 'running', started_at = ?, session = ? where id = ?")
    .run(new Date().toISOString(), session, id)
}

/** Close a demo: its outcome, and why when no step says so. */
export function closeDemo(id: number, state: DemoRow['state'], reason = ''): void {
  open(dbPath())
    .prepare('update demo set state = ?, ended_at = ?, reason = ? where id = ?')
    .run(state, new Date().toISOString(), reason, id)
}
