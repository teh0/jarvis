/**
 * The version of what Jarvis expects from a project's foundation (Theo, 2026-10-15). A project's
 * `.jarvis/jarvis.yaml` says which version it was written for (`jarvis: <n>`; none written is 1);
 * an older one gets a popup offering to analyse the project again, and that revision goes only
 * through what changed since. Bump this AND add its line to skills/foundation (its "Versions" section)
 * whenever what a foundation must hold changes: a test keeps the two in step.
 */
export const FOUNDATION_VERSION = 3

/** A foundation's version, as `jarvis:` gives it; nothing usable reads as 1, the first. */
export const foundationVersionOf = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v >= 1 ? Math.floor(v) : 1)
