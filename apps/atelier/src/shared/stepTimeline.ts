/**
 * The step timeline's model (langage.md, 'The step timeline'): stages down one rail, each holding its steps. A host says
 * what each one is — a workflow's phases from its flow.yaml, a plan's tasks — and the screen draws it; nothing here knows
 * a flow. Pure: the same stages always fold, count and fill the rail the same way.
 */

export type Mark = 'done' | 'current' | 'todo'

/** A step: the leaf of a stage. */
export type TimelineLeaf = {
  /** unique in its timeline */
  id: string
  title: string
  state: Mark
  /** a person does it (`by: human`): the small person mark beside its title */
  human?: boolean
  /** the block it belongs to inside its stage (a step composed one level down), said once above its first step */
  group?: string
  /** done once per item (`each`): its items, their state each — chips on its card, a count elsewhere */
  items?: { label: string; state: Mark }[]
  /** a fact at the right of its line, in mono (an agent's name, a commit's hash) */
  fact?: string
}

/** A stage on the rail: a workflow's phase, a plan's task. Without steps, it is a step itself. */
export type TimelineStage = {
  id: string
  title: string
  state: Mark
  human?: boolean
  steps: TimelineLeaf[]
  items?: TimelineLeaf['items']
  fact?: string
}

export type Count = { done: number; total: number }

/** A stage's count: its steps done out of all; a stage without steps counts as one. */
export function stageCount(stage: TimelineStage): Count {
  if (stage.steps.length === 0) return { done: stage.state === 'done' ? 1 : 0, total: 1 }
  return { done: stage.steps.filter((s) => s.state === 'done').length, total: stage.steps.length }
}

/** The whole timeline's count, every stage's steps together. */
export function totalCount(stages: TimelineStage[]): Count {
  return stages.map(stageCount).reduce((a, c) => ({ done: a.done + c.done, total: a.total + c.total }), { done: 0, total: 0 })
}

/**
 * Whether a stage is open: as the person last set it, else by its state — the one at work open, the finished ones folded
 * into their line, the ones to come quiet and folded. `map`: a timeline describing steps rather than running them (a
 * workflow read in the settings) opens them all.
 */
export function isOpen(stage: TimelineStage, toggled: ReadonlyMap<string, boolean>, map = false): boolean {
  const set = toggled.get(stage.id)
  if (set !== undefined) return set
  return map || stage.state === 'current'
}

/** The step at work: the current leaf of the current stage, or the current stage itself when it has no steps. */
export function currentOf(stages: TimelineStage[]): { stage: TimelineStage; leaf: TimelineLeaf | null } | null {
  const stage = stages.find((s) => s.state === 'current')
  if (!stage) return null
  return { stage, leaf: stage.steps.find((s) => s.state === 'current') ?? null }
}

/**
 * Where the rail's light reaches (the id of the row its fill ends on): the step at work when its stage is open, else its
 * stage; past the last stage once all are done ('end'); nowhere before anything began ('start').
 */
export function railTarget(stages: TimelineStage[], open: (s: TimelineStage) => boolean): string {
  const now = currentOf(stages)
  if (now) return now.leaf && open(now.stage) ? now.leaf.id : now.stage.id
  if (stages.length > 0 && stages.every((s) => s.state === 'done')) return 'end'
  return 'start'
}

/** Each stage's and step's state, by id: what the timeline remembers to tell what has just changed. */
export function statesOf(stages: TimelineStage[]): Map<string, Mark> {
  return new Map(stages.flatMap((s) => [[s.id, s.state] as const, ...s.steps.map((l) => [l.id, l.state] as const)]))
}

/** The stages and steps that have just been finished, since `before`: their check draws itself; nothing else moves. */
export function freshlyDone(before: ReadonlyMap<string, Mark>, stages: TimelineStage[]): Set<string> {
  return new Set([...statesOf(stages)].filter(([id, m]) => m === 'done' && before.has(id) && before.get(id) !== 'done').map(([id]) => id))
}

/** The stages whose state changed since `before`: a fold the person set on them no longer holds. */
export function changedStages(before: ReadonlyMap<string, Mark>, stages: TimelineStage[]): string[] {
  return stages.filter((s) => before.has(s.id) && before.get(s.id) !== s.state).map((s) => s.id)
}

/** Items done one by one: those before the one at work done, it current, those after to come; all done once its step is. */
export function itemStates(items: string[], at: string, step: Mark): { label: string; state: Mark }[] {
  const here = items.indexOf(at)
  return items.map((label, k) => ({ label, state: step === 'done' ? 'done' : step === 'todo' ? 'todo' : k === here ? 'current' : here >= 0 && k < here ? 'done' : 'todo' }))
}
