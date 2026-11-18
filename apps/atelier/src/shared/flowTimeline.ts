/**
 * A workflow as the step timeline draws it (stepTimeline.ts): its top steps the stages, the steps under each the
 * leaves — a block composed deeper said once above its own —, lit from the step its session declared. Generic: the
 * flow declares, this reads it; no flow has a case of its own.
 */
import type { Step } from './flow'
import { stateAt } from './flowAt'
import { itemStates, type Mark, type TimelineStage } from './stepTimeline'

type Leaf = { step: Step; path: string; group: string }

/** A step's leaves (the steps with no steps of their own), each with the block it belongs to below its stage. */
function leavesOf(s: Step, path: string, group = ''): Leaf[] {
  if (s.steps.length === 0) return [{ step: s, path, group }]
  return s.steps.flatMap((c) => leavesOf(c, `${path}/${c.id}`, path.includes('/') ? group || s.title : ''))
}

/** The phases shown: one whose every step the session passed (no code to read, nothing to build) is left out. */
export function shownPhases(flow: Step, passed: string[]): Step[] {
  return flow.steps.filter((phase) => !leavesOf(phase, phase.id).every((l) => passed.includes(l.path)))
}

export type FlowWhere = {
  /** the step declared ('' before any) */
  at?: string
  /** the steps passed, left out */
  passed?: string[]
  /** the flow declared over: every step done */
  over?: boolean
  /** the step done once per item, its items and the one at work */
  each?: { step: string; items: string[]; at: string }
  /** a workflow described, not run: no step lit */
  map?: boolean
  /** a fact for a step's line (who does it) */
  fact?: (s: Step) => string | undefined
}

/** The workflow's stages and their steps, each in its state, a person's steps marked. Leaf ids are the steps' paths. */
export function flowStages(flow: Step, { at = '', passed = [], over = false, each, map = false, fact }: FlowWhere = {}): TimelineStage[] {
  const state = (path: string): Mark => (map ? 'todo' : stateAt(flow, path, at, over))
  const items = (path: string, s: Mark): { label: string; state: Mark }[] | undefined =>
    each && each.step === path && each.items.length > 0 ? itemStates(each.items, each.at, s) : undefined
  return shownPhases(flow, passed).map((phase) => {
    const own = phase.steps.length === 0
    const s = state(phase.id)
    return {
      id: phase.id,
      title: phase.title,
      state: s,
      human: phase.by === 'human' || undefined,
      fact: fact?.(phase),
      items: own ? items(phase.id, s) : undefined,
      steps: own
        ? []
        : leavesOf(phase, phase.id)
            .filter((l) => !passed.includes(l.path))
            .map((l) => {
              const m = state(l.path)
              return { id: l.path, title: l.step.title, state: m, human: l.step.by === 'human' || undefined, group: l.group || undefined, items: items(l.path, m), fact: fact?.(l.step) }
            }),
    }
  })
}
