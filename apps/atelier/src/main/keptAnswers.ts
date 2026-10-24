import type { KeptAnswer } from './draft.js'
import { keptWake } from '../shared/keptAsk.js'
import { fromJarvis } from '../shared/chat.js'

/**
 * A KEPT QUESTION'S ANSWER GOES BACK TO THE SESSION THAT ASKED IT.
 *
 * `ask` with `wait: false` returns at once: nobody waits on the card. When the person answers it, the
 * screen drops the answer next to the question (main/draft.ts), and this is what brings it to the
 * session — sent like a typed message (queued if it works, the session resumed if it stopped), then
 * the question goes. Seen on 2026-10-24: with nothing doing it, a mission's brain never got two answers
 * (Theo: « bizarre qu'il n'ait pas pris ma réponse en compte ? »).
 *
 * The answers live on disk until delivered: one given while Jarvis was closed goes at its next start.
 */
export type KeptDeps = {
  /** every session folder */
  folders: () => string[]
  /** a folder's kept questions the person answered (draft.answeredKeptAsks) */
  answered: (folder: string) => KeptAnswer[]
  /** a question done with (draft.dropAsk) */
  drop: (folder: string, qid: string) => void
  /**
   * Hand a message to the session that asked: true once it has it — sent, queued, or the session resumed
   * with it — or when nobody is left to take it; false to try again at the next tick.
   */
  deliver: (folder: string, session: string, text: string) => Promise<boolean>
  log?: (line: string) => void
}

/** One pass: each session's answers in one message, each question dropped once its session has it. How many went. */
export async function deliverKeptAnswers(deps: KeptDeps): Promise<number> {
  let delivered = 0
  for (const folder of deps.folders()) {
    const bySession = new Map<string, KeptAnswer[]>()
    for (const a of deps.answered(folder)) bySession.set(a.session, [...(bySession.get(a.session) ?? []), a])
    for (const [session, answers] of bySession) {
      let done = false
      if (!session) {
        // Asked by no known session: there is nobody to bring it to.
        deps.log?.(`[atelier] réponse gardée sans session, abandonnée : ${folder}`)
        done = true
      } else {
        try {
          done = await deps.deliver(folder, session, fromJarvis(keptWake(answers)))
          if (done) delivered += answers.length
        } catch (e) {
          deps.log?.(`[atelier] réponse gardée : ${e instanceof Error ? e.message : String(e)}`)
        }
      }
      if (done) for (const a of answers) deps.drop(folder, a.qid)
    }
  }
  return delivered
}

/** The pass, every `ms` and never twice at once: a resume can take a while. Returns what stops it. */
export function startKeptDelivery(deps: KeptDeps, ms = 3000): () => void {
  let running = false
  const tick = (): void => {
    if (running) return
    running = true
    deliverKeptAnswers(deps)
      .catch((e) => deps.log?.(`[atelier] réponse gardée : ${e instanceof Error ? e.message : String(e)}`))
      .finally(() => {
        running = false
      })
  }
  tick()
  const timer = setInterval(tick, ms)
  return () => clearInterval(timer)
}
