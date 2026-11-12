/**
 * Applying a setup, step by step (the end page, 2026-11-12: « laisse beaucoup à désirer, notamment sur l'application
 * des modifs »): the main process says each step as it starts, ends or fails (main/repo.ts), the screen draws them live.
 * Three ways: a new GitHub repository (`publish`), a pull request on the remote the project has (`pr`), or the setup
 * kept on the Mac (`local`).
 */
export type ApplyWay = 'publish' | 'pr' | 'local'
export type ApplyStepId = 'merge' | 'repo' | 'push' | 'branch' | 'pr'
export type ApplyStepState = 'todo' | 'running' | 'done' | 'failed'
/** What the main process says of one step; `reason` as git or GitHub said it, on a failure. */
export type ApplyEvent = { step: ApplyStepId; state: Exclude<ApplyStepState, 'todo'>; reason?: string }
export type ApplyRow = { id: ApplyStepId; state: ApplyStepState; reason: string }

/** The steps of each way, in their order. */
export const APPLY_STEPS: Record<ApplyWay, ApplyStepId[]> = {
  publish: ['merge', 'repo', 'push'],
  pr: ['branch', 'push', 'pr'],
  local: ['merge'],
}

/** A way's steps before it starts: all to do. */
export const rowsOf = (way: ApplyWay): ApplyRow[] => APPLY_STEPS[way].map((id) => ({ id, state: 'todo', reason: '' }))

/**
 * The rows once a step said where it stands. A step starting or ending passes every step before it (a step the main
 * process skipped, the repository already made on a retry, is done all the same); a step of another way changes nothing.
 */
export function advance(rows: ApplyRow[], e: ApplyEvent): ApplyRow[] {
  const at = rows.findIndex((r) => r.id === e.step)
  if (at < 0) return rows
  return rows.map((r, i) => (i < at ? { ...r, state: 'done', reason: '' } : i === at ? { ...r, state: e.state, reason: e.state === 'failed' ? (e.reason ?? '') : '' } : r))
}

/** Where the rows stand as a whole: not started, under way, stopped on a failure, or all done. */
export function phaseOf(rows: ApplyRow[]): 'idle' | 'running' | 'failed' | 'done' {
  if (rows.some((r) => r.state === 'failed')) return 'failed'
  if (rows.length > 0 && rows.every((r) => r.state === 'done')) return 'done'
  return rows.some((r) => r.state !== 'todo') ? 'running' : 'idle'
}

/**
 * What GitHub would refuse in a repository's name, '' when it takes it: letters, digits, '-', '_' and '.', at most 100,
 * not '.' nor '..', not ending in '.git'.
 */
export function repoNameProblem(name: string): '' | 'empty' | 'chars' | 'dots' | 'long' {
  if (!name) return 'empty'
  if (!/^[A-Za-z0-9._-]+$/.test(name)) return 'chars'
  if (name === '.' || name === '..' || /\.git$/i.test(name)) return 'dots'
  return name.length > 100 ? 'long' : ''
}

/** A folder's name as a repository's, the way GitHub turns one: what it refuses becomes '-'. */
export const repoNameOf = (folder: string): string =>
  folder
    .trim()
    .replace(/[^A-Za-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/\.git$/i, '')
    .slice(0, 100)
