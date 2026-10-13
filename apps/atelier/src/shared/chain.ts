import { parse } from 'yaml'

/**
 * A ticket's route, written once (`chain.yaml` at the plugin's root): which
 * step comes after which verdict. Jarvis reads it to chain the steps, each in
 * a fresh session; a skill never knows what comes after it. See
 * .scratch/fonctionnement/issues/19-le-cablage-dans-jarvis.md.
 *
 * The cleanup (at the ticket's creation) and the demo (from its queue) stay
 * outside: the chain starts at `start` and hands over to the demo with `demo`.
 */
export const STEPS = ['plan', 'implement', 'review', 'foundation'] as const
export type Step = (typeof STEPS)[number]

/** Where a verdict leads: another step, the demo queue, or the person. */
export type Next = Step | 'demo' | 'wait'

export type StepSpec = {
  skill: string
  /** who does it in the ticket's session (decision 021): the session itself, or a fresh subagent it dispatches */
  by: 'session' | 'agent'
  /** the model passed to `claude --model`; empty: the default */
  model: string
  /** verdict → what follows; the keys are the only verdicts the step may give */
  verdicts: Record<string, Next>
}

export type Chain = {
  start: Step
  steps: Record<Step, StepSpec>
  /** `step.verdict` → how many times it may send back before waiting: `review.to_fix: 2` */
  rounds: Record<string, number>
  /** how many times a step that stopped without a verdict is relaunched */
  retries: number
}

const isStep = (v: unknown): v is Step => typeof v === 'string' && (STEPS as readonly string[]).includes(v)
const isNext = (v: unknown): v is Next => v === 'demo' || v === 'wait' || isStep(v)

/** Reads and checks the chain. A refusal says what's wrong, so a broken file fails at once. */
export function parseChain(text: string): Chain {
  const d = (parse(text) ?? {}) as Record<string, unknown>
  if (!isStep(d['start'])) throw new Error(`chain : « start » doit être une étape (${STEPS.join(', ')})`)
  const raw = (d['steps'] ?? {}) as Record<string, unknown>
  const steps = {} as Record<Step, StepSpec>
  for (const s of STEPS) {
    const o = raw[s] as Record<string, unknown> | undefined
    if (!o || typeof o['skill'] !== 'string' || o['skill'].trim() === '')
      throw new Error(`chain : l'étape « ${s} » n'a pas de skill`)
    const v = (o['verdicts'] ?? {}) as Record<string, unknown>
    if (Object.keys(v).length === 0) throw new Error(`chain : l'étape « ${s} » n'a pas de verdicts`)
    for (const [k, n] of Object.entries(v))
      if (!isNext(n)) throw new Error(`chain : ${s}.${k} mène à « ${String(n)} », inconnu`)
    if (o['by'] !== undefined && o['by'] !== 'session' && o['by'] !== 'agent')
      throw new Error(`chain : ${s}.by vaut « session » ou « agent »`)
    steps[s] = {
      skill: o['skill'],
      by: o['by'] === 'agent' ? 'agent' : 'session',
      model: typeof o['model'] === 'string' ? o['model'] : '',
      verdicts: v as Record<string, Next>,
    }
  }
  const rounds: Record<string, number> = {}
  for (const [k, n] of Object.entries((d['rounds'] ?? {}) as Record<string, unknown>)) {
    const [s, v] = k.split('.')
    if (!isStep(s) || !(v in steps[s].verdicts)) throw new Error(`chain : rounds.${k} ne désigne aucun verdict`)
    if (typeof n !== 'number' || n < 0) throw new Error(`chain : rounds.${k} doit être un nombre`)
    rounds[k] = n
  }
  const retries = typeof d['retries'] === 'number' ? d['retries'] : 1
  return { start: d['start'], steps, rounds, retries }
}

/** A verdict as Jarvis recorded it, oldest first. */
export type VerdictFact = { step: string; verdict: string }

/**
 * What follows a step's verdict. `history` holds every verdict of the ticket,
 * this one included: it counts the rounds. A send-back past its limit waits
 * for the person instead.
 */
export function nextAfter(chain: Chain, step: Step, verdict: string, history: VerdictFact[]): Next {
  const n = chain.steps[step].verdicts[verdict]
  if (n === undefined) return 'wait'
  const limit = chain.rounds[`${step}.${verdict}`]
  if (limit !== undefined) {
    const used = history.filter((h) => h.step === step && h.verdict === verdict).length
    if (used > limit) return 'wait'
  }
  return n
}

/**
 * Is the code done, as far as the demo is concerned? The last step's verdict
 * leads to the demo, and no demo failed after it: a review accepted before a
 * failed demo says nothing about the fix that the demo sends back for.
 */
export function codeDone(
  next: Next | null,
  verdictAt: string,
  lastDemo: { state: string; queued_at: string } | null,
): boolean {
  if (next !== 'demo') return false
  return !(lastDemo && lastDemo.state === 'failed' && verdictAt < lastDemo.queued_at)
}

/**
 * A ticket's progress through its plan: the tasks (`### <word> N: …` headings)
 * and those whose boxes are all ticked. Read from the ticket's text, where
 * `implement` ticks them as it goes.
 */
export function planProgress(body: string): { done: number; total: number } | null {
  const lines = body.split('\n')
  const tasks: { boxes: number; ticked: number }[] = []
  let fence = false
  for (const l of lines) {
    if (/^\s*```/.test(l)) fence = !fence
    if (fence) continue
    if (/^#{2,4}\s+\S+\s+\d+\s*:/.test(l)) tasks.push({ boxes: 0, ticked: 0 })
    else if (/^#{1,3}\s/.test(l) && tasks.length > 0 && !/^#{2,4}\s+\S+\s+\d+\s*:/.test(l)) {
      // a heading that isn't a task ends the plan's tasks
      tasks.push({ boxes: -1, ticked: 0 })
    }
    const box = /^\s*[-*]\s+\[([ xX])\]/.exec(l)
    const cur = tasks.at(-1)
    if (box && cur && cur.boxes >= 0) {
      cur.boxes++
      if (box[1] !== ' ') cur.ticked++
    }
  }
  const real = tasks.filter((t) => t.boxes >= 0)
  if (real.length === 0) return null
  return { total: real.length, done: real.filter((t) => t.boxes > 0 && t.ticked === t.boxes).length }
}
