import { open, dbPath } from './db.js'
import {
  SHEET_PARTS,
  isSheetPart,
  type DemoRow,
  type DemoStepRow,
  type ProjectSheet,
  type SheetHistoryEntry,
  type SheetPart,
  type SheetText,
} from '../shared/demo.js'

/**
 * The project sheet and the demo, in the database (decisions 012 and 015).
 * Everything is here, screenshots included: a database moves in one piece, a
 * folder of images does not.
 *
 * Sessions write through the MCP server (`src/mcp/server.mjs`), which talks to
 * the same database: this module only reads, starts and closes.
 */

// ── The project sheet ───────────────────────────────────────────────────────

/**
 * A project's sheet: its parts, all free text. The old `url` column stays in
 * the table, empty since the address joined « Lancer »; it is not read.
 */
export function projectSheet(project: string): ProjectSheet | null {
  const r = open(dbPath()).prepare('select * from project_sheet where project = ?').get(project) as
    | (ProjectSheet & { url?: string })
    | undefined
  if (!r) return null
  const { url: _url, ...sheet } = r
  return sheet
}

/**
 * Write the sheet by hand, from the project settings. What is written by hand
 * has been seen by someone: the AI's trial stays as it is.
 * Every part that changes goes into the history, under Theo's name.
 */
export function writeProjectSheet(project: string, f: SheetText): ProjectSheet {
  const previous = projectSheet(project)
  const updated = Object.fromEntries(SHEET_PARTS.map((p) => [p, String(f[p] ?? '').trim()])) as SheetText
  const d = open(dbPath())
  d.prepare(
    `insert into project_sheet (project, ${SHEET_PARTS.join(', ')}, updated_at)
     values (?, ${SHEET_PARTS.map(() => '?').join(', ')}, ?)
     on conflict(project) do update set ${SHEET_PARTS.map((p) => `${p} = excluded.${p}`).join(', ')},
       updated_at = excluded.updated_at`,
  ).run(project, ...SHEET_PARTS.map((p) => updated[p]), new Date().toISOString())
  for (const p of SHEET_PARTS) {
    const before = String(previous?.[p] ?? '')
    if (before !== updated[p]) logSheetChange(project, p, before, updated[p], 'main', '', '')
  }
  return projectSheet(project)!
}

/**
 * One part of the sheet, accepted at the set-up (ticket 17): the session
 * proposed it, you accepted or corrected it. The sheet is made if the project
 * has none; the change goes into its history under « setup ».
 */
export function writeSheetPart(project: string, part: SheetPart, value: string, reason: string): void {
  const v = value.trim()
  const before = String(projectSheet(project)?.[part] ?? '')
  if (before === v) return
  const now = new Date().toISOString()
  const d = open(dbPath())
  d.prepare(
    `insert into project_sheet (project, ${SHEET_PARTS.join(', ')}, updated_at)
     values (?, ${SHEET_PARTS.map(() => '?').join(', ')}, ?)
     on conflict(project) do update set ${part} = excluded.${part}, updated_at = excluded.updated_at`,
  ).run(project, ...SHEET_PARTS.map((p) => (p === part ? v : '')), now)
  logSheetChange(project, part, before, v, 'setup', '', reason)
}

function logSheetChange(
  project: string,
  field: string,
  before: string,
  after: string,
  source: string,
  ticket: string,
  reason: string,
): void {
  open(dbPath())
    .prepare(
      `insert into sheet_history (project, field, value_before, value_after, source, ticket, reason, at)
       values (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(project, field, before, after, source, ticket, reason, new Date().toISOString())
}

/** A sheet's history, newest first. */
export function sheetHistory(project: string): SheetHistoryEntry[] {
  return open(dbPath())
    .prepare('select * from sheet_history where project = ? order by id desc')
    .all(project) as SheetHistoryEntry[]
}

/**
 * Revert a part to what it was before a change: one more row in the history,
 * under Theo's name. The history is never rewritten. A row of the old
 * « Adresse » is not reverted: the address lives in « Lancer » now.
 */
export function revertChange(id: number): void {
  const d = open(dbPath())
  const m = d.prepare('select * from sheet_history where id = ?').get(id) as SheetHistoryEntry | undefined
  if (!m || !isSheetPart(m.field)) return
  const current = String(projectSheet(m.project)?.[m.field] ?? '')
  d.prepare(`update project_sheet set ${m.field} = ?, updated_at = ? where project = ?`).run(
    m.value_before,
    new Date().toISOString(),
    m.project,
  )
  logSheetChange(m.project, m.field, current, m.value_before, 'main', '', `Retour avant la modification du ${m.at.slice(0, 10)}`)
}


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
        `select id, demo, n, action, expected, status, note, ended_at, screenshot_path,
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
