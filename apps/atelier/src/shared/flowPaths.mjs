/**
 * Where a session can say it stands in a workflow: every step's path from the top (`understand/brief/domains`),
 * the steps a `steps: <skill>` plugs in included. The same tree as flow.ts's `parseFlow`, kept in plain JavaScript
 * for the MCP server, which refuses a step its workflow doesn't have (flowPaths.test.ts holds the two together).
 */
import { parse } from 'yaml'

/** The paths of a workflow's steps, in the file's order, a composed step before its own. */
export function stepPaths(text, load, seen = []) {
  const doc = parse(text) ?? {}
  const [, body] = Object.entries(doc)[0] ?? []
  return pathsOf(body, '', load, seen)
}

function pathsOf(body, prefix, load, seen) {
  const steps = body?.steps
  if (typeof steps === 'string') {
    const text = seen.includes(steps) ? null : load(steps)
    return text ? stepPaths(text, load, [...seen, steps]).map((p) => `${prefix}${p}`) : []
  }
  if (!steps || typeof steps !== 'object') return []
  return Object.entries(steps).flatMap(([id, child]) => [`${prefix}${id}`, ...pathsOf(child, `${prefix}${id}/`, load, seen)])
}

/**
 * The steps a session can stand at, in the flow's order: the ones with no steps of their own, each with where its
 * choices lead (`next`, as paths — a composed target entered through its first step); the last step of a composed
 * one also leads where that one's `next` does.
 */
export function leafSteps(text, load) {
  const out = []
  const walk = (body, prefix, parentNexts, seen) => {
    let steps = body?.steps
    if (typeof steps === 'string') {
      const t = seen.includes(steps) ? null : load(steps)
      if (!t) return
      seen = [...seen, steps]
      steps = Object.values(parse(t) ?? {})[0]?.steps
    }
    if (!steps || typeof steps !== 'object') return
    const children = Object.entries(steps)
    children.forEach(([id, child], k) => {
      const path = `${prefix}${id}`
      const raw = child?.next
      const own = (typeof raw === 'string' ? [raw] : raw && typeof raw === 'object' ? Object.values(raw).map(String) : []).map((to) => `${prefix}${to}`)
      // A gate: the person picks among its ways (`next` with choices).
      const gate = !!raw && typeof raw === 'object' && Object.keys(raw).length > 1
      // What follows the steps holding it is reached from their last step only.
      const nexts = [...own, ...(k === children.length - 1 ? parentNexts : [])]
      const before = out.length
      walk(child, `${path}/`, nexts, seen)
      if (out.length === before) out.push({ path, next: nexts, gate })
    })
  }
  const doc = parse(text) ?? {}
  walk(Object.values(doc)[0], '', [], [])
  return out
}

/**
 * A step a setup declares (`project_sketch`), after the one it declared before (`from`, '' at the first): '' when it
 * may, else the refusal saying what to declare. It must be a step with no steps of its own; forward, only the next one
 * in the flow's order or where a choice of the step before leads — a step passed is declared, then passed —, and
 * never out of a gate the person wasn't asked (`asked`: an `ask` answered since `from` was declared); back,
 * anywhere (« à revoir »).
 */
export function checkStep(flow, step, load, from = '', asked = true) {
  const text = flow ? load(flow) : null
  if (!text) return `Refused: « ${flow} » is no workflow. Declare flow: create-project or import-project.`
  const leaves = leafSteps(text, load)
  const at = leaves.findIndex((l) => l.path === step)
  if (at < 0) {
    const inside = leaves.find((l) => l.path.startsWith(`${step}/`))
    if (inside) return `Refused: « ${step} » holds steps. Declare the one you are at: ${inside.path} first.`
    return `Refused: ${flow} has no step « ${step} ». Its steps: ${leaves.map((l) => l.path).join(', ')}.`
  }
  const was = leaves.findIndex((l) => l.path === from)
  if (was < 0) return at === 0 ? '' : `Refused: a setup starts at « ${leaves[0].path} ». Declare it, then each step after it.`
  if (at > was && leaves[was].gate && !asked) return `Refused: « ${from} » is the person's choice. Ask it — an ask card with its ways — and go where their answer leads.`
  if (at <= was + 1) return ''
  const firstOf = (p) => leaves.find((l) => l.path === p || l.path.startsWith(`${p}/`))?.path
  if (leaves[was].next.some((p) => firstOf(p) === step)) return ''
  return `Refused: after « ${from} » comes « ${leaves[was + 1].path} ». Declare it — and if it doesn't apply, pass it in one line saying why.`
}

/**
 * A setup declaring its flow over (`project_sketch` with `done`), standing at `at`: '' when that is the flow's last
 * step, else the refusal saying what remains.
 */
export function checkDone(flow, at, load) {
  const text = flow ? load(flow) : null
  if (!text) return `Refused: « ${flow} » is no workflow.`
  const last = leafSteps(text, load).at(-1)?.path
  return at === last ? '' : `Refused: the flow ends at « ${last} », and you are at « ${at || 'no step yet'} ». Walk it there, then declare it done.`
}
