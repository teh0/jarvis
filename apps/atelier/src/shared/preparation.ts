/**
 * A ticket's preparation: what happens between « Démarrer » and its session — the worktree
 * (git fetch + worktree add), the env files grafted from the project, then each part's
 * `install` from jarvis.yaml. It can take a minute (flutter pub get, npm ci), so it is
 * done ahead once the cleanup is over, and its steps are shown while you wait.
 *
 * Pure: the main process holds one per ticket and replaces it at each step; the screen polls it.
 */

export type PrepStepKind = 'worktree' | 'env' | 'install'
export type PrepStepState = 'pending' | 'running' | 'done' | 'failed'

export type PrepStep = {
  kind: PrepStepKind
  state: PrepStepState
  /** an install's part folder, relative to the worktree ('.' for the root) */
  part?: string
  /** an install's command, as jarvis.yaml writes it */
  command?: string
}

export type Preparation = {
  steps: PrepStep[]
  /** every step has run (some may have failed: a failed install doesn't block) */
  finished: boolean
}

/** A preparation that starts: the worktree, then the env files; the installs come once the worktree is read. */
export function newPreparation(): Preparation {
  return {
    steps: [
      { kind: 'worktree', state: 'pending' },
      { kind: 'env', state: 'pending' },
    ],
    finished: false,
  }
}

/** The installs jarvis.yaml declares, appended as pending steps. */
export function withInstalls(p: Preparation, installs: { path: string; command: string }[]): Preparation {
  return {
    ...p,
    steps: [...p.steps, ...installs.map((c) => ({ kind: 'install' as const, state: 'pending' as const, part: c.path, command: c.command }))],
  }
}

/** One step moves. An unknown index changes nothing. */
export function setStep(p: Preparation, index: number, state: PrepStepState): Preparation {
  if (index < 0 || index >= p.steps.length) return p
  return { ...p, steps: p.steps.map((s, i) => (i === index ? { ...s, state } : s)) }
}

/**
 * Done. A step still pending was skipped because an earlier one failed (no worktree, nothing
 * to install in): it is marked failed, so nothing on screen keeps waiting for it.
 */
export function finishPreparation(p: Preparation): Preparation {
  return {
    finished: true,
    steps: p.steps.map((s) => (s.state === 'pending' || s.state === 'running' ? { ...s, state: 'failed' as const } : s)),
  }
}

/** The step at work, if any. */
export function runningStep(p: Preparation): PrepStep | null {
  return p.steps.find((s) => s.state === 'running') ?? null
}

/** Whether « Démarrer » has to wait for it: a preparation exists and isn't over. */
export function mustWait(p: Preparation | null | undefined): boolean {
  return !!p && !p.finished
}
