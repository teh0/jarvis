/**
 * Where a setup stands in its workflow, from the one step its session declared (`project_sketch` `step`): every step
 * before it in the flow's order is done, the steps holding it are at work, the rest to come. Read from the
 * declaration, never guessed from the conversation; a way back (« à revoir ») makes what follows to come again.
 */
import type { Step } from './flow'

export type FlowState = 'done' | 'current' | 'todo'

/** Every step's path, depth first, a composed step before its own: the flow's order. */
export const flowPaths = (s: Step, prefix = ''): string[] => s.steps.flatMap((c) => [`${prefix}${c.id}`, ...flowPaths(c, `${prefix}${c.id}/`)])

/** A step's state, given the path declared ('' before any: all to come) and whether the flow was declared over. */
export function stateAt(flow: Step, path: string, at: string, over = false): FlowState {
  if (!at) return 'todo'
  if (over) return 'done'
  if (at === path || at.startsWith(`${path}/`)) return 'current'
  const order = flowPaths(flow)
  return order.indexOf(path) >= 0 && order.indexOf(path) < order.indexOf(at) ? 'done' : 'todo'
}

/** The titles of the steps the path goes through, below the top step it starts in: « Brief · Les domaines ». */
export function titlesUnder(flow: Step, at: string): string[] {
  const out: string[] = []
  let here: Step | undefined = flow
  for (const id of at.split('/')) {
    here = here?.steps.find((c) => c.id === id)
    if (!here) break
    out.push(here.title)
  }
  return out.slice(1)
}
