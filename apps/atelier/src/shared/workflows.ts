/**
 * A project's workflows (« Les workflows », .scratch/onboarding-tickets/issues/05):
 * among the atelier's workflow sheets, the ones that can be launched on the
 * project, and the one launched by default. Nothing is copied into the repo:
 * a workflow stays a sheet and a frozen copy in the atelier (decision 011).
 */

/** What was decided for a project. None stored: every sheet, the first by default. */
export type WorkflowChoice = { enabled: string[]; byDefault: string }

/** A sheet as the step shows it. */
export type WorkflowSummary = {
  name: string
  /** its stages, then its frozen copy: « Entretien, Plan, Code · vendor/superpowers » */
  detail: string
}

/** A skill the project's repo already carries, shown read-only. */
export type RepoSkill = {
  name: string
  description: string
  /** where it lives, relative to the repo: `.agents/skills/x` */
  path: string
}

/**
 * The workflows a ticket of the project can launch, the default first. A sheet
 * that left the atelier is forgotten; if none of the checked ones is left, the
 * project gets every sheet back rather than none.
 */
export function launchable(available: string[], choice: WorkflowChoice | null): string[] {
  const enabled = choice ? available.filter((n) => choice.enabled.includes(n)) : []
  if (enabled.length === 0) return available
  const first = enabled.includes(choice!.byDefault) ? choice!.byDefault : enabled[0]
  return [first, ...enabled.filter((n) => n !== first)]
}

/** The choice as it stands, made explicit: the starting point of any change. */
const current = (available: string[], choice: WorkflowChoice | null): WorkflowChoice => {
  const l = launchable(available, choice)
  return { enabled: available.filter((n) => l.includes(n)), byDefault: l[0] ?? '' }
}

/**
 * Check or uncheck a sheet. The last checked one stays checked: a project
 * always has a workflow. Unchecking the default passes it to the next one.
 */
export function toggleWorkflow(
  available: string[],
  choice: WorkflowChoice | null,
  name: string,
  on: boolean,
): WorkflowChoice {
  const c = current(available, choice)
  if (on) return { enabled: available.filter((n) => n === name || c.enabled.includes(n)), byDefault: c.byDefault || name }
  const enabled = c.enabled.filter((n) => n !== name)
  if (enabled.length === 0) return c
  return { enabled, byDefault: c.byDefault === name ? enabled[0] : c.byDefault }
}

/** « Mettre par défaut »: the sheet becomes the default, checked if it was not. */
export function makeDefault(available: string[], choice: WorkflowChoice | null, name: string): WorkflowChoice {
  const c = current(available, choice)
  return { enabled: available.filter((n) => n === name || c.enabled.includes(n)), byDefault: name }
}

/**
 * The workflow a ticket runs: the one it was launched with, if its sheet is
 * still there; otherwise the one asked for at launch, if the project checked
 * it; otherwise the project's default.
 */
export function ticketWorkflow(
  available: string[],
  choice: WorkflowChoice | null,
  t: { launched?: string; requested?: string },
): string | null {
  if (t.launched && available.includes(t.launched)) return t.launched
  const l = launchable(available, choice)
  if (t.requested && l.includes(t.requested)) return t.requested
  return l[0] ?? null
}
