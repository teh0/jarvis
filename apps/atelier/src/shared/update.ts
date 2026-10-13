/** What Jarvis.app knows of itself, and where its update stands (main/update.ts). */

export type BuildInfo = { version: string; tag: string; commit: string; origin: string; builtFrom: string; builtAt: string }

export type UpdateState = {
  phase: 'idle' | 'checking' | 'building' | 'ready' | 'failed'
  current: BuildInfo
  /** the newest `jarvis-v*` tag's version, once checked */
  latest: string | null
  checkedAt: string | null
  /** the build's last lines, while it runs or when it failed */
  log: string[]
  error: string
  /** the built app, waiting to replace this one */
  built: string | null
  /** this Jarvis runs from the repo (electron-vite dev), not from Applications */
  dev: boolean
}

/** « 1.2.10 » > « 1.2.9 »: numbers compared one by one. */
export function newer(a: string, b: string): boolean {
  const pa = a.replace(/-.*$/, '').split('.').map(Number)
  const pb = b.replace(/-.*$/, '').split('.').map(Number)
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const x = pa[i] ?? 0
    const y = pb[i] ?? 0
    if (x !== y) return x > y
  }
  return false
}

