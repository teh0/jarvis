import type { Ask } from './entities.js'

/**
 * A QUESTION ONLY EXISTS WHILE ITS SESSION IS RUNNING.
 *
 * What waits for the answer — the `AskUserQuestion` hook or the `ask` tool —
 * is a process of the session: once it stops (button, external kill, crash),
 * nobody is listening. The question's file may stay behind; showing it with
 * an "Answer" button means answering into the void and wrongly leaving the ticket
 * "waiting on you". Seen on 2026-10-10 with a demo killed from outside.
 *
 * The rule is read from the database, not the terminal: a closed session
 * (`ended_at` set) is finished, however it stopped. A question with no known
 * session stays: we don't know it is dead. A kept question (`later`) stays too:
 * nobody waits on it, its answer comes back as a message.
 */
export function splitLiveAsks(
  asks: readonly Ask[],
  closedSessions: ReadonlySet<string>,
): { live: Ask[]; dead: Ask[] } {
  const live: Ask[] = []
  const dead: Ask[] = []
  for (const a of asks) (!a.later && a.session && closedSessions.has(a.session) ? dead : live).push(a)
  return { live, dead }
}
